import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildActor, type Actor } from "../src/lib/actor";
import { assertCan, can } from "../src/lib/authz";
import { routeAllowed } from "../src/lib/route-policy";
import { bindTenant, prisma, tenantPrisma } from "../src/lib/db";
import { createBid } from "../src/lib/services/bids";
import { getContractorSummary, listMonitoredContractors, listSharedIncidents, listSharesForContractor, readSharedIncidentNarrative, requestMonitoring, respondToShare, revokeShare, setShareScopes } from "../src/lib/services/monitoring";
import {
  addSolicitationAddendum,
  awardSolicitation,
  closeSolicitation,
  createSolicitation,
  getAgencySolicitation,
  getOpportunity,
  importToBidDesk,
  joinPlanHolders,
  listOpportunities,
  listPublicSolicitations,
  publishSolicitation,
  submitBidResponse,
  withdrawBidResponse,
} from "../src/lib/services/solicitations";
import { createEmployee, createIncident, createProject, updateProject } from "../src/lib/services/work";
import { utcToPacificInput } from "../src/lib/time";
import { addWorker, asRole, createAgency, createCompany, projectInput } from "./helpers";

const DAY = 24 * 60 * 60 * 1000;

async function reload(actor: Actor): Promise<Actor> {
  const membership = await prisma.membership.findFirstOrThrow({
    where: { userId: actor.userId, organizationId: actor.organizationId },
    include: { user: true, organization: { include: { subscription: true } } },
  });
  return buildActor({ user: membership.user, role: membership.role, organization: membership.organization, subscription: membership.organization.subscription });
}

function solicitationInput(overrides: Record<string, string> = {}) {
  return {
    solicitationNumber: "PW-2027-014",
    title: "2027 Districtwide Asphalt Maintenance and Slurry Seal",
    category: "Slurry seal and crack seal",
    description: "Crack seal, Type II slurry seal, and restriping at four campuses during summer break.",
    city: "Fresno",
    county: "Fresno",
    dueAt: utcToPacificInput(new Date(Date.now() + 10 * DAY)),
    prebidAt: "",
    prebidMandatory: "",
    prebidLocation: "",
    engineerEstimate: "$485,000",
    bidBondPercent: "10",
    licenseClassRequired: "A or C-12",
    dirRequired: "on",
    requireIipp: "on",
    maxEmr: "1.25",
    safetyRequirements: "Site-specific safety plan and daily tailgates.",
    contactName: "Maria Lopez",
    contactEmail: "purchasing@example.gov",
    ...overrides,
  };
}

async function openSolicitation(agency: Actor, overrides: Record<string, string> = {}) {
  const draft = await createSolicitation(agency, solicitationInput(overrides));
  return publishSolicitation(agency, draft.id);
}

