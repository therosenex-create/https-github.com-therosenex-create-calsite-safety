import type { Actor } from "../actor";
import { assertCan, assertFeature, assertKind, hasFeature } from "../authz";
import { prisma, tenantPrisma, bindTenant } from "../db";
import { AppError } from "../errors";
import { parseInput, shareRequestSchema } from "../validation";
import { assertMonitoringCapacity } from "./billing";
import { audit } from "./common";

// Consent-based monitoring. A contractor decides which agencies may see a
// computed compliance summary. Agencies never get row-level access to the
// contractor's employees, incident narratives, or documents.

const DAY = 24 * 60 * 60 * 1000;

// ---------------------------------------------------------------------------
// Agency side

export async function requestMonitoring(actor: Actor, input: unknown) {
  bindTenant(actor);
  assertCan(actor, "manage_solicitations");
  assertFeature(actor, "monitoring");
  const data = parseInput(shareRequestSchema, input);
  const contractor = await prisma.organization.findFirst({ where: { id: data.contractorOrgId, kind: "CONTRACTOR" } });
  if (!contractor) throw new AppError("not_found");
  // Only contractors that took part in one of this agency's solicitations can be asked.
  const relation = await prisma.solicitationResponse.findFirst({
    where: {
      contractorOrgId: contractor.id,
      solicitation: { organizationId: actor.organizationId, ...(data.solicitationId ? { id: data.solicitationId } : {}) },
    },
    select: { solicitationId: true },
  });
  if (!relation) throw new AppError("not_found");
  const existing = await prisma.complianceShare.findUnique({
    where: { agencyOrgId_contractorOrgId: { agencyOrgId: actor.organizationId, contractorOrgId: contractor.id } },
  });
  if (existing && (existing.status === "ACTIVE" || existing.status === "PENDING")) return existing;
  await assertMonitoringCapacity(actor);
  const share = existing
    ? await prisma.complianceShare.update({
        where: { id: existing.id },
        data: { status: "PENDING", requestedById: actor.userId, requestedAt: new Date(), respondedAt: null, respondedById: null, note: data.note, solicitationId: relation.solicitationId },
      })
    : await prisma.complianceShare.create({
        data: { agencyOrgId: actor.organizationId, contractorOrgId: contractor.id, requestedById: actor.userId, note: data.note, solicitationId: relation.solicitationId },
      });
  await audit(prisma, actor, "request_monitoring", "ComplianceShare", share.id, { contractorOrgId: contractor.id });
  return share;
}

export async function stopMonitoring(actor: Actor, shareId: string) {
  bindTenant(actor);
  assertKind(actor, "AGENCY");
  assertCan(actor, "manage_org");
  const share = await prisma.complianceShare.findFirst({ where: { id: shareId, agencyOrgId: actor.organizationId } });
  if (!share) throw new AppError("not_found");
  await prisma.complianceShare.update({ where: { id: share.id }, data: { status: "REVOKED", respondedAt: new Date(), respondedById: actor.userId } });
  await audit(prisma, actor, "stop_monitoring", "ComplianceShare", share.id, {});
}

export async function listMonitoredContractors(actor: Actor, now = new Date()) {
  bindTenant(actor);
  assertCan(actor, "view_monitoring");
  const shares = await prisma.complianceShare.findMany({
    where: { agencyOrgId: actor.organizationId },
    include: { contractor: { select: { id: true, name: true, cslbLicenseNumber: true, dirRegistrationNumber: true } }, solicitation: { select: { number: true } } },
    orderBy: [{ status: "asc" }, { requestedAt: "desc" }],
  });
  const active = shares.filter((share) => share.status === "ACTIVE");
  const summaries = new Map<string, ComplianceSummary>();
  for (const share of active) {
    bindTenant(actor);
    summaries.set(share.contractorOrgId, await computeSummary(share.contractorOrgId, now));
    bindTenant(actor);
    await recordSummaryView(actor, share, now);
  }
  return shares.map((share) => ({ ...share, summary: summaries.get(share.contractorOrgId) ?? null }));
}

