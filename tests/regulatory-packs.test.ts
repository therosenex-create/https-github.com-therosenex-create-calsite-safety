import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadRegulatoryCatalog } from "../prisma/load-catalog";
import { prisma } from "../src/lib/db";
import { registerCompany, updateOrganization } from "../src/lib/services/accounts";
import { searchCatalog } from "../src/lib/services/regulatory";
import { createProject } from "../src/lib/services/work";
import { formatInZone } from "../src/lib/time";
import { iippElementsForPack } from "../src/lib/iipp-template";
import { createCompany, projectInput } from "./helpers";
import { STATE_PACK_CHOICES, isConfiguredPack, packStatus } from "../src/lib/regulatory-packs";
import { errorText } from "../src/lib/i18n";
import { isAppError } from "../src/lib/errors";

const created: string[] = [];

beforeAll(async () => {
  await prisma.$connect();
});

afterAll(async () => {
  if (created.length) {
    await prisma.organization.deleteMany({ where: { id: { in: created } } }).catch(() => undefined);
  }
});

describe("regulatory packs", () => {
  it("does not cite 8 CCR 3203 on a new contractor IIPP before a pack is chosen", async () => {
    const stamp = Date.now();
    const actor = await registerCompany({
      companyName: `Unpacked ${stamp}`,
      accountType: "CONTRACTOR",
      name: "Ada Admin",
      email: `unpacked-${stamp}@example.com`,
      password: "Correct-Horse-1",
      confirmPassword: "Correct-Horse-1",
    });
    created.push(actor.organizationId);
    const organization = await prisma.organization.findUniqueOrThrow({ where: { id: actor.organizationId } });
    expect(organization.regulatoryPackCode).toBeNull();
    const program = await prisma.iippProgram.findUniqueOrThrow({
      where: { organizationId: actor.organizationId },
      include: { elements: true },
    });
    expect(program.packCode).toBeNull();
    expect(program.elements.every((element) => element.citation === "")).toBe(true);
    expect(program.elements.some((element) => element.citation.includes("3203"))).toBe(false);
    await loadRegulatoryCatalog(prisma);
    expect(await searchCatalog(actor, {})).toEqual([]);
  });

  it("keeps California citations for an existing California company", async () => {
    const actor = await createCompany(`California ${Date.now()}`);
    created.push(actor.organizationId);
    const program = await prisma.iippProgram.findUniqueOrThrow({
      where: { organizationId: actor.organizationId },
      include: { elements: true },
    });
    expect(program.packCode).toBe("CA");
    expect(program.elements.some((element) => element.citation.includes("3203"))).toBe(true);
    await loadRegulatoryCatalog(prisma);
    const results = await searchCatalog(actor, { q: "3203" });
    expect(results.some((row) => row.citation.includes("3203"))).toBe(true);
  });

  it("does not copy California citations onto an unconfigured state", async () => {
    const actor = await createCompany(`Nevada ${Date.now()}`);
    created.push(actor.organizationId);
    await updateOrganization(actor, {
      name: "Nevada Builders",
      legalName: "",
      dba: "",
      mailingCity: "",
      mailingState: "NV",
      cslbLicenseNumber: "",
      cslbClassification: "",
      dirRegistrationNumber: "",
      regulatoryPackCode: "NV",
    });
    await loadRegulatoryCatalog(prisma);
    expect(await searchCatalog(actor, { jurisdiction: "NV" })).toEqual([]);
    expect(iippElementsForPack("NV").every((element) => element.citation === "")).toBe(true);
  });

  it("defaults a project timezone to Pacific and formats another zone when set", async () => {
    const actor = await createCompany(`Timezone ${Date.now()}`);
    created.push(actor.organizationId);
    const project = await createProject(actor, projectInput());
    expect(project.timezone).toBe("America/Los_Angeles");
    const instant = new Date("2026-12-24T20:00:00.000Z");
    expect(formatInZone("en", instant, "America/Los_Angeles")).toContain("12:00");
    expect(formatInZone("en", instant, "America/New_York")).toContain("3:00");
    expect(formatInZone("en", instant, null)).toBe(formatInZone("en", instant, "America/Los_Angeles"));
  });

  it("lists every state and the District of Columbia, and only California is configured", () => {
    const codes = STATE_PACK_CHOICES.map((item) => item.code);
    expect(codes[0]).toBe("");
    expect(codes).toContain("DC");
    expect(codes.filter(Boolean)).toHaveLength(51);
    expect(new Set(codes).size).toBe(codes.length);
    expect(STATE_PACK_CHOICES.filter((item) => item.code && isConfiguredPack(item.code)).map((item) => item.code)).toEqual(["CA"]);
    expect(packStatus("DC")).toBe("NOT_CONFIGURED");
    expect(packStatus("WY")).toBe("NOT_CONFIGURED");
    expect(iippElementsForPack("DC").every((element) => element.citation === "")).toBe(true);
  });

  it("rejects an invalid project timezone and keeps Pacific when the field is empty", async () => {
    const actor = await createCompany(`Bad zone ${Date.now()}`);
    created.push(actor.organizationId);
    await expect(createProject(actor, projectInput({ timezone: "Pacific" }))).rejects.toSatisfy((error: unknown) => {
      return isAppError(error) && error.code === "invalid_timezone";
    });
    await expect(createProject(actor, projectInput({ timezone: "Not/A_Zone" }))).rejects.toMatchObject({ code: "invalid_timezone" });
    const project = await createProject(actor, projectInput({ timezone: "" }));
    expect(project.timezone).toBe("America/Los_Angeles");
    expect(errorText("en", "invalid_timezone", "timezone")).toContain("America/Los_Angeles");
    expect(errorText("es", "invalid_timezone", "timezone")).toContain("zona horaria");
  });
});
