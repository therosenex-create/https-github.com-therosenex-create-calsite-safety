import type { BidAddendum, BidLineItem, BidOpportunity, Organization, Prisma } from "@prisma/client";
import type { Actor } from "../actor";
import { assertCan, assertFeature } from "../authz";
import { runBidAssist, type AssistResult } from "../bid-assist";
import { computeBidTotals } from "../bid-math";
import { priceGuideItem } from "../bid-price-guide";
import { tenantPrisma as prisma, bindTenant } from "../db";
import { AppError } from "../errors";
import { assertLegacyFeaturesEnabled } from "../feature-flags";
import { pacificYear } from "../time";
import {
  bidAddendumSchema,
  bidAssistSchema,
  bidLineItemSchema,
  bidSchema,
  bidSettingsSchema,
  parseInput,
  prequalProfileSchema,
} from "../validation";
import { audit } from "./common";

const DAY = 24 * 60 * 60 * 1000;

async function requireBid(actor: Actor, bidId: string) {
  const bid = await prisma.bidOpportunity.findFirst({ where: { id: bidId, organizationId: actor.organizationId } });
  if (!bid) throw new AppError("not_found");
  return bid;
}

export function bidTotals(bid: Pick<BidOpportunity, "contingencyPercent" | "contingencyInBid">, items: BidLineItem[]) {
  return computeBidTotals(
    items.map((item) => ({
      itemNo: item.itemNo,
      description: item.description,
      unit: item.unit,
      quantity: item.quantity,
      unitPriceCents: item.unitPriceCents,
      kind: item.kind,
    })),
    bid.contingencyPercent,
    bid.contingencyInBid,
  );
}

export type ReadinessCheck = { key: string; ok: boolean; detail: string };

export function bidReadiness(
  bid: BidOpportunity,
  addenda: BidAddendum[],
  items: BidLineItem[],
  org: Pick<Organization, "dirRegistrationNumber" | "cslbLicenseNumber">,
  now = new Date(),
): ReadinessCheck[] {
  const unacknowledged = addenda.filter((addendum) => !addendum.acknowledgedAt);
  const unpriced = items.filter((item) => item.unitPriceCents <= 0);
  const msLeft = bid.dueAt.getTime() - now.getTime();
  const hoursLeft = Math.floor(msLeft / (60 * 60 * 1000));
  return [
    {
      key: "due",
      ok: msLeft > 0,
      detail: msLeft <= 0
        ? "Bid due time has passed"
        : hoursLeft < 1
          ? "Less than 1 hour until bids are due"
          : `${hoursLeft > 48 ? `${Math.floor(hoursLeft / 24)} days` : `${hoursLeft} hours`} until bids are due`,
    },
    {
      key: "addenda",
      ok: unacknowledged.length === 0,
      detail: unacknowledged.length === 0 ? `${addenda.length} addenda logged, all acknowledged` : `Acknowledge addendum ${unacknowledged.map((row) => row.number).join(", ")} on the bid form`,
    },
    {
      key: "prebid",
      ok: !bid.prebidMandatory || bid.prebidAttended,
      detail: bid.prebidMandatory ? (bid.prebidAttended ? "Mandatory pre-bid attended" : "Mandatory pre-bid not marked attended") : "No mandatory pre-bid",
    },
    {
      key: "items",
      ok: items.length > 0 && unpriced.length === 0,
      detail: items.length === 0 ? "No bid items yet" : unpriced.length ? `${unpriced.length} items have no unit price` : `${items.length} items priced`,
    },
    {
      key: "dir",
      ok: !bid.dirRequired || Boolean(org.dirRegistrationNumber),
      detail: bid.dirRequired ? (org.dirRegistrationNumber ? `DIR registration ${org.dirRegistrationNumber} on file. Confirm it is current.` : "Add the DIR registration number in Licensing") : "Agency did not require DIR registration",
    },
    {
      key: "license",
      ok: Boolean(org.cslbLicenseNumber),
      detail: org.cslbLicenseNumber
        ? `CSLB ${org.cslbLicenseNumber} on file${bid.licenseClassRequired ? `. Bid requires ${bid.licenseClassRequired}.` : "."}`
        : "Add the CSLB license number in Licensing",
    },
    {
      key: "bond",
      ok: bid.bidBondPercent !== null && bid.bidBondPercent !== undefined,
      detail:
        bid.bidBondPercent === null || bid.bidBondPercent === undefined
          ? "No bid security percentage recorded. Enter 0 if the agency requires none."
          : bid.bidBondPercent === 0
            ? "Agency requires no bid security"
            : `Bid security ${bid.bidBondPercent}% of total bid. Order the bond from your surety.`,
    },
  ];
}

