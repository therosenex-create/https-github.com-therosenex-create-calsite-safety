import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { can } from "../src/lib/authz";
import { bindTenant, tenantPrisma } from "../src/lib/db";
import { assertLegacyFeaturesEnabled, legacyNonSafetyFeaturesEnabled } from "../src/lib/feature-flags";
import { routeAllowed } from "../src/lib/route-policy";
import { createSignRequest, enrollSigner, getSignerCredential, verifyOrganization } from "../src/lib/services/crew-sign";
import { createBid } from "../src/lib/services/bids";
import { createSolicitation } from "../src/lib/services/solicitations";
import { createEmployee, createProject, getEmployee } from "../src/lib/services/work";
import { TAILGATE_TOPICS } from "../src/lib/tailgate-topics";
import { addWorker, createAgency, createCompany, projectInput } from "./helpers";

const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const STROKES = JSON.stringify([[{ x: 2, y: 4 }, { x: 18, y: 20 }, { x: 30, y: 12 }]]);

afterEach(() => {
  process.env.LEGACY_NON_SAFETY_FEATURES = "true";
});

describe("S1.1 worker reminders access", () => {
  it("denies workers write access used by reminders and keeps admin and safety allowed", async () => {
    const admin = await createCompany("Reminders Co");
    const worker = await addWorker(admin);
    expect(can(worker, "write_operations")).toBe(false);
    expect(can(admin, "write_operations")).toBe(true);
    expect(routeAllowed("CONTRACTOR", "/app/reminders", "WORKER")).toBe(false);
    expect(routeAllowed("CONTRACTOR", "/app/reminders", "ADMIN")).toBe(true);
    expect(routeAllowed("CONTRACTOR", "/app/reminders", "SAFETY_MANAGER")).toBe(true);
  });
});

describe("S1.2 legacy actions stay behind the flag", () => {
  it("refuses bid and solicitation writes when the legacy switch is off", async () => {
    process.env.LEGACY_NON_SAFETY_FEATURES = "false";
    expect(legacyNonSafetyFeaturesEnabled()).toBe(false);
    expect(() => assertLegacyFeaturesEnabled()).toThrow(/not_found/);
    const admin = await createCompany("Legacy Off Co");
    const agency = await createAgency("Legacy Off Agency");
    await expect(
      createBid(admin, { agencyName: "City of Fresno", ownerType: "PUBLIC_AGENCY", bidNumber: "1", title: "Slurry seal", dueAt: "2027-01-10T14:00" }),
    ).rejects.toMatchObject({ code: "not_found" });
    await expect(
      createSolicitation(agency, {
        solicitationNumber: "S-1",
        title: "Hidden",
        category: "PUBLIC_WORKS",
        description: "Should stay hidden",
        city: "Fresno",
        county: "Fresno",
        dueAt: "2027-02-01T17:00",
      }),
    ).rejects.toMatchObject({ code: "not_found" });
  });
});

describe("S1.3 signature verify unknown id", () => {
  it("marks an unknown record id as missing and still verifies a known meeting", async () => {
    const admin = await createCompany("Verify Co");
    const unknown = await verifyOrganization(admin.organizationId, "does-not-exist");
    expect(unknown.unknownRecord).toBe(true);
    expect(unknown.ok).toBe(false);
    const whole = await verifyOrganization(admin.organizationId);
    expect(whole.unknownRecord).toBe(false);
    const pending = await createSignRequest(admin, {
      recordType: "JHA_SIGNOFF",
      title: "Pending JHA",
      body: "Awaiting the owner signature.",
      language: "en",
      formCode: "JHA",
    });
    const unsigned = await verifyOrganization(admin.organizationId, pending.recordId);
    expect(unsigned.unknownRecord).toBe(false);
    expect(unsigned.ok).toBe(false);
    expect(unsigned.eventCount).toBe(0);
  });
});

