import { describe, expect, it } from "vitest";
import { assertCan } from "../src/lib/authz";
import { navFor } from "../src/lib/navigation";
import { inviteMember, rolesFor } from "../src/lib/services/accounts";
import { requestMonitoring } from "../src/lib/services/monitoring";
import { createCompany } from "./helpers";

describe("organization reviewer", () => {
  it("reads the shared view and cannot invite, bill, or request a grant", async () => {
    const agency = await createCompany("City Review", "AGENCY");
    const email = `reviewer-${Date.now()}@example.com`;
    const membership = await inviteMember(agency, {
      name: "Rae Reviewer",
      email,
      password: "Correct-Horse-2",
      role: "ORG_REVIEWER",
    });
    const reviewer = { ...agency, userId: membership.userId, role: "ORG_REVIEWER" as const, email, name: "Rae Reviewer" };

    expect(() => assertCan(reviewer, "view_monitoring")).not.toThrow();
    expect(() => assertCan(reviewer, "manage_members")).toThrow(/forbidden/);
    expect(() => assertCan(reviewer, "manage_billing")).toThrow(/forbidden/);
    expect(() => assertCan(reviewer, "manage_solicitations")).toThrow(/forbidden/);
    await expect(requestMonitoring(reviewer, {})).rejects.toMatchObject({ code: "forbidden" });
    await expect(
      inviteMember(agency, { name: "Nope", email: `worker-${Date.now()}@example.com`, password: "Correct-Horse-2", role: "WORKER" }),
    ).rejects.toMatchObject({ code: "forbidden" });

    const contractor = await createCompany("Crew Co");
    await expect(
      inviteMember(contractor, { name: "Nope", email: `review-${Date.now()}@example.com`, password: "Correct-Horse-2", role: "ORG_REVIEWER" }),
    ).rejects.toMatchObject({ code: "forbidden" });

    expect(navFor("AGENCY", false, "ORG_REVIEWER").primary.map(([href]) => href)).not.toContain("/app/audit");
    expect(navFor("AGENCY", false, "ORG_REVIEWER").more.map(([href]) => href)).not.toContain("/app/billing");
    expect(navFor("AGENCY", true, "ORG_REVIEWER").more.map(([href]) => href)).not.toContain("/app/solicitations");
    expect(navFor("AGENCY", true, "ADMIN").more.map(([href]) => href)).toContain("/app/solicitations");
    expect(navFor("AGENCY", false, "ADMIN").primary.map(([href]) => href)).toContain("/app/audit");
    expect(navFor("AGENCY", false, "ADMIN").more.map(([href]) => href)).toContain("/app/billing");
    expect(rolesFor("AGENCY", "WORKER")).toEqual(["WORKER", "ADMIN", "SAFETY_MANAGER", "ORG_REVIEWER"]);
  });
});