export async function listBids(actor: Actor) {
  bindTenant(actor);
  const bids = await prisma.bidOpportunity.findMany({
    where: { organizationId: actor.organizationId },
    orderBy: [{ dueAt: "asc" }],
    include: { items: true, addenda: { select: { id: true, acknowledgedAt: true } }, project: { select: { id: true, name: true } } },
    take: 200,
  });
  return bids.map((bid) => ({
    ...bid,
    totals: bidTotals(bid, bid.items),
    openAddenda: bid.addenda.filter((addendum) => !addendum.acknowledgedAt).length,
  }));
}

export async function createBid(actor: Actor, input: unknown) {
  assertLegacyFeaturesEnabled();
  bindTenant(actor);
  assertCan(actor, "write_operations");
  assertFeature(actor, "bid_desk");
  const data = parseInput(bidSchema, input);
  const bid = await prisma.bidOpportunity.create({
    data: {
      organizationId: actor.organizationId,
      agencyName: data.agencyName,
      ownerType: data.ownerType,
      bidNumber: data.bidNumber,
      title: data.title,
      city: data.city,
      county: data.county,
      dueAt: data.dueAt,
      prebidAt: data.prebidAt,
      prebidMandatory: data.prebidMandatory,
      portalUrl: data.portalUrl,
      engineerEstimateCents: data.engineerEstimate,
      bidBondPercent: data.bidBondPercent,
      dirRequired: data.dirRequired,
      licenseClassRequired: data.licenseClassRequired,
      notes: data.notes,
      createdById: actor.userId,
    },
  });
  await audit(prisma, actor, "create_bid", "BidOpportunity", bid.id, { bidNumber: bid.bidNumber });
  return bid;
}

export async function getBid(actor: Actor, id: string) {
  bindTenant(actor);
  const bid = await prisma.bidOpportunity.findFirst({
    where: { id, organizationId: actor.organizationId },
    include: {
      addenda: { orderBy: { number: "asc" } },
      items: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
      assistRuns: { orderBy: { createdAt: "desc" }, take: 5 },
      project: { select: { id: true, name: true } },
    },
  });
  if (!bid) throw new AppError("not_found");
  const org = await prisma.organization.findUniqueOrThrow({
    where: { id: actor.organizationId },
    select: { dirRegistrationNumber: true, cslbLicenseNumber: true },
  });
  return {
    bid,
    totals: bidTotals(bid, bid.items),
    readiness: bidReadiness(bid, bid.addenda, bid.items, org),
    latestAssist: bid.assistRuns[0] ? { ...bid.assistRuns[0], result: bid.assistRuns[0].output as unknown as AssistResult } : null,
  };
}

export async function updateBidSettings(actor: Actor, input: unknown) {
  assertLegacyFeaturesEnabled();
  bindTenant(actor);
  assertCan(actor, "write_operations");
  const data = parseInput(bidSettingsSchema, input);
  const bid = await requireBid(actor, data.bidId);
  const updated = await prisma.bidOpportunity.update({
    where: { id: bid.id },
    data: {
      status: data.status,
      contingencyPercent: data.contingencyPercent ?? 0,
      contingencyInBid: data.contingencyInBid,
      prebidAttended: data.prebidAttended,
      submittedAt: data.status === "SUBMITTED" && !bid.submittedAt ? new Date() : bid.submittedAt,
    },
  });
  await audit(prisma, actor, "update_bid", "BidOpportunity", bid.id, { status: updated.status });
  return updated;
}

export async function addBidAddendum(actor: Actor, input: unknown) {
  assertLegacyFeaturesEnabled();
  bindTenant(actor);
  assertCan(actor, "write_operations");
  const data = parseInput(bidAddendumSchema, input);
  const bid = await requireBid(actor, data.bidId);
  const existing = await prisma.bidAddendum.findUnique({ where: { bidId_number: { bidId: bid.id, number: data.number } } });
  if (existing) throw new AppError("invalid", "number");
  const row = await prisma.bidAddendum.create({
    data: {
      organizationId: actor.organizationId,
      bidId: bid.id,
      number: data.number,
      issuedOn: data.issuedOn,
      summary: data.summary,
      affectsPricing: data.affectsPricing,
    },
  });
  await audit(prisma, actor, "add_bid_addendum", "BidAddendum", row.id, { number: row.number });
  return row;
}

