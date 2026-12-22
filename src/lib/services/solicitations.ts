import { Prisma, type Solicitation, type SolicitationStatus } from "@prisma/client";
import type { Actor } from "../actor";
import { assertCan, assertFeature, assertKind } from "../authz";
import { prisma as unscoped, tenantPrisma as prisma, bindTenant } from "../db";
import { AppError } from "../errors";
import { assertLegacyFeaturesEnabled } from "../feature-flags";
import { parseInput, solicitationAddendumSchema, solicitationResponseSchema, solicitationSchema } from "../validation";
import { assertMonitoringCapacity, assertSolicitationCapacity } from "./billing";
import { audit } from "./common";

// Public solicitations posted by agencies. Bid totals stay sealed from the
// agency until the due time passes, the same rule as a public bid opening.

export type EffectiveStatus = SolicitationStatus | "BIDS_DUE_PASSED";

export function effectiveStatus(row: Pick<Solicitation, "status" | "dueAt">, now = new Date()): EffectiveStatus {
  if (row.status === "OPEN" && row.dueAt.getTime() <= now.getTime()) return "BIDS_DUE_PASSED";
  return row.status;
}

export function isAcceptingBids(row: Pick<Solicitation, "status" | "dueAt">, now = new Date()) {
  return row.status === "OPEN" && row.dueAt.getTime() > now.getTime();
}

export function bidsUnsealed(row: Pick<Solicitation, "status" | "dueAt">, now = new Date()) {
  return row.status !== "DRAFT" && row.dueAt.getTime() <= now.getTime();
}

type Tx = Prisma.TransactionClient;

/**
 * Locks the solicitation row for the rest of the transaction and returns its
 * current status and due time, so status checks and writes cannot interleave
 * with a concurrent close, cancel, award, or bid.
 */
async function lockSolicitation(tx: Tx, id: string) {
  const rows = await tx.$queryRaw<{ status: SolicitationStatus; due_at: Date }[]>`SELECT status, due_at FROM lock_solicitation(${id})`;
  if (!rows[0]) throw new AppError("not_found");
  return { status: rows[0].status, dueAt: rows[0].due_at };
}

async function requireOwnSolicitation(actor: Actor, id: string) {
  assertKind(actor, "AGENCY");
  const row = await prisma.solicitation.findFirst({ where: { id, organizationId: actor.organizationId } });
  if (!row) throw new AppError("not_found");
  return row;
}

async function requireVisibleSolicitation(id: string) {
  const row = await prisma.solicitation.findFirst({
    where: { id, status: { not: "DRAFT" } },
    include: { organization: { select: { id: true, name: true, agencyType: true, kind: true } } },
  });
  if (!row || row.organization.kind !== "AGENCY") throw new AppError("not_found");
  return row;
}

// ---------------------------------------------------------------------------
// Agency side

export async function listAgencySolicitations(actor: Actor) {
  bindTenant(actor);
  assertKind(actor, "AGENCY");
  const rows = await prisma.solicitation.findMany({
    where: { organizationId: actor.organizationId },
    orderBy: [{ dueAt: "desc" }],
    include: {
      _count: { select: { addenda: true } },
      responses: { select: { status: true } },
    },
    take: 300,
  });
  return rows.map((row) => ({
    ...row,
    effective: effectiveStatus(row),
    planHolders: row.responses.length,
    submitted: row.responses.filter((r) => r.status === "SUBMITTED" || r.status === "AWARDED" || r.status === "NOT_AWARDED").length,
  }));
}

export async function createSolicitation(actor: Actor, input: unknown) {
  assertLegacyFeaturesEnabled();
  bindTenant(actor);
  assertCan(actor, "manage_solicitations");
  assertFeature(actor, "solicitations");
  const data = parseInput(solicitationSchema, input);
  const duplicate = await prisma.solicitation.findFirst({ where: { organizationId: actor.organizationId, number: data.solicitationNumber } });
  if (duplicate) throw new AppError("duplicate", "solicitationNumber");
  const { engineerEstimate, solicitationNumber, ...rest } = data;
  const row = await prisma.solicitation.create({
    data: { ...rest, number: solicitationNumber, engineerEstimateCents: engineerEstimate, organizationId: actor.organizationId, createdById: actor.userId },
  });
  await audit(prisma, actor, "create_solicitation", "Solicitation", row.id, { number: row.number });
  return row;
}