export async function getContractorSummary(actor: Actor, contractorOrgId: string) {
  bindTenant(actor);
  assertCan(actor, "view_monitoring");
  const share = await prisma.complianceShare.findUnique({
    where: { agencyOrgId_contractorOrgId: { agencyOrgId: actor.organizationId, contractorOrgId } },
  });
  // Deny by default: no ACTIVE share, no data, and no hint that the company exists.
  if (!share || share.status !== "ACTIVE") throw new AppError("not_found");
  bindTenant(actor);
  const summary = await computeSummary(contractorOrgId);
  bindTenant(actor);
  await recordSummaryView(actor, share);
  return { share, summary };
}

const VIEW_LOG_WINDOW_MS = 60 * 60 * 1000;

export const SHARE_SCOPES = [
  "SUMMARY",
  "TRAINING_STATUS",
  "INSPECTION_STATUS",
  "CORRECTIVE_STATUS",
  "MEETING_STATUS",
  "INCIDENTS",
  "INCIDENT_NARRATIVE",
] as const;

export type ShareScopeName = (typeof SHARE_SCOPES)[number];

function isShareScope(value: string): value is ShareScopeName {
  return (SHARE_SCOPES as readonly string[]).includes(value);
}

/**
 * Logs an agency's view of a contractor summary in both audit logs. Repeat
 * views by the same person within an hour are folded into the first entry so
 * dashboards do not flood the contractor's log.
 */
async function recordSummaryView(actor: Actor, share: { id: string; contractorOrgId: string }, now = new Date()) {
  const recent = await prisma.auditEvent.findFirst({
    where: {
      organizationId: share.contractorOrgId,
      actorUserId: actor.userId,
      action: "agency_viewed_summary",
      entityId: share.id,
      createdAt: { gte: new Date(now.getTime() - VIEW_LOG_WINDOW_MS) },
    },
    select: { id: true },
  });
  if (recent) return;
  await audit(prisma, actor, "view_contractor_summary", "Organization", share.contractorOrgId, {});
  // Transparency: the contractor's own audit log shows each agency view.
  await prisma.auditEvent.create({
    data: {
      organizationId: share.contractorOrgId,
      actorUserId: actor.userId,
      actorRole: actor.role,
      action: "agency_viewed_summary",
      entityType: "ComplianceShare",
      entityId: share.id,
      metadata: { agencyOrgId: actor.organizationId, agencyName: actor.organizationName },
    },
  });
}

// ---------------------------------------------------------------------------
// Contractor side

/** Plans that include compliance sharing may accept or change a share. A lapsed workspace can still revoke. */
function assertComplianceSharing(actor: Actor) {
  if (hasFeature(actor, "compliance_sharing")) return;
  if (!actor.access.writable) return;
  throw new AppError("plan_upgrade_required");
}

export async function listSharesForContractor(actor: Actor) {
  bindTenant(actor);
  assertKind(actor, "CONTRACTOR");
  return prisma.complianceShare.findMany({
    where: { contractorOrgId: actor.organizationId },
    include: { agency: { select: { name: true, agencyType: true } }, solicitation: { select: { number: true, title: true } }, grants: { where: { revokedAt: null, projectId: null, documentId: null }, select: { scope: true } } },
    orderBy: [{ status: "asc" }, { requestedAt: "desc" }],
  });
}

export async function respondToShare(actor: Actor, shareId: string, accept: boolean) {
  bindTenant(actor);
  assertCan(actor, "manage_sharing");
  assertComplianceSharing(actor);
  const share = await prisma.complianceShare.findFirst({ where: { id: shareId, contractorOrgId: actor.organizationId } });
  if (!share) throw new AppError("not_found");
  if (share.status !== "PENDING") throw new AppError("invalid_state");
  const updated = await prisma.complianceShare.update({
    where: { id: share.id },
    data: { status: accept ? "ACTIVE" : "DECLINED", respondedAt: new Date(), respondedById: actor.userId },
  });
  if (accept) {
    await prisma.shareGrant.create({
      data: { complianceShareId: share.id, scope: "SUMMARY", grantedById: actor.userId },
    });
  }
  await audit(prisma, actor, accept ? "accept_share" : "decline_share", "ComplianceShare", share.id, { agencyOrgId: share.agencyOrgId });
  return updated;
}

