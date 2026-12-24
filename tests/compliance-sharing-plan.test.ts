import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PLANS } from "../src/lib/billing/plans";
import { prisma } from "../src/lib/db";
import { respondToShare, revokeShare, setShareScopes } from "../src/lib/services/monitoring";
import { createAgency, createCompany } from "./helpers";

async function pendingShare(contractorOrgId: string, agency: { organizationId: string; userId: string }) {
  return prisma.complianceShare.create({
    data: {
      agencyOrgId: agency.organizationId,
      contractorOrgId,
      requestedById: agency.userId,
      status: "PENDING",
    },
  });
}

describe("compliance sharing plan feature", () => {
  const previous = process.env.BILLING_ENFORCED;

  beforeEach(() => {
    process.env.BILLING_ENFORCED = "true";
  });

  afterEach(() => {
    if (previous === undefined) delete process.env.BILLING_ENFORCED;
    else process.env.BILLING_ENFORCED = previous;
  });

  it("includes compliance sharing on every contractor plan and on no agency plan", () => {
    expect(PLANS.CONTRACTOR_STARTER.features).toContain("compliance_sharing");
    expect(PLANS.CONTRACTOR_PRO.features).toContain("compliance_sharing");
    expect(PLANS.CONTRACTOR_ENTERPRISE.features).toContain("compliance_sharing");
    expect(PLANS.AGENCY_STANDARD.features).not.toContain("compliance_sharing");
    expect(PLANS.AGENCY_ENTERPRISE.features).not.toContain("compliance_sharing");
  });

  it("lets a Starter contractor accept a share and refuses a writable plan without the feature", async () => {
    const agency = await createAgency("Share Agency");
    const starter = await createCompany("Share Starter");
    const share = await pendingShare(starter.organizationId, agency);
    await respondToShare(starter, share.id, true);

    const denied = {
      ...starter,
      access: {
        ...starter.access,
        writable: true,
        features: new Set([...starter.access.features].filter((feature) => feature !== "compliance_sharing")),
      },
    };
    const otherAgency = await createAgency("Denied Share Agency");
    const otherShare = await pendingShare(starter.organizationId, otherAgency);
    await expect(respondToShare(denied, otherShare.id, true)).rejects.toMatchObject({ code: "plan_upgrade_required" });
    await expect(setShareScopes(denied, share.id, ["SUMMARY"])).rejects.toMatchObject({ code: "plan_upgrade_required" });
  });

  it("still lets a lapsed contractor revoke a share", async () => {
    const agency = await createAgency("Revoke Agency");
    const contractor = await createCompany("Revoke Co");
    const share = await pendingShare(contractor.organizationId, agency);
    await respondToShare(contractor, share.id, true);
    await prisma.subscription.update({
      where: { organizationId: contractor.organizationId },
      data: { trialEndsAt: new Date(Date.now() - 24 * 60 * 60 * 1000) },
    });
    const membership = await prisma.membership.findFirstOrThrow({
      where: { userId: contractor.userId, organizationId: contractor.organizationId },
      include: { user: true, organization: { include: { subscription: true } } },
    });
    const { buildActor } = await import("../src/lib/actor");
    const lapsed = buildActor({
      user: membership.user,
      role: membership.role,
      organization: membership.organization,
      subscription: membership.organization.subscription,
    });
    expect(lapsed.access.writable).toBe(false);
    await revokeShare(lapsed, share.id);
    expect((await prisma.complianceShare.findUniqueOrThrow({ where: { id: share.id } })).status).toBe("REVOKED");
  });
});