export async function publishSolicitation(actor: Actor, id: string, now = new Date()) {
  assertLegacyFeaturesEnabled();
  bindTenant(actor);
  assertCan(actor, "manage_solicitations");
  assertFeature(actor, "solicitations");
  const row = await requireOwnSolicitation(actor, id);
  if (row.status !== "DRAFT") throw new AppError("invalid_state");
  if (row.dueAt.getTime() <= now.getTime() + 60 * 60 * 1000) throw new AppError("due_too_soon", "dueAt");
  await assertSolicitationCapacity(actor);
  const updated = await prisma.solicitation.update({ where: { id: row.id }, data: { status: "OPEN", publishedAt: now } });
  await audit(prisma, actor, "publish_solicitation", "Solicitation", row.id, {});
  return updated;
}

export async function addSolicitationAddendum(actor: Actor, input: unknown) {
  assertLegacyFeaturesEnabled();
  bindTenant(actor);
  assertCan(actor, "manage_solicitations");
  const data = parseInput(solicitationAddendumSchema, input);
  const row = await requireOwnSolicitation(actor, data.solicitationId);
  if (!isAcceptingBids(row)) throw new AppError("invalid_state");
  return prisma.$transaction(async (tx) => {
    if (!isAcceptingBids(await lockSolicitation(tx, row.id))) throw new AppError("invalid_state");
    const last = await tx.solicitationAddendum.findFirst({ where: { solicitationId: row.id }, orderBy: { number: "desc" } });
    const addendum = await tx.solicitationAddendum.create({
      data: {
        organizationId: actor.organizationId,
        solicitationId: row.id,
        number: (last?.number ?? 0) + 1,
        issuedOn: data.issuedOn,
        summary: data.summary,
      },
    });
    await audit(tx, actor, "issue_solicitation_addendum", "Solicitation", row.id, { number: addendum.number });
    return addendum;
  });
}

export async function closeSolicitation(actor: Actor, id: string) {
  assertLegacyFeaturesEnabled();
  bindTenant(actor);
  assertCan(actor, "manage_solicitations");
  const row = await requireOwnSolicitation(actor, id);
  if (row.status !== "OPEN") throw new AppError("invalid_state");
  const changed = await prisma.solicitation.updateMany({ where: { id: row.id, status: "OPEN" }, data: { status: "CLOSED" } });
  if (changed.count !== 1) throw new AppError("invalid_state");
  const updated = await prisma.solicitation.findUniqueOrThrow({ where: { id: row.id } });
  await audit(prisma, actor, "close_solicitation", "Solicitation", row.id, {});
  return updated;
}

export async function cancelSolicitation(actor: Actor, id: string) {
  assertLegacyFeaturesEnabled();
  bindTenant(actor);
  assertCan(actor, "manage_solicitations");
  const row = await requireOwnSolicitation(actor, id);
  if (row.status === "AWARDED" || row.status === "CANCELLED") throw new AppError("invalid_state");
  const changed = await prisma.solicitation.updateMany({ where: { id: row.id, status: { in: ["DRAFT", "OPEN", "CLOSED"] } }, data: { status: "CANCELLED" } });
  if (changed.count !== 1) throw new AppError("invalid_state");
  const updated = await prisma.solicitation.findUniqueOrThrow({ where: { id: row.id } });
  await audit(prisma, actor, "cancel_solicitation", "Solicitation", row.id, {});
  return updated;
}

/**
 * Awards to one submitted response after bids are due. Other submitted bids are
 * marked not awarded, and the awardee is asked (not forced) to share a safety
 * compliance summary with the agency.
 */
