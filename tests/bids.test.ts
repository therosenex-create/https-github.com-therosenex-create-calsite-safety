import { describe, expect, it } from "vitest";
import { prisma } from "../src/lib/db";
import { draftItemsWithRules, flagsWithRules, runBidAssist, summarizeWithRules, type AssistResult } from "../src/lib/bid-assist";
import { computeBidTotals, dollarsToCents, formatMoney, varianceFromEstimate } from "../src/lib/bid-math";
import { matchPriceGuide, PRICE_GUIDE } from "../src/lib/bid-price-guide";
import {
  acknowledgeBidAddendum,
  bidReadiness,
  addBidAddendum,
  addBidLineItem,
  addDraftItemsFromRun,
  convertBidToProject,
  createBid,
  deleteBidLineItem,
  getBid,
  getPrequalPacket,
  listBids,
  runBidAssistant,
  updateBidSettings,
  updatePrequalProfile,
} from "../src/lib/services/bids";
import { pacificYear } from "../src/lib/time";
import { bidLineItemSchema } from "../src/lib/validation";
import { addWorker, createCompany } from "./helpers";

const SCHOOL_BID = `Kern Valley Unified School District
Bid No. 26-114 — 2027 Summer Asphalt Maintenance at Three Sites
Sealed bids are due June 4, 2027 at 2:00 PM. A mandatory pre-bid job walk will be held May 20, 2027 at 9:00 AM.
Bidders must hold a Class A or C-12 license and be registered with DIR per Labor Code 1725.5. Prevailing wage rates apply.
Bid bond of 10% of the total bid is required. Liquidated damages of $1,000 per calendar day.
Work shall be complete within 25 working days while students are off campus.
Item 1 Traffic control 1 LS
Item 2 Crack seal, hot-applied rubberized 8,500 LF
Item 3 Remove and replace asphalt dig-out 4 in. 2,400 SF
Item 4 Slurry seal Type II 96,000 SF
Item 5 Striping 4 in. paint 12,000 LF
Item 6 Remove striping 1,500 LF
Sawcut all patch edges. Engineer's estimate: $185,000.`;

function bidInput(overrides: Record<string, string> = {}) {
  return {
    agencyName: "Kern Valley Unified School District",
    ownerType: "SCHOOL_OR_COLLEGE",
    bidNumber: "26-114",
    title: "2027 Summer Asphalt Maintenance at Three Sites",
    city: "Bakersfield",
    county: "Kern",
    dueAt: "2027-06-04T14:00",
    prebidAt: "2027-05-20T09:00",
    prebidMandatory: "on",
    portalUrl: "https://example.org/bids/26-114",
    engineerEstimate: "185,000",
    bidBondPercent: "10",
    dirRequired: "on",
    licenseClassRequired: "A or C-12",
    notes: "",
    ...overrides,
  };
}

describe("bid math", () => {
  it("shows step-by-step totals with allowances, contingency, and alternates", () => {
    const totals = computeBidTotals(
      [
        { itemNo: "1", description: "Crack seal", unit: "LF", quantity: 8500, unitPriceCents: 165, kind: "BASE" },
        { itemNo: "2", description: "Slurry Type II", unit: "SF", quantity: 96000, unitPriceCents: 36, kind: "BASE" },
        { itemNo: "3", description: "Unforeseen base repair allowance", unit: "LS", quantity: 1, unitPriceCents: 1_000_000, kind: "ALLOWANCE" },
        { itemNo: "A1", description: "Add alternate: fourth site", unit: "LS", quantity: 1, unitPriceCents: 2_250_000, kind: "ALTERNATE" },
      ],
      5,
      false,
    );
    // A = 8,500 × 1.65 + 96,000 × 0.36 = 14,025 + 34,560 = 48,585.00
    expect(totals.baseCents).toBe(4_858_500);
    expect(totals.allowanceCents).toBe(1_000_000);
    expect(totals.contingencyCents).toBe(242_925);
    // Contingency stays internal unless the bid form carries it.
    expect(totals.totalBaseBidCents).toBe(5_858_500);
    expect(totals.alternateTotals).toEqual([{ itemNo: "A1", description: "Add alternate: fourth site", cents: 2_250_000 }]);
    expect(totals.steps[0].formula).toContain("8,500 LF × $1.65");
    const onForm = computeBidTotals([{ itemNo: "1", description: "x", unit: "LS", quantity: 1, unitPriceCents: 10_000, kind: "BASE" }], 10, true);
    expect(onForm.totalBaseBidCents).toBe(11_000);
    expect(formatMoney(5_858_500)).toBe("$58,585.00");
    expect(dollarsToCents("$1,250.5")).toBe(125_050);
    expect(varianceFromEstimate(5_858_500, 18_500_000)).toBe(-68.3);
  });

  it("matches price guide items by the phrase that names them", () => {
    expect(matchPriceGuide("Remove and replace asphalt concrete 4 in.")?.code).toBe("PATCH4");
    expect(matchPriceGuide("Slurry seal, Type III")?.code).toBe("SLURRY3");
    expect(matchPriceGuide("Slurry seal Type II")?.code).toBe("SLURRY2");
    expect(matchPriceGuide("Thermoplastic striping 4 in.")?.code).toBe("STRIPET");
    expect(matchPriceGuide("Grind and overlay 2 in.")?.code).toBe("GRINDOVER");
    for (const item of PRICE_GUIDE) {
      expect(item.lowCents).toBeLessThanOrEqual(item.typicalCents);
      expect(item.typicalCents).toBeLessThanOrEqual(item.highCents);
    }
  });
});