describe("organizations and roles", () => {
  it("registers agencies and contractors with a 14-day trial on the right default plan", async () => {
    const agency = await createAgency();
    const contractor = await createCompany("Valley Paving");
    expect(agency.orgKind).toBe("AGENCY");
    expect(contractor.orgKind).toBe("CONTRACTOR");
    const subs = await prisma.subscription.findMany({ where: { organizationId: { in: [agency.organizationId, contractor.organizationId] } } });
    const byOrg = new Map(subs.map((sub) => [sub.organizationId, sub]));
    expect(byOrg.get(agency.organizationId)?.plan).toBe("AGENCY_STANDARD");
    expect(byOrg.get(contractor.organizationId)?.plan).toBe("CONTRACTOR_STARTER");
    const trialDays = ((byOrg.get(agency.organizationId)?.trialEndsAt?.getTime() ?? 0) - Date.now()) / DAY;
    expect(trialDays).toBeGreaterThan(13.9);
    expect(trialDays).toBeLessThanOrEqual(14);
    // Agencies do not get a contractor IIPP template.
    expect(await prisma.iippProgram.count({ where: { organizationId: agency.organizationId } })).toBe(0);
  });

  it("denies contractor operations to agencies and agency operations to contractors", async () => {
    const agency = await createAgency();
    const contractor = await createCompany();
    await expect(createProject(agency, projectInput())).rejects.toMatchObject({ code: "forbidden" });
    await expect(createIncident(agency, { projectId: "", type: "NEAR_MISS", severity: "LOW", occurredAt: "2026-11-02T08:15", description: "x".repeat(12), status: "OPEN" })).rejects.toMatchObject({ code: "forbidden" });
    await expect(createSolicitation(contractor, solicitationInput())).rejects.toMatchObject({ code: "forbidden" });
    await expect(listMonitoredContractors(contractor)).rejects.toMatchObject({ code: "forbidden" });
    await expect(listOpportunities(agency)).rejects.toMatchObject({ code: "forbidden" });
    expect(can(asRole(agency, "WORKER"), "manage_solicitations")).toBe(false);
    expect(can(asRole(agency, "WORKER"), "view_monitoring")).toBe(true);
    expect(can(asRole(contractor, "SAFETY_MANAGER"), "manage_sharing")).toBe(false);
  });

  it("keeps each side on its own screens", () => {
    expect(routeAllowed("AGENCY", "/app/solicitations/abc")).toBe(true);
    expect(routeAllowed("AGENCY", "/app/projects")).toBe(false);
    expect(routeAllowed("AGENCY", "/app/incidents/1")).toBe(false);
    expect(routeAllowed("AGENCY", "/app/billing")).toBe(true);
    expect(routeAllowed("AGENCY", "/app")).toBe(true);
    expect(routeAllowed("CONTRACTOR", "/app/contractors")).toBe(false);
    expect(routeAllowed("CONTRACTOR", "/app/solicitationsx")).toBe(true);
    expect(routeAllowed("CONTRACTOR", "/app/opportunities/1")).toBe(true);
    expect(routeAllowed("CONTRACTOR", "/app/audit")).toBe(true);
  });
});

