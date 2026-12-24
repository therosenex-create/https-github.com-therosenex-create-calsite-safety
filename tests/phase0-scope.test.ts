import { describe, expect, it } from "vitest";
import { PLANS } from "../src/lib/billing/plans";
import {
  LEGACY_ROUTE_PREFIXES,
  isLegacyNonSafetyPath,
  legacyNonSafetyFeaturesEnabled,
  legacyRouteHidden,
} from "../src/lib/feature-flags";
import { en, es, t } from "../src/lib/i18n";
import { navFor } from "../src/lib/navigation";
import { prisma } from "../src/lib/db";
import { updateEmrStatistic, updatePrequalProfile } from "../src/lib/services/bids";
import { createCompany } from "./helpers";

const off = { LEGACY_NON_SAFETY_FEATURES: undefined };
const on = { LEGACY_NON_SAFETY_FEATURES: "true" };

describe("LEGACY_NON_SAFETY_FEATURES", () => {
  it("defaults to off and accepts only explicit on values", () => {
    expect(legacyNonSafetyFeaturesEnabled({})).toBe(false);
    expect(legacyNonSafetyFeaturesEnabled({ LEGACY_NON_SAFETY_FEATURES: "" })).toBe(false);
    expect(legacyNonSafetyFeaturesEnabled({ LEGACY_NON_SAFETY_FEATURES: "false" })).toBe(false);
    expect(legacyNonSafetyFeaturesEnabled({ LEGACY_NON_SAFETY_FEATURES: "0" })).toBe(false);
    expect(legacyNonSafetyFeaturesEnabled({ LEGACY_NON_SAFETY_FEATURES: "off" })).toBe(false);
    expect(legacyNonSafetyFeaturesEnabled({ LEGACY_NON_SAFETY_FEATURES: "no" })).toBe(false);
    for (const value of ["true", "TRUE", "1", "on", " yes "]) {
      expect(legacyNonSafetyFeaturesEnabled({ LEGACY_NON_SAFETY_FEATURES: value })).toBe(true);
    }
  });

  it("hides the out-of-scope routes, including child paths, when the switch is off", () => {
    expect(LEGACY_ROUTE_PREFIXES).toEqual([
      "/app/bids",
      "/app/opportunities",
      "/app/solicitations",
      "/app/public-works",
      "/app/contracts",
      "/app/licensing",
      "/app/permits",
      "/app/jurisdictions",
      "/app/local-rules",
      "/bids",
    ]);
    for (const prefix of LEGACY_ROUTE_PREFIXES) {
      expect(legacyRouteHidden(prefix, off), prefix).toBe(true);
      expect(legacyRouteHidden(`${prefix}/child`, off), prefix).toBe(true);
      expect(legacyRouteHidden(`${prefix}?q=1`, off), prefix).toBe(true);
      expect(isLegacyNonSafetyPath(prefix)).toBe(true);
      expect(legacyRouteHidden(prefix, on), prefix).toBe(false);
    }
    expect(legacyRouteHidden("/app/bids/prequal", off)).toBe(true);
    expect(legacyRouteHidden("/app/bids/abc/print", off)).toBe(true);
    expect(legacyRouteHidden("/app/solicitations/abc", off)).toBe(true);
    expect(legacyRouteHidden("/app/contracts/abc", off)).toBe(true);
  });

  it("leaves safety, monitoring, and meetings routes available when the switch is off", () => {
    for (const path of [
      "/",
      "/pricing",
      "/app",
      "/app/projects",
      "/app/projects/abc",
      "/app/tailgates",
      "/app/meetings",
      "/app/meetings/abc",
      "/app/iipp",
      "/app/inspections",
      "/app/incidents",
      "/app/check-in",
      "/app/employees",
      "/app/training",
      "/app/documents",
      "/app/regulatory",
      "/app/packets",
      "/app/heat",
      "/app/smoke",
      "/app/sign",
      "/app/sharing",
      "/app/contractors",
      "/app/contractors/abc",
      "/app/audit",
      "/app/settings",
      "/app/billing",
      "/app/guidance",
      "/install",
      "/app/bid",
      "/app/solicitationsx",
      "/bids-extra",
    ]) {
      expect(legacyRouteHidden(path, off), path).toBe(false);
    }
  });
});