export async function acknowledgeBidAddendum(actor: Actor, addendumId: string) {
  assertLegacyFeaturesEnabled();
  bindTenant(actor);
  assertCan(actor, "write_operations");
  const row = await prisma.bidAddendum.findFirst({ where: { id: addendumId, organizationId: actor.organizationId } });
  if (!row) throw new AppError("not_found");
  if (row.acknowledgedAt) return row;
  const updated = await prisma.bidAddendum.update({
    where: { id: row.id },
    data: { acknowledgedAt: new Date(), acknowledgedById: actor.userId },
  });
  await audit(prisma, actor, "acknowledge_bid_addendum", "BidAddendum", row.id, { number: row.number });
  return updated;
}

async function nextSort(bidId: string) {
  const last = await prisma.bidLineItem.findFirst({ where: { bidId }, orderBy: { sortOrder: "desc" }, select: { sortOrder: true } });
  return (last?.sortOrder ?? 0) + 1;
}

export async function addBidLineItem(actor: Actor, input: unknown) {
  assertLegacyFeaturesEnabled();
  bindTenant(actor);
  assertCan(actor, "write_operations");
  // A price guide pick fills any blank description, unit, or unit price with the guide's typical values.
  const raw = { ...(input as Record<string, string>) };
  const picked = priceGuideItem(raw.priceGuideCode);
  if (picked) {
    if (!raw.description?.trim()) raw.description = picked.description;
    if (!raw.unit?.trim()) raw.unit = picked.unit;
    if (!raw.unitPrice?.trim()) raw.unitPrice = (picked.typicalCents / 100).toFixed(2);
  }
  if (!raw.itemNo?.trim() && typeof raw.bidId === "string") {
    const rows = await prisma.bidLineItem.findMany({ where: { bidId: raw.bidId, organizationId: actor.organizationId }, select: { itemNo: true } });
    raw.itemNo = String(rows.reduce((max, row) => Math.max(max, Number.parseInt(row.itemNo, 10) || 0), 0) + 1);
  }
  const data = parseInput(bidLineItemSchema, raw);
  const bid = await requireBid(actor, data.bidId);
  const guide = priceGuideItem(data.priceGuideCode);
  const row = await prisma.bidLineItem.create({
    data: {
      organizationId: actor.organizationId,
      bidId: bid.id,
      itemNo: data.itemNo,
      description: data.description,
      unit: data.unit,
      quantity: data.quantity,
      unitPriceCents: data.unitPrice ?? 0,
      kind: data.kind,
      source: guide ? "PRICE_GUIDE" : "MANUAL",
      priceGuideCode: guide?.code ?? null,
      sortOrder: await nextSort(bid.id),
      notes: data.notes,
    },
  });
  await audit(prisma, actor, "add_bid_item", "BidLineItem", row.id, { bidId: bid.id });
  return row;
}

export async function deleteBidLineItem(actor: Actor, itemId: string) {
  assertLegacyFeaturesEnabled();
  bindTenant(actor);
  assertCan(actor, "write_operations");
  const row = await prisma.bidLineItem.findFirst({ where: { id: itemId, organizationId: actor.organizationId } });
  if (!row) throw new AppError("not_found");
  await prisma.bidLineItem.delete({ where: { id: row.id } });
  await audit(prisma, actor, "delete_bid_item", "BidLineItem", row.id, { bidId: row.bidId });
  return row;
}

export async function runBidAssistant(
  actor: Actor,
  input: unknown,
  options: { claude?: (text: string) => Promise<AssistResult> } = {},
) {
  assertLegacyFeaturesEnabled();
  bindTenant(actor);
  assertCan(actor, "write_operations");
  assertFeature(actor, "bid_assistant");
  const data = parseInput(bidAssistSchema, input);
  const bid = await requireBid(actor, data.bidId);
  const addenda = await prisma.bidAddendum.findMany({ where: { bidId: bid.id }, orderBy: { number: "asc" } });
  let text = data.text;
  if (!text) {
    text = [bid.scopeText ?? "", ...addenda.map((row) => `Addendum ${row.number}: ${row.summary}`)].filter(Boolean).join("\n\n");
  }
  if (text.trim().length < 20) throw new AppError("too_small", "text");
  const result = await runBidAssist(text, options);
  const run = await prisma.$transaction(async (tx) => {
    if (data.text && data.saveText) {
      await tx.bidOpportunity.update({ where: { id: bid.id }, data: { scopeText: data.text } });
    }
    return tx.bidAssistRun.create({
      data: {
        organizationId: actor.organizationId,
        bidId: bid.id,
        kind: "SUMMARY",
        engine: result.engine,
        inputChars: text.length,
        output: result as unknown as Prisma.InputJsonValue,
        createdById: actor.userId,
      },
    });
  });
  await audit(prisma, actor, "run_bid_assistant", "BidAssistRun", run.id, { engine: run.engine, chars: run.inputChars });
  return { run, result };
}