describe("bid assistant rules engine", () => {
  it("drafts items from run-on spec sentences", () => {
    const items = draftItemsWithRules("Night work between 8:00 PM and 5:00 AM with lane closures per CA MUTCD. Crack seal 60,000 LF. Thermoplastic striping 4 in. 85,000 LF. Remove striping 6,000 LF.");
    expect(items.map((item) => [item.priceGuideCode, item.quantity])).toEqual([
      ["CRACK", 60000],
      ["STRIPET", 85000],
      ["STRIPEREM", 6000],
    ]);
  });

  it("summarizes dates, licenses, bonds, and notes", () => {
    const summary = summarizeWithRules(SCHOOL_BID);
    expect(summary.headline).toContain("Kern Valley Unified");
    expect(summary.keyDates.some((line) => line.includes("June 4, 2027"))).toBe(true);
    expect(summary.licenses.join(" ")).toMatch(/Class A|C-12/);
    expect(summary.bonds.join(" ")).toMatch(/Bid bond of 10%/i);
    expect(summary.notes.join(" ")).toMatch(/Mandatory pre-bid/);
    expect(summary.notes.join(" ")).toMatch(/25 working days/);
    expect(summary.notes.join(" ")).toMatch(/185,000/);
  });

  it("flags safety and labor topics the text supports", () => {
    const codes = flagsWithRules(SCHOOL_BID).map((flag) => flag.code);
    expect(codes).toEqual(expect.arrayContaining(["DIR_REGISTRATION", "PREVAILING_WAGE", "TRAFFIC_CONTROL", "SILICA", "LEAD", "SCHOOL_SITE", "HEAT", "HOT_MATERIALS"]));
    expect(codes).not.toContain("NIGHT_WORK");
    expect(codes).not.toContain("CONFINED_SPACE");
    const lead = flagsWithRules("Crack seal 60,000 LF. Remove striping 6,000 LF.").find((flag) => flag.code === "LEAD");
    expect(lead?.why).toBe("Text mentions “Remove striping 6,000 LF.”");
  });

  it("drafts priced items only from quantities in the text", () => {
    const items = draftItemsWithRules(SCHOOL_BID);
    const byCode = Object.fromEntries(items.map((item) => [item.priceGuideCode, item]));
    expect(byCode.CRACK.quantity).toBe(8500);
    expect(byCode.CRACK.unitPriceCents).toBe(165);
    expect(byCode.SLURRY2.quantity).toBe(96000);
    expect(byCode.PATCH4.quantity).toBe(2400);
    expect(byCode.STRIPEP.quantity).toBe(12000);
    expect(byCode.STRIPEREM.quantity).toBe(1500);
    expect(byCode.TC.unit).toBe("LS");
  });

  it("falls back to rules when Claude fails and keeps rule flags Claude missed", async () => {
    const failed = await runBidAssist(SCHOOL_BID, { claude: async () => { throw new Error("offline"); } });
    expect(failed.engine).toBe("rules");
    expect(failed.warning).toContain("offline");
    const merged = await runBidAssist(SCHOOL_BID, {
      claude: async (): Promise<AssistResult> => ({
        engine: "claude-test",
        summary: { headline: "KVUSD 26-114", keyDates: ["June 4, 2027 2:00 PM"], quantities: [], licenses: [], bonds: [], notes: [] },
        flags: [{ code: "AI_1", topic: "Traffic control", why: "Lane work", reference: "CA MUTCD", action: "Plan TCP" }],
        items: [],
      }),
    });
    expect(merged.engine).toBe("claude-test");
    expect(merged.flags[0].code).toBe("AI_1");
    expect(merged.flags.some((flag) => flag.code === "SILICA")).toBe(true);
    expect(merged.flags.some((flag) => flag.code === "TRAFFIC_CONTROL")).toBe(false);
    expect(merged.items.length).toBeGreaterThan(0);
  });
});