describe("solicitations", () => {
  it("runs the full public bid workflow with sealed amounts until the due time", async () => {
    const agency = await createAgency();
    const low = await createCompany("Low Bidder Paving");
    const high = await createCompany("High Bidder Paving");

    const draft = await createSolicitation(agency, solicitationInput());
    expect(await listPublicSolicitations()).toHaveLength(0);
    await expect(getOpportunity(low, draft.id)).rejects.toMatchObject({ code: "not_found" });

    await publishSolicitation(agency, draft.id);
    const listed = await listPublicSolicitations({ q: "slurry" });
    expect(listed.map((row) => row.id)).toEqual([draft.id]);
    expect(Object.keys(listed[0])).not.toContain("contactEmail");

    await joinPlanHolders(low, draft.id);
    await joinPlanHolders(high, draft.id);
    await addSolicitationAddendum(agency, { solicitationId: draft.id, issuedOn: "2026-12-12", summary: "Adds Lincoln Elementary parking lot, 18,000 SF slurry." });

    await expect(submitBidResponse(low, { solicitationId: draft.id, bidTotal: "$412,850.00", addendaAcknowledged: "0" })).rejects.toMatchObject({ code: "addenda_unacknowledged" });
    await submitBidResponse(low, { solicitationId: draft.id, bidTotal: "$412,850.00", addendaAcknowledged: "1" });
    await submitBidResponse(high, { solicitationId: draft.id, bidTotal: "$455,000", addendaAcknowledged: "1" });

    bindTenant(high);
    const visibleToHigh = await tenantPrisma.solicitationResponse.findMany({ where: { solicitationId: draft.id } });
    expect(visibleToHigh.map((row) => row.contractorOrgId)).toEqual([high.organizationId]);
    const opportunity = await getOpportunity(high, draft.id);
    expect(opportunity.planHolders).toEqual(["Low Bidder Paving", "High Bidder Paving"]);
    expect(JSON.stringify(opportunity)).not.toContain("412850");

    const sealed = await getAgencySolicitation(agency, draft.id);
    expect(sealed.unsealed).toBe(false);
    expect(sealed.responses.every((row) => row.bidTotalCents === null)).toBe(true);
    await expect(awardSolicitation(agency, draft.id, sealed.responses[0].id)).rejects.toMatchObject({ code: "invalid_state" });

    const afterDue = new Date(Date.now() + 11 * DAY);
    await expect(submitBidResponse(low, { solicitationId: draft.id, bidTotal: "1", addendaAcknowledged: "1" }, afterDue)).rejects.toMatchObject({ code: "bids_closed" });
    const opened = await getAgencySolicitation(agency, draft.id, afterDue);
    expect(opened.unsealed).toBe(true);
    expect(opened.responses.map((row) => row.contractor.name)).toEqual(["Low Bidder Paving", "High Bidder Paving"]);
    expect(opened.responses[0].bidTotalCents).toBe(41285000);
    expect(opened.responses[0].flags).toEqual(expect.arrayContaining(["no_dir", "no_license", "iipp_template", "emr"]));

    await awardSolicitation(agency, draft.id, opened.responses[0].id, afterDue);
    const statuses = await prisma.solicitationResponse.findMany({ where: { solicitationId: draft.id }, orderBy: { bidTotalCents: "asc" } });
    expect(statuses.map((row) => row.status)).toEqual(["AWARDED", "NOT_AWARDED"]);
    const share = await prisma.complianceShare.findFirstOrThrow({ where: { agencyOrgId: agency.organizationId } });
    expect(share.contractorOrgId).toBe(low.organizationId);
    expect(share.status).toBe("PENDING");
  });

  it("isolates solicitations between agencies and lets contractors withdraw before the due time", async () => {
    const agency = await createAgency();
    const otherAgency = await createAgency("County of Kern");
    const contractor = await createCompany();
    const row = await openSolicitation(agency);
    await expect(getAgencySolicitation(otherAgency, row.id)).rejects.toMatchObject({ code: "not_found" });
    await expect(addSolicitationAddendum(otherAgency, { solicitationId: row.id, issuedOn: "2026-12-12", summary: "Hostile edit" })).rejects.toMatchObject({ code: "not_found" });
    await submitBidResponse(contractor, { solicitationId: row.id, bidTotal: "100000", addendaAcknowledged: "0" });
    await withdrawBidResponse(contractor, row.id);
    const mine = await getOpportunity(contractor, row.id);
    expect(mine.mine?.status).toBe("WITHDRAWN");
    await expect(createSolicitation(agency, solicitationInput())).rejects.toMatchObject({ code: "duplicate" });
  });

  it("imports a solicitation into the contractor bid desk once", async () => {
    const agency = await createAgency();
    const contractor = await createCompany();
    const row = await openSolicitation(agency);
    await addSolicitationAddendum(agency, { solicitationId: row.id, issuedOn: "2026-12-12", summary: "Revised quantities" });
    const bid = await importToBidDesk(contractor, row.id);
    const again = await importToBidDesk(contractor, row.id);
    expect(again.id).toBe(bid.id);
    expect(bid.bidNumber).toBe("PW-2027-014");
    expect(bid.engineerEstimateCents).toBe(48500000);
    expect(await prisma.bidAddendum.count({ where: { bidId: bid.id } })).toBe(1);
    expect((await getOpportunity(contractor, row.id)).importedBidId).toBe(bid.id);
  });
});