export async function addDraftItemsFromRun(actor: Actor, runId: string) {
  assertLegacyFeaturesEnabled();
  bindTenant(actor);
  assertCan(actor, "write_operations");
  const run = await prisma.bidAssistRun.findFirst({ where: { id: runId, organizationId: actor.organizationId } });
  if (!run) throw new AppError("not_found");
  const result = run.output as unknown as AssistResult;
  const items = Array.isArray(result?.items) ? result.items : [];
  if (items.length === 0) throw new AppError("invalid");
  const existing = await prisma.bidLineItem.findMany({ where: { bidId: run.bidId }, select: { itemNo: true, sortOrder: true } });
  let number = existing.reduce((max, row) => Math.max(max, Number.parseInt(row.itemNo, 10) || 0), 0);
  let sort = existing.reduce((max, row) => Math.max(max, row.sortOrder), 0);
  const created = await prisma.$transaction(
    items.map((item) => {
      number += 1;
      sort += 1;
      return prisma.bidLineItem.create({
        data: {
          organizationId: actor.organizationId,
          bidId: run.bidId,
          itemNo: String(number),
          description: String(item.description).slice(0, 200),
          unit: String(item.unit).slice(0, 12),
          quantity: Number(item.quantity) || 0,
          unitPriceCents: Math.max(0, Math.round(Number(item.unitPriceCents) || 0)),
          kind: "BASE",
          source: "ASSISTANT",
          priceGuideCode: priceGuideItem(item.priceGuideCode)?.code ?? null,
          sortOrder: sort,
          notes: `Draft from assistant (${run.engine}). ${String(item.basis ?? "").slice(0, 600)}`,
        },
      });
    }),
  );
  await audit(prisma, actor, "add_assistant_bid_items", "BidOpportunity", run.bidId, { count: created.length, runId: run.id });
  return created;
}

export async function convertBidToProject(actor: Actor, input: { bidId: string; streetAddress: string }) {
  assertLegacyFeaturesEnabled();
  bindTenant(actor);
  assertCan(actor, "write_operations");
  const bid = await requireBid(actor, input.bidId);
  if (bid.projectId) return prisma.project.findFirstOrThrow({ where: { id: bid.projectId, organizationId: actor.organizationId } });
  const streetAddress = (input.streetAddress ?? "").trim();
  if (streetAddress.length < 3) throw new AppError("too_small", "streetAddress");
  const project = await prisma.$transaction(async (tx) => {
    const created = await tx.project.create({
      data: {
        organizationId: actor.organizationId,
        name: bid.title.slice(0, 160),
        streetAddress: streetAddress.slice(0, 200),
        city: bid.city ?? "Unknown",
        county: bid.county ?? "Unknown",
        ownerType: bid.ownerType,
        ownerName: bid.agencyName,
        publicWorksStatus: "POTENTIALLY_APPLICABLE",
        publicWorksRationale: `Awarded public bid ${bid.bidNumber} from ${bid.agencyName}. Confirm the public-works determination and DIR project registration.`,
        scopeOfWork: bid.scopeText ? bid.scopeText.slice(0, 4000) : null,
        status: "PLANNED",
      },
    });
    await tx.bidOpportunity.update({ where: { id: bid.id }, data: { projectId: created.id, status: "AWARDED" } });
    return created;
  });
  await audit(prisma, actor, "convert_bid_to_project", "BidOpportunity", bid.id, { projectId: project.id });
  return project;
}