export async function awardSolicitation(actor: Actor, id: string, responseId: string, now = new Date()) {
  assertLegacyFeaturesEnabled();
  bindTenant(actor);
  assertCan(actor, "manage_solicitations");
  const row = await requireOwnSolicitation(actor, id);
  // Award only after the due time, when bid amounts are unsealed for the agency.
  if (!(row.status === "CLOSED" || row.status === "OPEN") || !bidsUnsealed(row, now)) throw new AppError("invalid_state");
  const response = await prisma.solicitationResponse.findFirst({ where: { id: responseId, solicitationId: row.id, status: "SUBMITTED" } });
  if (!response) throw new AppError("not_found");
  // Ask for a compliance share only when the plan includes monitoring and has room.
  const canMonitor =
    actor.access.features.has("monitoring") &&
    (await assertMonitoringCapacity(actor).then(
      () => true,
      () => false,
    ));
  return prisma.$transaction(async (tx) => {
    const locked = await lockSolicitation(tx, row.id);
    if (!(locked.status === "CLOSED" || locked.status === "OPEN") || !bidsUnsealed(locked, now)) throw new AppError("invalid_state");
    const won = await tx.solicitationResponse.updateMany({ where: { id: response.id, status: "SUBMITTED" }, data: { status: "AWARDED" } });
    if (won.count !== 1) throw new AppError("invalid_state");
    await tx.solicitationResponse.updateMany({
      where: { solicitationId: row.id, status: "SUBMITTED", id: { not: response.id } },
      data: { status: "NOT_AWARDED" },
    });
    const updated = await tx.solicitation.update({ where: { id: row.id }, data: { status: "AWARDED", awardedAt: now } });
    if (canMonitor) {
      const existing = await tx.complianceShare.findUnique({
        where: { agencyOrgId_contractorOrgId: { agencyOrgId: actor.organizationId, contractorOrgId: response.contractorOrgId } },
      });
      if (!existing) {
        await tx.complianceShare.create({
          data: {
            agencyOrgId: actor.organizationId,
            contractorOrgId: response.contractorOrgId,
            solicitationId: row.id,
            requestedById: actor.userId,
            note: `Requested on award of ${row.number}`,
          },
        });
      } else if (existing.status !== "ACTIVE" && existing.status !== "PENDING") {
        await tx.complianceShare.update({
          where: { id: existing.id },
          data: { status: "PENDING", solicitationId: row.id, requestedById: actor.userId, requestedAt: now, respondedAt: null, respondedById: null },
        });
      }
    }
    await audit(tx, actor, "award_solicitation", "Solicitation", row.id, { responseId: response.id, contractorOrgId: response.contractorOrgId });
    return updated;
  });
}

export async function getAgencySolicitation(actor: Actor, id: string, now = new Date()) {
  bindTenant(actor);
  const row = await requireOwnSolicitation(actor, id);
  const [addenda, responses] = await Promise.all([
    prisma.solicitationAddendum.findMany({ where: { solicitationId: row.id }, orderBy: { number: "asc" } }),
    prisma.solicitationResponse.findMany({
      where: { solicitationId: row.id },
      orderBy: { createdAt: "asc" },
      include: {
        contractor: {
          select: {
            id: true,
            name: true,
            cslbLicenseNumber: true,
            cslbClassification: true,
            cslbVerificationStatus: true,
            dirRegistrationNumber: true,
            dirVerificationStatus: true,
            emrRate: true,
            emrYear: true,
            iipp: { select: { status: true } },
          },
        },
      },
    }),
  ]);
  const unsealed = bidsUnsealed(row, now);
  const shares = await prisma.complianceShare.findMany({
    where: { agencyOrgId: actor.organizationId, contractorOrgId: { in: responses.map((r) => r.contractorOrgId) } },
    select: { contractorOrgId: true, status: true },
  });
  const shareBy = new Map(shares.map((share) => [share.contractorOrgId, share.status]));
  const ranked = responses.map((response) => {
    const flags: string[] = [];
    if (row.dirRequired && !response.contractor.dirRegistrationNumber) flags.push("no_dir");
    if (!response.contractor.cslbLicenseNumber) flags.push("no_license");
    if (row.requireIipp && response.contractor.iipp?.status !== "IN_PROGRESS") flags.push("iipp_template");
    if (row.maxEmr && (response.contractor.emrRate === null || response.contractor.emrRate > row.maxEmr)) flags.push("emr");
    if (response.status === "SUBMITTED" && response.addendaAcknowledged < addenda.length) flags.push("addenda");
    return {
      ...response,
      // Sealed: the agency cannot see amounts before the due time.
      bidTotalCents: unsealed ? response.bidTotalCents : null,
      flags,
      share: shareBy.get(response.contractorOrgId) ?? null,
    };
  });
  if (unsealed) {
    ranked.sort((a, b) => {
      const av = a.status === "WITHDRAWN" || a.bidTotalCents === null ? Number.MAX_SAFE_INTEGER : a.bidTotalCents;
      const bv = b.status === "WITHDRAWN" || b.bidTotalCents === null ? Number.MAX_SAFE_INTEGER : b.bidTotalCents;
      return av - bv;
    });
  }
  return { solicitation: { ...row, effective: effectiveStatus(row, now) }, addenda, responses: ranked, unsealed };
}