describe("bid desk service", () => {
  it("tracks a bid through addenda, items, readiness, assistant drafts, and award", async () => {
    const admin = await createCompany();
    const other = await createCompany("Other Co");
    const worker = await addWorker(admin);
    const bid = await createBid(admin, bidInput());
    expect(bid.engineerEstimateCents).toBe(18_500_000);
    expect(bid.prebidMandatory).toBe(true);
    await expect(createBid(worker, bidInput())).rejects.toMatchObject({ code: "forbidden" });
    await expect(createBid(admin, bidInput({ portalUrl: "javascript:alert(1)" }))).rejects.toMatchObject({ code: "invalid", field: "portalUrl" });
    await expect(getBid(other, bid.id)).rejects.toMatchObject({ code: "not_found" });

    const addendum = await addBidAddendum(admin, { bidId: bid.id, number: "1", issuedOn: "2027-05-25", summary: "Adds 4,000 SF of slurry at Site C.", affectsPricing: "on" });
    await expect(addBidAddendum(admin, { bidId: bid.id, number: "1", issuedOn: "2027-05-26", summary: "Duplicate", affectsPricing: "" })).rejects.toMatchObject({ field: "number" });

    let view = await getBid(admin, bid.id);
    const ready = Object.fromEntries(view.readiness.map((check) => [check.key, check.ok]));
    expect(ready.addenda).toBe(false);
    expect(ready.prebid).toBe(false);
    expect(ready.items).toBe(false);
    expect(ready.dir).toBe(false);

    await acknowledgeBidAddendum(admin, addendum.id);
    await expect(acknowledgeBidAddendum(other, addendum.id)).rejects.toMatchObject({ code: "not_found" });
    await updateBidSettings(admin, { bidId: bid.id, status: "PREPARING", contingencyPercent: "5", contingencyInBid: "", prebidAttended: "on" });

    const item = await addBidLineItem(admin, {
      bidId: bid.id,
      itemNo: "1",
      description: "Traffic control",
      unit: "ls",
      quantity: "1",
      unitPrice: "6,500.00",
      kind: "BASE",
      priceGuideCode: "TC",
      notes: "",
    });
    expect(item.unit).toBe("LS");
    expect(item.source).toBe("PRICE_GUIDE");
    await expect(addBidLineItem(admin, { bidId: bid.id, itemNo: "2", description: "Bad", unit: "LF", quantity: "-1", unitPrice: "1", kind: "BASE", priceGuideCode: "", notes: "" })).rejects.toMatchObject({ field: "quantity" });

    const { run, result } = await runBidAssistant(admin, { bidId: bid.id, text: SCHOOL_BID, saveText: "on" });
    expect(result.engine).toBe("rules");
    expect(run.inputChars).toBe(SCHOOL_BID.length);
    const added = await addDraftItemsFromRun(admin, run.id);
    expect(added.length).toBe(result.items.length);
    expect(added[0].itemNo).toBe("2");
    expect(added.every((row) => row.source === "ASSISTANT")).toBe(true);
    await expect(addDraftItemsFromRun(other, run.id)).rejects.toMatchObject({ code: "not_found" });

    view = await getBid(admin, bid.id);
    expect(view.bid.scopeText).toContain("Bid No. 26-114");
    expect(view.latestAssist?.result.flags.length).toBeGreaterThan(3);
    const expectedBase = view.bid.items.reduce((sum, row) => sum + Math.round(row.quantity * row.unitPriceCents), 0);
    expect(view.totals.baseCents).toBe(expectedBase);
    expect(view.totals.contingencyCents).toBe(Math.round(expectedBase * 0.05));

    // Rerun from the saved scope text without pasting again.
    const rerun = await runBidAssistant(admin, { bidId: bid.id, text: "", saveText: "" });
    expect(rerun.run.inputChars).toBeGreaterThan(SCHOOL_BID.length);

    await deleteBidLineItem(admin, item.id);
    await expect(deleteBidLineItem(worker, added[0].id)).rejects.toMatchObject({ code: "forbidden" });

    const listed = await listBids(admin);
    expect(listed).toHaveLength(1);
    expect(listed[0].openAddenda).toBe(0);
    expect(await listBids(other)).toHaveLength(0);

    const project = await convertBidToProject(admin, { bidId: bid.id, streetAddress: "1200 School Rd" });
    expect(project.ownerType).toBe("SCHOOL_OR_COLLEGE");
    expect(project.publicWorksStatus).toBe("POTENTIALLY_APPLICABLE");
    const after = await prisma.bidOpportunity.findUniqueOrThrow({ where: { id: bid.id } });
    expect(after.status).toBe("AWARDED");
    expect(after.projectId).toBe(project.id);
    const again = await convertBidToProject(admin, { bidId: bid.id, streetAddress: "ignored" });
    expect(again.id).toBe(project.id);
    expect(await prisma.auditEvent.count({ where: { organizationId: admin.organizationId, entityType: "BidOpportunity" } })).toBeGreaterThan(2);
  });

  it("builds a prequalification packet from the safety record", async () => {
    const admin = await createCompany();
    let packet = await getPrequalPacket(admin);
    expect(packet.gaps.join(" ")).toMatch(/EMR is not recorded/);
    expect(packet.gaps.join(" ")).toMatch(/DIR registration/);
    await updatePrequalProfile(admin, { emrRate: "0.82", emrYear: "2026", bondingNote: "Single $2M / aggregate $5M" });
    await expect(updatePrequalProfile(admin, { emrRate: "9", emrYear: "", bondingNote: "" })).rejects.toMatchObject({ field: "emrRate" });
    packet = await getPrequalPacket(admin);
    expect(packet.org.emrRate).toBe(0.82);
    expect(packet.gaps.join(" ")).not.toMatch(/EMR is not recorded/);
  });
});