export async function revokeShare(actor: Actor, shareId: string) {
  bindTenant(actor);
  assertCan(actor, "manage_sharing");
  const share = await prisma.complianceShare.findFirst({ where: { id: shareId, contractorOrgId: actor.organizationId } });
  if (!share) throw new AppError("not_found");
  if (share.status !== "ACTIVE" && share.status !== "PENDING") throw new AppError("invalid_state");
  const updated = await prisma.complianceShare.update({
    where: { id: share.id },
    data: { status: "REVOKED", respondedAt: new Date(), respondedById: actor.userId },
  });
  await prisma.shareGrant.updateMany({
    where: { complianceShareId: share.id, revokedAt: null },
    data: { revokedAt: new Date(), revokedById: actor.userId },
  });
  await audit(prisma, actor, "revoke_share", "ComplianceShare", share.id, { agencyOrgId: share.agencyOrgId });
  return updated;
}

// ---------------------------------------------------------------------------
// Summary: counts and statuses only. No names, narratives, or files.

export type ComplianceSummary = Awaited<ReturnType<typeof computeSummary>>;

export async function computeSummary(contractorOrgId: string, now = new Date()) {
  let granted = false;
  try {
    const rows = await tenantPrisma.$queryRaw<{ grant_ok: boolean }[]>`
      SELECT assert_active_share(${contractorOrgId}) AS share_ok, share_scope_granted(${contractorOrgId}, 'SUMMARY', NULL, NULL) AS grant_ok
    `;
    granted = Boolean(rows[0]?.grant_ok);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.includes("not_found")) throw new AppError("not_found");
    throw error;
  }
  if (!granted) throw new AppError("not_found");
  const since30 = new Date(now.getTime() - 30 * DAY);
  const since90 = new Date(now.getTime() - 90 * DAY);
  const since365 = new Date(now.getTime() - 365 * DAY);
  const where = { organizationId: contractorOrgId };
  const [org, iipp, verifiedRevision, workers, activeProjects, trainings30, trainingsExpired, tailgates30, inspections90, openFindings, overdueActions, incidents, openIncidents] =
    await Promise.all([
      prisma.organization.findUniqueOrThrow({
        where: { id: contractorOrgId },
        select: {
          name: true,
          cslbLicenseNumber: true,
          cslbClassification: true,
          cslbVerificationStatus: true,
          dirRegistrationNumber: true,
          dirVerificationStatus: true,
          emrRate: true,
          emrYear: true,
        },
      }),
      prisma.iippProgram.findUnique({ where: { organizationId: contractorOrgId }, select: { status: true, annualReviewOn: true } }),
      prisma.iippRevision.findFirst({ where: { ...where, state: "VERIFIED" }, orderBy: { verifiedAt: "desc" }, select: { verifiedAt: true, revisionLabel: true } }),
      prisma.employee.count({ where: { ...where, status: "ACTIVE" } }),
      prisma.project.count({ where: { ...where, status: { in: ["ACTIVE", "ON_HOLD"] } } }),
      prisma.trainingRecord.count({ where: { ...where, status: "RECORDED", completedOn: { gte: since30 } } }),
      prisma.trainingRecord.count({ where: { ...where, status: "RECORDED", expiresOn: { lt: now } } }),
      prisma.safetyMeeting.count({ where: { ...where, meetingKind: "TAILGATE", scheduledAt: { gte: since30 }, status: "COMPLETE" } }),
      prisma.inspection.count({ where: { ...where, inspectedAt: { gte: since90 }, status: { not: "ARCHIVED" } } }),
      prisma.finding.groupBy({ by: ["severity"], where: { ...where, status: "OPEN" }, _count: { _all: true } }),
      prisma.correctiveAction.count({ where: { ...where, status: "OPEN", dueDate: { lt: now } } }),
      prisma.incidentReport.groupBy({ by: ["type"], where: { ...where, occurredAt: { gte: since365 }, status: { not: "ARCHIVED" } }, _count: { _all: true } }),
      prisma.incidentReport.count({ where: { ...where, status: { in: ["OPEN", "UNDER_REVIEW"] } } }),
    ]);
  const findings = Object.fromEntries(openFindings.map((row) => [row.severity, row._count._all])) as Partial<Record<"LOW" | "MEDIUM" | "HIGH" | "IMMINENT_DANGER", number>>;
  const incidentsByType = Object.fromEntries(incidents.map((row) => [row.type, row._count._all])) as Record<string, number>;
  const incidentTotal = Object.values(incidentsByType).reduce((sum, value) => sum + value, 0);
  // Attention items are listed individually and never folded into a single score.
  const attention: string[] = [];
  if ((findings.IMMINENT_DANGER ?? 0) > 0) attention.push("imminent_findings");
  if ((findings.HIGH ?? 0) > 0) attention.push("high_findings");
  if (overdueActions > 0) attention.push("overdue_actions");
  if (!iipp || iipp.status === "TEMPLATE") attention.push("iipp_template");
  if (!org.dirRegistrationNumber) attention.push("no_dir");
  if (!org.cslbLicenseNumber) attention.push("no_license");
  if (trainingsExpired > 0) attention.push("expired_training");
  if (activeProjects > 0 && tailgates30 === 0) attention.push("no_tailgates");
  if (openIncidents > 0) attention.push("open_incidents");
  return {
    org,
    iippStatus: iipp?.status ?? "TEMPLATE",
    iippVerifiedAt: verifiedRevision?.verifiedAt ?? null,
    iippRevision: verifiedRevision?.revisionLabel ?? null,
    workers,
    activeProjects,
    trainings30,
    trainingsExpired,
    tailgates30,
    inspections90,
    findings,
    overdueActions,
    incidentsByType,
    incidentTotal,
    openIncidents,
    attention,
    computedAt: now,
  };
}