describe("award integrity", () => {
  it("refuses to award while bids are sealed, even after an early close, and never awards twice", async () => {
    const agency = await createAgency();
    const a = await createCompany("Alpha Paving");
    const b = await createCompany("Bravo Paving");
    const row = await openSolicitation(agency);
    await submitBidResponse(a, { solicitationId: row.id, bidTotal: "100000", addendaAcknowledged: "0" });
    await submitBidResponse(b, { solicitationId: row.id, bidTotal: "120000", addendaAcknowledged: "0" });
    await closeSolicitation(agency, row.id);
    const sealed = await getAgencySolicitation(agency, row.id);
    await expect(awardSolicitation(agency, row.id, sealed.responses[0].id)).rejects.toMatchObject({ code: "invalid_state" });
    const afterDue = new Date(Date.now() + 11 * DAY);
    const opened = await getAgencySolicitation(agency, row.id, afterDue);
    const results = await Promise.allSettled(opened.responses.map((r) => awardSolicitation(agency, row.id, r.id, afterDue)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await prisma.solicitationResponse.count({ where: { solicitationId: row.id, status: "AWARDED" } })).toBe(1);
  });
});

describe("consent-based monitoring", () => {
  it("shows a summary only while the contractor shares, without names or narratives", async () => {
    const agency = await createAgency();
    const stranger = await createAgency("City of Bakersfield");
    const contractor = await createCompany("Sierra Grading");
    const worker = await addWorker(contractor);
    await createEmployee(contractor, { firstName: "Rosa", lastName: "Quintero", email: "", phone: "", jobTitle: "Operator", trade: "Grading", preferredLanguage: "es", hireDate: "", status: "ACTIVE" });
    const incident = await createIncident(worker, {
      projectId: "",
      type: "INJURY",
      severity: "MEDIUM",
      occurredAt: "2026-11-20T10:00",
      location: "Pad B",
      description: "Rosa Quintero cut her hand on rebar.",
      immediateActions: "First aid",
      peopleInvolved: "Rosa Quintero",
      investigationNotes: "",
      status: "OPEN",
    });

    // Agencies can only ask contractors who bid with them.
    await expect(requestMonitoring(agency, { contractorOrgId: contractor.organizationId })).rejects.toMatchObject({ code: "not_found" });
    const row = await openSolicitation(agency);
    await joinPlanHolders(contractor, row.id);
    const share = await requestMonitoring(agency, { contractorOrgId: contractor.organizationId, note: "Prequalification for summer work" });
    await expect(getContractorSummary(agency, contractor.organizationId)).rejects.toMatchObject({ code: "not_found" });

    const other = await createCompany("Other Co");
    await expect(respondToShare(other, share.id, true)).rejects.toMatchObject({ code: "not_found" });
    await expect(respondToShare(asRole(contractor, "SAFETY_MANAGER"), share.id, true)).rejects.toMatchObject({ code: "forbidden" });
    await respondToShare(contractor, share.id, true);

    const { summary } = await getContractorSummary(agency, contractor.organizationId);
    expect(summary.workers).toBe(1);
    expect(summary.incidentsByType.INJURY).toBe(1);
    expect(summary.openIncidents).toBe(1);
    expect(summary.attention).toEqual(expect.arrayContaining(["iipp_template", "no_dir", "open_incidents"]));
    const serialized = JSON.stringify(summary);
    expect(serialized).not.toContain("Rosa");
    expect(serialized).not.toContain("rebar");

    bindTenant(agency);
    expect(await tenantPrisma.incidentReport.findMany({ where: { organizationId: contractor.organizationId } })).toEqual([]);
    await expect(listSharedIncidents(agency, contractor.organizationId)).rejects.toMatchObject({ code: "not_found" });
    await expect(setShareScopes(other, share.id, ["SUMMARY", "INCIDENTS"])).rejects.toMatchObject({ code: "not_found" });
    await setShareScopes(contractor, share.id, ["SUMMARY", "INCIDENTS"]);
    const shared = await listSharedIncidents(agency, contractor.organizationId);
    expect(shared.map((row) => row.id)).toContain(incident.id);
    expect(JSON.stringify(shared)).not.toContain("rebar");
    await expect(readSharedIncidentNarrative(agency, incident.id)).rejects.toMatchObject({ code: "not_found" });
    await setShareScopes(contractor, share.id, ["SUMMARY", "INCIDENTS", "INCIDENT_NARRATIVE"]);
    expect(await readSharedIncidentNarrative(agency, incident.id)).toContain("rebar");
    await setShareScopes(contractor, share.id, ["SUMMARY"]);
    await expect(listSharedIncidents(agency, contractor.organizationId)).rejects.toMatchObject({ code: "not_found" });
    expect(await prisma.auditEvent.count({ where: { entityId: share.id, action: { in: ["grant_scope", "revoke_scope"] } } })).toBeGreaterThan(0);

    await expect(getContractorSummary(stranger, contractor.organizationId)).rejects.toMatchObject({ code: "not_found" });
    await listMonitoredContractors(agency);
    await getContractorSummary(agency, contractor.organizationId);
    const contractorAudit = await prisma.auditEvent.findMany({ where: { organizationId: contractor.organizationId, action: "agency_viewed_summary" } });
    expect(contractorAudit).toHaveLength(1);
    const listed = await listMonitoredContractors(agency, new Date(Date.now() + 2 * 60 * 60 * 1000));
    expect(listed[0].summary?.workers).toBe(1);
    expect(await prisma.auditEvent.count({ where: { organizationId: contractor.organizationId, action: "agency_viewed_summary" } })).toBe(2);

    await revokeShare(contractor, share.id);
    await expect(getContractorSummary(agency, contractor.organizationId)).rejects.toMatchObject({ code: "not_found" });
    expect((await listSharesForContractor(contractor))[0].status).toBe("REVOKED");
  });
});

describe("plan enforcement", () => {
  const previous = process.env.BILLING_ENFORCED;
  beforeEach(() => {
    process.env.BILLING_ENFORCED = "true";
  });
  afterEach(() => {
    if (previous === undefined) delete process.env.BILLING_ENFORCED;
    else process.env.BILLING_ENFORCED = previous;
  });

  it("applies Starter limits and features during the trial", async () => {
    const contractor = await reload(await createCompany());
    expect(contractor.access.reason).toBe("trial");
    for (let i = 0; i < 3; i += 1) await createProject(contractor, projectInput({ name: `Project ${i}` }));
    await expect(createProject(contractor, projectInput({ name: "Project 4" }))).rejects.toMatchObject({ code: "plan_limit_projects" });
    const finished = await createProject(contractor, projectInput({ name: "Finished job", status: "COMPLETE" }));
    await expect(updateProject(contractor, finished.id, projectInput({ name: "Finished job", status: "ACTIVE" }))).rejects.toMatchObject({ code: "plan_limit_projects" });
    await expect(createBid(contractor, { agencyName: "City of Fresno", ownerType: "PUBLIC_AGENCY", bidNumber: "1", title: "Slurry seal", dueAt: "2027-01-10T14:00" })).rejects.toMatchObject({
      code: "plan_upgrade_required",
    });
    await prisma.subscription.update({ where: { organizationId: contractor.organizationId }, data: { plan: "CONTRACTOR_PRO", status: "ACTIVE" } });
    const pro = await reload(contractor);
    await createProject(pro, projectInput({ name: "Project 4" }));
    await createBid(pro, { agencyName: "City of Fresno", ownerType: "PUBLIC_AGENCY", bidNumber: "1", title: "Slurry seal", dueAt: "2027-01-10T14:00" });
  });

  it("turns a lapsed workspace read-only but keeps incident reporting and records", async () => {
    const contractor = await createCompany();
    const project = await createProject(contractor, projectInput());
    await prisma.subscription.update({ where: { organizationId: contractor.organizationId }, data: { trialEndsAt: new Date(Date.now() - DAY) } });
    const lapsed = await reload(contractor);
    expect(lapsed.access.writable).toBe(false);
    await expect(createProject(lapsed, projectInput({ name: "Another" }))).rejects.toMatchObject({ code: "subscription_inactive" });
    expect(() => assertCan(lapsed, "write_operations")).toThrow("subscription_inactive");
    const incident = await createIncident(lapsed, {
      projectId: project.id,
      type: "NEAR_MISS",
      severity: "LOW",
      occurredAt: "2026-11-02T08:15",
      location: "Gate",
      description: "Unsecured load nearly fell.",
      immediateActions: "",
      peopleInvolved: "",
      investigationNotes: "",
      status: "OPEN",
    });
    expect(incident.id).toBeTruthy();
    expect(await prisma.project.count({ where: { organizationId: contractor.organizationId } })).toBe(1);
  });

  it("enforces agency solicitation and monitoring limits by plan", async () => {
    const agency = await createAgency();
    await prisma.subscription.update({ where: { organizationId: agency.organizationId }, data: { status: "CANCELED" } });
    const lapsed = await reload(agency);
    await expect(createSolicitation(lapsed, solicitationInput())).rejects.toMatchObject({ code: "subscription_inactive" });
  });
});