describe("price guide quick add", () => {
  it("fills blank fields from the guide and numbers the item", async () => {
    const admin = await createCompany();
    const bid = await createBid(admin, bidInput());
    const row = await addBidLineItem(admin, { bidId: bid.id, itemNo: "", description: "", unit: "", quantity: "12,000", unitPrice: "", kind: "BASE", priceGuideCode: "SLURRY2", notes: "" });
    expect(row.itemNo).toBe("1");
    expect(row.unit).toBe("SF");
    expect(row.unitPriceCents).toBe(36);
    expect(row.description).toBe("Slurry seal, Type II");
  });
});

describe("bid desk edge cases", () => {
  const baseBid = {
    dueAt: new Date("2027-03-02T21:00:00Z"),
    prebidMandatory: false,
    prebidAttended: false,
    dirRequired: false,
    licenseClassRequired: null,
    bidBondPercent: null,
  } as unknown as Parameters<typeof bidReadiness>[0];
  const org = { dirRegistrationNumber: null, cslbLicenseNumber: "1234567" };
  const check = (bid: Parameters<typeof bidReadiness>[0], key: string, now: Date) =>
    bidReadiness(bid, [], [], org, now).find((row) => row.key === key)!;

  it("keeps a bid open with under an hour left", () => {
    const due = check(baseBid, "due", new Date("2027-03-02T20:40:00Z"));
    expect(due.ok).toBe(true);
    expect(due.detail).toMatch(/Less than 1 hour/);
    expect(check(baseBid, "due", new Date("2027-03-02T21:00:01Z")).ok).toBe(false);
  });

  it("flags a missing bid security percentage and accepts a recorded zero", () => {
    const now = new Date("2027-03-01T00:00:00Z");
    expect(check(baseBid, "bond", now).ok).toBe(false);
    const none = check({ ...baseBid, bidBondPercent: 0 }, "bond", now);
    expect(none.ok).toBe(true);
    expect(none.detail).toMatch(/no bid security/);
    expect(check({ ...baseBid, bidBondPercent: 10 }, "bond", now).ok).toBe(true);
  });

  it("rejects money above the stored column limit", () => {
    const item = { bidId: "bid_1", itemNo: "1", description: "Lump sum", unit: "LS", quantity: "1", kind: "BASE" };
    expect(bidLineItemSchema.safeParse({ ...item, unitPrice: "21474836.47" }).success).toBe(true);
    const big = bidLineItemSchema.safeParse({ ...item, unitPrice: "21474836.48" });
    expect(big.success).toBe(false);
    expect(big.error?.issues[0]?.message).toBe("money_too_big");
  });

  it("counts a New Year's Eve evening incident in the Pacific year", () => {
    expect(pacificYear(new Date("2027-01-01T05:30:00Z"))).toBe(2026);
  });
});