describe("navigation scope", () => {
  it("shows one Tailgates item and hides legacy items when the switch is off", () => {
    const contractor = navFor("CONTRACTOR", false);
    const hrefs = [...contractor.primary, ...contractor.more].map(([href]) => href);
    expect(hrefs.filter((href) => href === "/app/tailgates")).toEqual(["/app/tailgates"]);
    expect(hrefs).not.toContain("/app/meetings");
    for (const prefix of ["/app/bids", "/app/opportunities", "/app/licensing", "/app/permits", "/app/public-works", "/app/contracts", "/app/jurisdictions", "/app/local-rules"]) {
      expect(hrefs, prefix).not.toContain(prefix);
    }
    expect(hrefs).toContain("/app/inspections");
    expect(hrefs).toContain("/app/sharing");
    expect(hrefs).toContain("/app/settings");

    const organization = navFor("AGENCY", false);
    expect(organization.primary.map(([href]) => href)).toEqual(["/app", "/app/contractors", "/app/audit", "/app/settings"]);
    expect(organization.primary.map(([, key]) => key)).toEqual(["agency.dashboard", "nav.contractors", "agency.audit", "agency.settings"]);
    const orgHrefs = [...organization.primary, ...organization.more].map(([href]) => href);
    expect(orgHrefs).not.toContain("/app/solicitations");
    expect(orgHrefs).toContain("/app/contractors");
    expect(orgHrefs).toContain("/app/audit");
  });

  it("keeps the legacy menu items behind the switch and still omits Meetings", () => {
    const hrefs = [...navFor("CONTRACTOR", true).primary, ...navFor("CONTRACTOR", true).more].map(([href]) => href);
    expect(hrefs).toContain("/app/bids");
    expect(hrefs).toContain("/app/opportunities");
    expect(hrefs).toContain("/app/licensing");
    expect(hrefs).not.toContain("/app/meetings");
    const agencyOn = navFor("AGENCY", true);
    expect(agencyOn.primary.map(([href]) => href)).not.toContain("/app/solicitations");
    expect([...agencyOn.primary, ...agencyOn.more].map(([href]) => href)).toContain("/app/solicitations");
  });

  it("gives a worker the field list and leaves the admin list unchanged", () => {
    const worker = navFor("CONTRACTOR", false, "WORKER");
    expect(worker.primary.map(([href]) => href)).toEqual(["/app", "/app/check-in", "/app/tailgates", "/app/inspections", "/app/incidents"]);
    expect(worker.more.map(([href]) => href)).toEqual(["/app/acknowledge", "/app/training", "/app/iipp", "/app/drafts", "/app/settings"]);
    expect(worker.more.map(([href]) => href)).not.toContain("/app/billing");
    expect(worker.primary.map(([, key]) => key)).toEqual(["nav.dashboard", "nav.checkIn", "nav.tailgates", "nav.inspections", "nav.incidents"]);
    const admin = navFor("CONTRACTOR", false, "ADMIN");
    expect(admin.primary.map(([href]) => href)).toContain("/app/projects");
    expect(admin.more.map(([href]) => href)).toContain("/app/settings");
    expect(admin.more.map(([href]) => href)).not.toContain("/app/meetings");
  });
});

describe("safety positioning copy", () => {
  it("names the product and states the guardrail in English and Spanish", () => {
    expect(en["landing.lead"]).toBe("Your Entire Construction Safety Program. One Platform.");
    expect(es["landing.lead"]).toBe("Todo su programa de seguridad en construcción. Una plataforma.");
    expect(en["landing.for"]).toMatch(/safety documentation, inspections, employee training, tailgate meetings, projects, and compliance records/i);
    expect(es["landing.for"]).toMatch(/documentación de seguridad/);
    expect(en["landing.not2"]).toMatch(/does not file/i);
    expect(en["landing.not3"]).toMatch(/compliance score/);
    expect(en["landing.not4"]).toMatch(/not a company record/);
    expect(es["landing.not4"]).toMatch(/no es un registro/);
    expect(en["pricing.limits"]).toMatch(/compliance score/);
    expect(en["landing.for"]).not.toMatch(/nationwide/i);
    expect(en["footer.guardrail"]).toContain("competent person");
    expect(en["footer.guardrail"]).toContain("does not transfer an employer's legal safety duties");
    expect(en["footer.guardrail"]).toContain("human review");
    expect(es["footer.guardrail"]).toContain("persona competente");
    expect(es["footer.guardrail"]).toContain("revisión humana");
    expect(en["pricing.lead"]).not.toMatch(/bid|estimat|solicit/i);
    expect(es["pricing.lead"]).not.toMatch(/licit|estim/i);
    expect(en["landing.contractorsBody"]).not.toMatch(/bid|estimat|solicit/i);
    expect(es["landing.contractorsBody"]).not.toMatch(/licit|estim/i);
    expect(en["landing.agenciesBody"]).not.toMatch(/bid|estimat|solicit|post /i);
    expect(es["landing.agenciesBody"]).not.toMatch(/licit|estim/i);
    for (const plan of Object.values(PLANS)) {
      const text = [plan.name, plan.tagline, ...plan.highlights].join(" ");
      expect(text, plan.key).not.toMatch(/bid desk|solicitations|estimate|Agency/i);
    }
    expect(PLANS.CONTRACTOR_PRO.features).toContain("bid_desk");
    expect(PLANS.AGENCY_STANDARD.features).toContain("monitoring");
    expect(PLANS.AGENCY_STANDARD.name).toBe("Organization Standard");
  });

  it("renames the account kind in the UI without changing the enum value", () => {
    expect(t("en", "enum.OrgKind.AGENCY")).toBe("Organization");
    expect(t("es", "enum.OrgKind.AGENCY")).toBe("Organización");
    expect(en["signup.agency"]).toContain("general contractor, owner, or consultant");
    expect(es["signup.agency"]).toContain("contratista general, propietario o consultor");
    expect(en["nav.sharing"]).not.toMatch(/agency/i);
    expect(en["share.intro"]).not.toMatch(/\bagenc/i);
    expect(en["mon.intro"]).toMatch(/organization/i);
    expect(en["mon.empty"]).not.toMatch(/solicit/i);
  });
});

describe("EMR safety statistic", () => {
  it("stays editable without clearing the prequalification bonding note", async () => {
    const admin = await createCompany();
    await updatePrequalProfile(admin, { emrRate: "0.91", emrYear: "2025", bondingNote: "Single $2M" });
    await updateEmrStatistic(admin, { emrRate: "0.86", emrYear: "2026" });
    const org = await prisma.organization.findUniqueOrThrow({ where: { id: admin.organizationId } });
    expect(org.emrRate).toBe(0.86);
    expect(org.emrYear).toBe(2026);
    expect(org.bondingNote).toBe("Single $2M");
  });
});