describe("S1.4 tenant-scoped enroll and org switch reads", () => {
  it("does not return another company's signer credential or membership", async () => {
    const alpha = await createCompany("Alpha Enroll");
    const beta = await createCompany("Beta Enroll");
    const project = await createProject(alpha, projectInput({ name: "Alpha Job" }));
    const employee = await createEmployee(alpha, {
      firstName: "Luz",
      lastName: "Martinez",
      email: "",
      phone: "",
      jobTitle: "Crew",
      trade: "Labor",
      preferredLanguage: "en",
      hireDate: "",
      status: "ACTIVE",
      workerType: "W2",
    });
    await enrollSigner(
      alpha,
      {
        employeeId: employee.id,
        language: "en",
        agreed: "yes",
        printedName: "Luz Martinez",
        signaturePng: PNG,
        strokes: STROKES,
        pin: "2468",
        confirmPin: "2468",
      },
      { ip: "203.0.113.10", userAgent: "vitest", deviceId: "stage1" },
    );

    const own = await getSignerCredential(alpha, employee.id);
    expect(own?.employeeId).toBe(employee.id);

    await expect(getEmployee(beta, employee.id)).rejects.toMatchObject({ code: "not_found" });
    const leaked = await getSignerCredential(beta, employee.id);
    expect(leaked).toBeNull();

    bindTenant(beta);
    const switched = await tenantPrisma.membership.findFirst({
      where: { userId: beta.userId, organizationId: alpha.organizationId },
    });
    expect(switched).toBeNull();
    const ownMembership = await tenantPrisma.membership.findFirst({
      where: { userId: beta.userId, organizationId: beta.organizationId },
    });
    expect(ownMembership?.organizationId).toBe(beta.organizationId);

    const source = readFileSync("src/app/app/employees/[id]/enroll/page.tsx", "utf8");
    expect(source).not.toMatch(/from "@\/lib\/db"/);
    const actions = readFileSync("src/server/actions.ts", "utf8");
    expect(actions).toMatch(/tenantPrisma\.membership\.findFirst/);
    expect(actions).not.toMatch(/prisma\.membership\.findFirst/);
    void project;
  });
});

describe("S1.5 tailgate topic library", () => {
  it("keeps the original five topics and adds bilingual reviewed-pending topics", () => {
    expect(TAILGATE_TOPICS.length).toBeGreaterThanOrEqual(15);
    expect(TAILGATE_TOPICS.slice(0, 5).map((topic) => topic.code)).toEqual(["1541", "3395", "1670", "1509", "1598"]);
    expect(TAILGATE_TOPICS[0]?.titleEn).toBe("Trenching, Excavation & Cave-in Protection (§ 1541)");
    expect(TAILGATE_TOPICS[1]?.titleEn).toBe("Heat Illness Prevention & Emergency Hydration (§ 3395)");
    expect(TAILGATE_TOPICS[2]?.titleEn).toBe("Fall Protection & Personal Fall Arrest Systems (§ 1670)");
    expect(TAILGATE_TOPICS[3]?.titleEn).toBe("Code of Safe Practices & PPE Requirements (§ 1509)");
    expect(TAILGATE_TOPICS[4]?.titleEn).toBe("Traffic Control & High-Visibility Garments (§ 1598)");
    const titles = TAILGATE_TOPICS.map((topic) => topic.titleEn.toLowerCase()).join(" ");
    for (const word of ["fencing", "painting", "electrical", "equipment", "concrete", "housekeeping", "heat"]) {
      expect(titles).toContain(word);
    }
    for (const topic of TAILGATE_TOPICS) {
      expect(topic.titleEn.length).toBeGreaterThan(8);
      expect(topic.titleEs.length).toBeGreaterThan(8);
      expect(topic.hazardsEn.length).toBeGreaterThan(8);
      expect(topic.hazardsEs.length).toBeGreaterThan(8);
      expect(topic.precautionsEn.length).toBeGreaterThan(8);
      expect(topic.ppeEn.length).toBeGreaterThan(8);
    }
    expect(TAILGATE_TOPICS.filter((topic) => topic.reviewStatus === "PENDING_QUALIFIED_REVIEW").length).toBeGreaterThanOrEqual(10);
  });
});

describe("S1.8 catalog load stays catalog-only", () => {
  it("refuses a production-looking database URL", async () => {
    const { spawnSync } = await import("node:child_process");
    const result = spawnSync("npx", ["tsx", "scripts/load-regulatory-catalog.ts"], {
      encoding: "utf8",
      env: { ...process.env, DATABASE_URL: "postgresql://owner:secret@ep-example.neon.tech/calsite", NODE_ENV: "development" },
    });
    expect(result.status).not.toBe(0);
    expect(`${result.stderr}${result.stdout}`).toMatch(/Refusing to load the catalog/);
  });
});