// ---------------------------------------------------------------------------
// Contractor side and public listing

export type OpportunityFilters = { q?: string; county?: string; category?: string };

function opportunityWhere(filters: OpportunityFilters, now: Date): Prisma.SolicitationWhereInput {
  const q = filters.q?.trim().slice(0, 100);
  return {
    status: "OPEN",
    dueAt: { gt: now },
    organization: { kind: "AGENCY" },
    ...(filters.county ? { county: { equals: filters.county.trim().slice(0, 80), mode: "insensitive" } } : {}),
    ...(filters.category ? { category: filters.category.slice(0, 80) } : {}),
    ...(q
      ? {
          OR: [
            { title: { contains: q, mode: "insensitive" } },
            { number: { contains: q, mode: "insensitive" } },
            { description: { contains: q, mode: "insensitive" } },
            { city: { contains: q, mode: "insensitive" } },
            { organization: { name: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };
}

const publicSelect = {
  id: true,
  number: true,
  title: true,
  category: true,
  city: true,
  county: true,
  dueAt: true,
  publishedAt: true,
  prebidAt: true,
  prebidMandatory: true,
  engineerEstimateCents: true,
  licenseClassRequired: true,
  dirRequired: true,
  organization: { select: { name: true } },
  _count: { select: { addenda: true, responses: true } },
} satisfies Prisma.SolicitationSelect;

/** Open solicitations, safe for an unauthenticated public page. */
export async function listPublicSolicitations(filters: OpportunityFilters = {}, now = new Date()) {
  return unscoped.solicitation.findMany({ where: opportunityWhere(filters, now), select: publicSelect, orderBy: { dueAt: "asc" }, take: 100 });
}

export async function listOpportunities(actor: Actor, filters: OpportunityFilters = {}, now = new Date()) {
  bindTenant(actor);
  assertKind(actor, "CONTRACTOR");
  const rows = await prisma.solicitation.findMany({ where: opportunityWhere(filters, now), select: publicSelect, orderBy: { dueAt: "asc" }, take: 100 });
  bindTenant(actor);
  const counts = rows.length
    ? await prisma.$queryRaw<{ id: string; holders: number }[]>`SELECT id, plan_holder_count(id) AS holders FROM solicitations WHERE id IN (${Prisma.join(rows.map((row) => row.id))})`
    : [];
  const holdersById = new Map(counts.map((row) => [row.id, Number(row.holders)]));
  const mine = await prisma.solicitationResponse.findMany({
    where: { contractorOrgId: actor.organizationId, solicitationId: { in: rows.map((row) => row.id) } },
    select: { solicitationId: true, status: true },
  });
  const status = new Map(mine.map((row) => [row.solicitationId, row.status]));
  return rows.map((row) => ({
    ...row,
    myStatus: status.get(row.id) ?? null,
    _count: { ...row._count, responses: holdersById.get(row.id) ?? row._count.responses },
  }));
}

export async function listMyResponses(actor: Actor) {
  bindTenant(actor);
  assertKind(actor, "CONTRACTOR");
  return prisma.solicitationResponse.findMany({
    where: { contractorOrgId: actor.organizationId },
    orderBy: { updatedAt: "desc" },
    include: { solicitation: { select: { id: true, number: true, title: true, dueAt: true, status: true, organization: { select: { name: true } } } } },
    take: 100,
  });
}

export async function getOpportunity(actor: Actor, id: string) {
  bindTenant(actor);
  assertKind(actor, "CONTRACTOR");
  const row = await requireVisibleSolicitation(id);
  const [addenda, mine, planHolderRows, imported] = await Promise.all([
    prisma.solicitationAddendum.findMany({ where: { solicitationId: row.id }, orderBy: { number: "asc" } }),
    prisma.solicitationResponse.findUnique({ where: { solicitationId_contractorOrgId: { solicitationId: row.id, contractorOrgId: actor.organizationId } } }),
    prisma.$queryRaw<{ name: string }[]>`SELECT name FROM plan_holder_names(${row.id})`,
    prisma.bidOpportunity.findFirst({ where: { organizationId: actor.organizationId, solicitationId: row.id }, select: { id: true } }),
  ]);
  return {
    solicitation: { ...row, effective: effectiveStatus(row) },
    addenda,
    mine,
    planHolders: planHolderRows.map((holder) => holder.name),
    importedBidId: imported?.id ?? null,
  };
}

export async function joinPlanHolders(actor: Actor, solicitationId: string) {
  assertLegacyFeaturesEnabled();
  bindTenant(actor);
  assertCan(actor, "respond_solicitations");
  assertFeature(actor, "opportunities");
  const row = await requireVisibleSolicitation(solicitationId);
  if (!isAcceptingBids(row)) throw new AppError("bids_closed");
  const response = await prisma.solicitationResponse.upsert({
    where: { solicitationId_contractorOrgId: { solicitationId: row.id, contractorOrgId: actor.organizationId } },
    update: {},
    create: { solicitationId: row.id, contractorOrgId: actor.organizationId, createdById: actor.userId },
  });
  await audit(prisma, actor, "join_plan_holders", "Solicitation", row.id, {});
  return response;
}

export async function submitBidResponse(actor: Actor, input: unknown, now = new Date()) {
  assertLegacyFeaturesEnabled();
  bindTenant(actor);
  assertCan(actor, "respond_solicitations");
  assertFeature(actor, "opportunities");
  const data = parseInput(solicitationResponseSchema, input);
  const row = await requireVisibleSolicitation(data.solicitationId);
  if (!isAcceptingBids(row, now)) throw new AppError("bids_closed");
  const response = await prisma.$transaction(async (tx) => {
    // Hold the solicitation row so a close or addendum cannot slip in between check and write.
    if (!isAcceptingBids(await lockSolicitation(tx, row.id), now)) throw new AppError("bids_closed");
    const addenda = await tx.solicitationAddendum.count({ where: { solicitationId: row.id } });
    if (data.addendaAcknowledged !== addenda) throw new AppError("addenda_unacknowledged", "addendaAcknowledged");
    return tx.solicitationResponse.upsert({
      where: { solicitationId_contractorOrgId: { solicitationId: row.id, contractorOrgId: actor.organizationId } },
      update: { status: "SUBMITTED", bidTotalCents: data.bidTotal, addendaAcknowledged: addenda, note: data.note, submittedAt: now },
      create: {
        solicitationId: row.id,
        contractorOrgId: actor.organizationId,
        createdById: actor.userId,
        status: "SUBMITTED",
        bidTotalCents: data.bidTotal,
        addendaAcknowledged: addenda,
        note: data.note,
        submittedAt: now,
      },
    });
  });
  await audit(prisma, actor, "submit_bid_response", "Solicitation", row.id, { bidTotalCents: data.bidTotal, addenda: response.addendaAcknowledged });
  return response;
}

export async function withdrawBidResponse(actor: Actor, solicitationId: string, now = new Date()) {
  assertLegacyFeaturesEnabled();
  bindTenant(actor);
  assertCan(actor, "respond_solicitations");
  const row = await requireVisibleSolicitation(solicitationId);
  if (!isAcceptingBids(row, now)) throw new AppError("bids_closed");
  await prisma.$transaction(async (tx) => {
    if (!isAcceptingBids(await lockSolicitation(tx, row.id), now)) throw new AppError("bids_closed");
    const changed = await tx.solicitationResponse.updateMany({
      where: { solicitationId: row.id, contractorOrgId: actor.organizationId, status: "SUBMITTED" },
      data: { status: "WITHDRAWN" },
    });
    if (changed.count !== 1) throw new AppError("invalid_state");
  });
  await audit(prisma, actor, "withdraw_bid_response", "Solicitation", row.id, {});
}

/** Copies a solicitation into the contractor's own bid desk for estimating. */
export async function importToBidDesk(actor: Actor, solicitationId: string) {
  assertLegacyFeaturesEnabled();
  bindTenant(actor);
  assertCan(actor, "write_operations");
  assertFeature(actor, "bid_desk");
  const row = await requireVisibleSolicitation(solicitationId);
  const existing = await prisma.bidOpportunity.findFirst({ where: { organizationId: actor.organizationId, solicitationId: row.id } });
  if (existing) return existing;
  const addenda = await prisma.solicitationAddendum.findMany({ where: { solicitationId: row.id }, orderBy: { number: "asc" } });
  return prisma.$transaction(async (tx) => {
    const bid = await tx.bidOpportunity.create({
      data: {
        organizationId: actor.organizationId,
        solicitationId: row.id,
        agencyName: row.organization.name,
        ownerType: row.organization.agencyType ?? "PUBLIC_AGENCY",
        bidNumber: row.number,
        title: row.title,
        city: row.city,
        county: row.county,
        dueAt: row.dueAt,
        prebidAt: row.prebidAt,
        prebidMandatory: row.prebidMandatory,
        engineerEstimateCents: row.engineerEstimateCents,
        bidBondPercent: row.bidBondPercent,
        dirRequired: row.dirRequired,
        licenseClassRequired: row.licenseClassRequired,
        scopeText: [row.description, row.safetyRequirements ? `Safety requirements:\n${row.safetyRequirements}` : ""].filter(Boolean).join("\n\n"),
        status: "TRACKING",
        createdById: actor.userId,
      },
    });
    if (addenda.length) {
      await tx.bidAddendum.createMany({
        data: addenda.map((a) => ({ organizationId: actor.organizationId, bidId: bid.id, number: a.number, issuedOn: a.issuedOn, summary: a.summary })),
      });
    }
    await tx.solicitationResponse.upsert({
      where: { solicitationId_contractorOrgId: { solicitationId: row.id, contractorOrgId: actor.organizationId } },
      update: {},
      create: { solicitationId: row.id, contractorOrgId: actor.organizationId, createdById: actor.userId },
    });
    await audit(tx, actor, "import_solicitation", "BidOpportunity", bid.id, { solicitationId: row.id });
    return bid;
  });
}

export async function getAgencyDashboard(actor: Actor, now = new Date()) {
  bindTenant(actor);
  assertKind(actor, "AGENCY");
  const week = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const [open, dueSoon, responses, shares, upcoming] = await Promise.all([
    prisma.solicitation.count({ where: { organizationId: actor.organizationId, status: "OPEN", dueAt: { gt: now } } }),
    prisma.solicitation.count({ where: { organizationId: actor.organizationId, status: "OPEN", dueAt: { gt: now, lte: week } } }),
    prisma.solicitationResponse.count({ where: { solicitation: { organizationId: actor.organizationId }, status: { in: ["SUBMITTED", "AWARDED", "NOT_AWARDED"] } } }),
    prisma.complianceShare.groupBy({ by: ["status"], where: { agencyOrgId: actor.organizationId }, _count: { _all: true } }),
    prisma.solicitation.findMany({
      where: { organizationId: actor.organizationId, status: { in: ["DRAFT", "OPEN", "CLOSED"] } },
      orderBy: { dueAt: "asc" },
      take: 8,
      include: { _count: { select: { responses: true } } },
    }),
  ]);
  const shareCount = (status: string) => shares.find((row) => row.status === status)?._count._all ?? 0;
  return {
    open,
    dueSoon,
    responses,
    monitored: shareCount("ACTIVE"),
    pending: shareCount("PENDING"),
    upcoming: upcoming.map((row) => ({ ...row, effective: effectiveStatus(row, now) })),
  };
}