export async function getPrequalPacket(actor: Actor, now = new Date()) {
  bindTenant(actor);
  const threeYearsAgo = new Date(now.getTime() - 3 * 365 * DAY);
  const [org, iipp, latestRevision, employees, trainings, incidents, openFindings, licenseChecks, projects] = await Promise.all([
    prisma.organization.findUniqueOrThrow({ where: { id: actor.organizationId } }),
    prisma.iippProgram.findUnique({ where: { organizationId: actor.organizationId } }),
    prisma.iippRevision.findFirst({ where: { organizationId: actor.organizationId, state: "ACTIVE" }, orderBy: { createdAt: "desc" } }),
    prisma.employee.count({ where: { organizationId: actor.organizationId, status: "ACTIVE" } }),
    prisma.trainingRecord.findMany({
      where: { organizationId: actor.organizationId, status: "RECORDED", completedOn: { gte: threeYearsAgo } },
      select: { topic: true, employeeId: true, expiresOn: true },
    }),
    prisma.incidentReport.findMany({
      where: { organizationId: actor.organizationId, status: { not: "ARCHIVED" }, occurredAt: { gte: threeYearsAgo } },
      select: { type: true, severity: true, occurredAt: true },
    }),
    prisma.finding.count({ where: { organizationId: actor.organizationId, status: "OPEN" } }),
    prisma.licenseCheck.findMany({ where: { organizationId: actor.organizationId }, orderBy: { checkedAt: "desc" }, take: 5 }),
    prisma.project.count({ where: { organizationId: actor.organizationId, publicWorksStatus: "APPLICABLE" } }),
  ]);
  const byTopic = new Map<string, { people: Set<string>; expired: number }>();
  for (const record of trainings) {
    const entry = byTopic.get(record.topic) ?? { people: new Set<string>(), expired: 0 };
    entry.people.add(record.employeeId);
    if (record.expiresOn && record.expiresOn < now) entry.expired += 1;
    byTopic.set(record.topic, entry);
  }
  const incidentsByYear = new Map<number, { total: number; injuries: number; nearMiss: number }>();
  for (const incident of incidents) {
    const year = pacificYear(incident.occurredAt);
    const entry = incidentsByYear.get(year) ?? { total: 0, injuries: 0, nearMiss: 0 };
    entry.total += 1;
    if (incident.type === "INJURY" || incident.type === "ILLNESS") entry.injuries += 1;
    if (incident.type === "NEAR_MISS") entry.nearMiss += 1;
    incidentsByYear.set(year, entry);
  }
  const gaps: string[] = [];
  if (!org.cslbLicenseNumber) gaps.push("CSLB license number is not recorded.");
  if (!org.dirRegistrationNumber) gaps.push("DIR registration number is not recorded.");
  if (!latestRevision) gaps.push("No active IIPP revision is recorded.");
  if (org.emrRate === null) gaps.push("EMR is not recorded. Ask your carrier or broker for the current rating worksheet.");
  if (openFindings > 0) gaps.push(`${openFindings} inspection findings are still open.`);
  return {
    org,
    iipp,
    latestRevision,
    employees,
    training: [...byTopic.entries()]
      .map(([topic, entry]) => ({ topic, people: entry.people.size, expired: entry.expired }))
      .sort((a, b) => b.people - a.people),
    incidentsByYear: [...incidentsByYear.entries()].map(([year, entry]) => ({ year, ...entry })).sort((a, b) => b.year - a.year),
    openFindings,
    licenseChecks,
    publicWorksProjects: projects,
    gaps,
  };
}

export async function updatePrequalProfile(actor: Actor, input: unknown) {
  assertLegacyFeaturesEnabled();
  bindTenant(actor);
  assertCan(actor, "write_operations");
  const data = parseInput(prequalProfileSchema, input);
  const org = await prisma.organization.update({
    where: { id: actor.organizationId },
    data: { emrRate: data.emrRate, emrYear: data.emrYear, bondingNote: data.bondingNote },
  });
  await audit(prisma, actor, "update_prequal_profile", "Organization", org.id, { emrYear: org.emrYear });
  return org;
}

/** Safety statistic. Does not touch the bid prequalification bonding note. */
export async function updateEmrStatistic(actor: Actor, input: unknown) {
  bindTenant(actor);
  assertCan(actor, "write_operations");
  const current = await prisma.organization.findUnique({ where: { id: actor.organizationId } });
  if (!current) throw new AppError("not_found");
  const raw = input as { emrRate?: string; emrYear?: string };
  const data = parseInput(prequalProfileSchema, {
    emrRate: raw.emrRate ?? "",
    emrYear: raw.emrYear ?? "",
    bondingNote: current.bondingNote ?? "",
  });
  const org = await prisma.organization.update({
    where: { id: actor.organizationId },
    data: { emrRate: data.emrRate, emrYear: data.emrYear },
  });
  await audit(prisma, actor, "update_emr", "Organization", org.id, { emrYear: org.emrYear });
  return org;
}