export async function setShareScopes(actor: Actor, shareId: string, scopes: string[]) {
  bindTenant(actor);
  assertCan(actor, "manage_sharing");
  assertComplianceSharing(actor);
  const share = await prisma.complianceShare.findFirst({
    where: { id: shareId, contractorOrgId: actor.organizationId, status: "ACTIVE" },
  });
  if (!share) throw new AppError("not_found");
  const wanted = new Set(scopes.filter(isShareScope));
  if (wanted.has("INCIDENT_NARRATIVE") && !wanted.has("INCIDENTS")) throw new AppError("invalid_state");
  const current = await prisma.shareGrant.findMany({
    where: { complianceShareId: share.id, revokedAt: null, projectId: null, documentId: null },
  });
  const have = new Set(current.map((grant) => grant.scope));
  for (const scope of SHARE_SCOPES) {
    if (wanted.has(scope) && !have.has(scope)) {
      await prisma.shareGrant.create({ data: { complianceShareId: share.id, scope, grantedById: actor.userId } });
      await audit(prisma, actor, "grant_scope", "ShareGrant", share.id, { scope, agencyOrgId: share.agencyOrgId });
    }
    if (!wanted.has(scope) && have.has(scope)) {
      await prisma.shareGrant.updateMany({
        where: { complianceShareId: share.id, scope, revokedAt: null, projectId: null, documentId: null },
        data: { revokedAt: new Date(), revokedById: actor.userId },
      });
      await audit(prisma, actor, "revoke_scope", "ShareGrant", share.id, { scope, agencyOrgId: share.agencyOrgId });
    }
  }
}

export async function listSharedIncidents(actor: Actor, contractorOrgId: string) {
  bindTenant(actor);
  assertKind(actor, "AGENCY");
  const allowed = await tenantPrisma.$queryRaw<{ ok: boolean }[]>`SELECT share_scope_granted(${contractorOrgId}, 'INCIDENTS', NULL, NULL) AS ok`;
  if (!allowed[0]?.ok) throw new AppError("not_found");
  bindTenant(actor);
  return tenantPrisma.$queryRaw<{ id: string; type: string; status: string; occurred_at: Date; project_id: string | null }[]>`
    SELECT id, type, status, occurred_at, project_id FROM shared_incidents(${contractorOrgId})
  `;
}

export async function readSharedIncidentNarrative(actor: Actor, incidentId: string) {
  bindTenant(actor);
  assertKind(actor, "AGENCY");
  const rows = await tenantPrisma.$queryRaw<{ description: string }[]>`SELECT description FROM shared_incident_narrative(${incidentId})`;
  if (!rows[0]) throw new AppError("not_found");
  return rows[0].description;
}
