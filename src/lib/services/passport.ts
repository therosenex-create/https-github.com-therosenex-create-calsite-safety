import { randomBytes } from "crypto";
import type { Actor } from "../actor";
import { assertCan } from "../authz";
import { bindTenant, tenantPrisma, withPassportToken } from "../db";
import { AppError } from "../errors";
import { sha256 } from "../fingerprint";
import { audit, requireProject } from "./common";

export const PASSPORT_KINDS = ["MEETING", "INSPECTION", "DOCUMENT"] as const;
export type PassportKind = (typeof PASSPORT_KINDS)[number];

export type PassportItemInput = { kind: PassportKind; recordId: string };

export type PassportLine = {
  kind: PassportKind;
  recordId: string;
  label: string;
  at: Date | null;
  status: "OPEN" | "CLOSED" | "ARCHIVED" | null;
  openFindings: number | null;
};

function db(actor: { organizationId: string; userId: string }) {
  bindTenant(actor);
  return tenantPrisma;
}

function isKind(value: string): value is PassportKind {
  return (PASSPORT_KINDS as readonly string[]).includes(value);
}

export function newPassportToken() {
  const token = randomBytes(32).toString("base64url");
  return { token, tokenHash: sha256(token) };
}

async function labelFor(actor: Actor, projectId: string, kind: PassportKind, recordId: string) {
  const organizationId = actor.organizationId;
  if (kind === "MEETING") {
    const row = await db(actor).safetyMeeting.findFirst({
      where: { id: recordId, organizationId, projectId },
      select: { title: true },
    });
    if (!row) throw new AppError("not_found");
    return row.title;
  }
  if (kind === "INSPECTION") {
    const row = await db(actor).inspection.findFirst({
      where: { id: recordId, organizationId, projectId },
      select: { category: true },
    });
    if (!row) throw new AppError("not_found");
    return row.category;
  }
  const row = await db(actor).safetyDocument.findFirst({
    where: { id: recordId, organizationId, projectId, archived: false },
    select: { title: true },
  });
  if (!row) throw new AppError("not_found");
  return row.title;
}

function dedupe(items: PassportItemInput[]) {
  const seen = new Set<string>();
  const chosen: PassportItemInput[] = [];
  for (const item of items) {
    if (!isKind(item.kind) || !item.recordId) continue;
    const key = `${item.kind}:${item.recordId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    chosen.push({ kind: item.kind, recordId: item.recordId });
  }
  return chosen;
}

export async function passportStatus(actor: Actor, projectId: string) {
  await requireProject(actor, projectId);
  return db(actor).projectPassport.findFirst({
    where: { organizationId: actor.organizationId, projectId, revokedAt: null },
    select: { id: true, createdAt: true },
  });
}

export async function issuedPassportMatches(actor: Actor, projectId: string, token: string) {
  if (!token) return false;
  await requireProject(actor, projectId);
  const row = await db(actor).projectPassport.findFirst({
    where: { organizationId: actor.organizationId, projectId, tokenHash: sha256(token), revokedAt: null },
    select: { id: true },
  });
  return Boolean(row);
}

export async function listPassportChoices(actor: Actor, projectId: string) {
  await requireProject(actor, projectId);
  const organizationId = actor.organizationId;
  const [meetings, inspections, documents] = await Promise.all([
    db(actor).safetyMeeting.findMany({
      where: { organizationId, projectId },
      select: { id: true, title: true },
      orderBy: { scheduledAt: "desc" },
      take: 100,
    }),
    db(actor).inspection.findMany({
      where: { organizationId, projectId },
      select: { id: true, category: true },
      orderBy: { inspectedAt: "desc" },
      take: 100,
    }),
    db(actor).safetyDocument.findMany({
      where: { organizationId, projectId, archived: false },
      select: { id: true, title: true },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
  ]);
  return { meetings, inspections, documents };
}

async function labeledItems(actor: Actor, projectId: string, items: PassportItemInput[]) {
  const labeled: { organizationId: string; kind: PassportKind; recordId: string; label: string }[] = [];
  for (const item of dedupe(items)) {
    labeled.push({
      organizationId: actor.organizationId,
      kind: item.kind,
      recordId: item.recordId,
      label: await labelFor(actor, projectId, item.kind, item.recordId),
    });
  }
  return labeled;
}

async function activePassport(actor: Actor, projectId: string) {
  return db(actor).projectPassport.findFirst({
    where: { organizationId: actor.organizationId, projectId, revokedAt: null },
    select: { id: true, items: { select: { kind: true, recordId: true, label: true } } },
  });
}

export async function activePassportItems(actor: Actor, projectId: string) {
  await requireProject(actor, projectId);
  const passport = await activePassport(actor, projectId);
  return passport?.items ?? [];
}

export async function issuePassport(actor: Actor, projectId: string, items: PassportItemInput[]) {
  assertCan(actor, "write_operations");
  const project = await requireProject(actor, projectId);
  if (await activePassport(actor, projectId)) throw new AppError("invalid");
  const labeled = await labeledItems(actor, projectId, items);
  const issued = newPassportToken();
  await db(actor).projectPassport.create({
    data: {
      organizationId: actor.organizationId,
      projectId,
      tokenHash: issued.tokenHash,
      createdByUserId: actor.userId,
      items: { create: labeled },
    },
  });
  await audit(tenantPrisma, actor, "issue_passport", "Project", projectId, { items: labeled.length });
  return { token: issued.token, project };
}

export async function savePassportItems(actor: Actor, projectId: string, items: PassportItemInput[], shown: PassportItemInput[]) {
  assertCan(actor, "write_operations");
  await requireProject(actor, projectId);
  const passport = await activePassport(actor, projectId);
  if (!passport) throw new AppError("not_found");
  const shownKeys = new Set(dedupe(shown).map((item) => `${item.kind}:${item.recordId}`));
  const kept = passport.items.filter((item) => !shownKeys.has(`${item.kind}:${item.recordId}`));
  const labeled = await labeledItems(actor, projectId, items);
  const next = new Map<string, { organizationId: string; kind: PassportKind; recordId: string; label: string }>();
  for (const item of labeled) next.set(`${item.kind}:${item.recordId}`, item);
  for (const item of kept) {
    const key = `${item.kind}:${item.recordId}`;
    if (!next.has(key) && (item.kind === "MEETING" || item.kind === "INSPECTION" || item.kind === "DOCUMENT")) {
      next.set(key, {
        organizationId: actor.organizationId,
        kind: item.kind,
        recordId: item.recordId,
        label: item.label,
      });
    }
  }
  await db(actor).$transaction(async (tx) => {
    await tx.projectPassportItem.deleteMany({
      where: { passportId: passport.id, organizationId: actor.organizationId },
    });
    if (next.size > 0) {
      await tx.projectPassportItem.createMany({
        data: [...next.values()].map((item) => ({ ...item, passportId: passport.id })),
      });
    }
  });
  await audit(tenantPrisma, actor, "save_passport_items", "Project", projectId, { items: next.size });
}

export async function revokePassport(actor: Actor, projectId: string) {
  assertCan(actor, "write_operations");
  await requireProject(actor, projectId);
  await db(actor).projectPassport.updateMany({
    where: { organizationId: actor.organizationId, projectId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  await audit(tenantPrisma, actor, "revoke_passport", "Project", projectId, {});
}

async function lineFor(
  actor: { organizationId: string; userId: string },
  projectId: string,
  kind: string,
  recordId: string,
): Promise<PassportLine | null> {
  if (!isKind(kind)) return null;
  const organizationId = actor.organizationId;
  if (kind === "MEETING") {
    const row = await db(actor).safetyMeeting.findFirst({
      where: { id: recordId, organizationId, projectId },
      select: { title: true, scheduledAt: true },
    });
    if (!row) return null;
    return { kind, recordId, label: row.title, at: row.scheduledAt, status: null, openFindings: null };
  }
  if (kind === "INSPECTION") {
    const row = await db(actor).inspection.findFirst({
      where: { id: recordId, organizationId, projectId },
      select: { category: true, inspectedAt: true, status: true },
    });
    if (!row) return null;
    const openFindings = await db(actor).finding.count({
      where: { inspectionId: recordId, organizationId, status: "OPEN" },
    });
    return { kind, recordId, label: row.category, at: row.inspectedAt, status: row.status, openFindings };
  }
  const row = await db(actor).safetyDocument.findFirst({
    where: { id: recordId, organizationId, projectId, archived: false },
    select: { title: true, createdAt: true },
  });
  if (!row) return null;
  return { kind, recordId, label: row.title, at: row.createdAt, status: null, openFindings: null };
}

export async function openPassport(token: string) {
  const tokenHash = sha256(token || "missing");
  const passport = await withPassportToken(tokenHash, (tx) =>
    tx.projectPassport.findFirst({
      where: { tokenHash, revokedAt: null },
      include: { items: { orderBy: { label: "asc" } } },
    }),
  );
  if (!passport) throw new AppError("not_found");
  const scope = { organizationId: passport.organizationId, userId: passport.createdByUserId };
  const project = await db(scope).project.findFirst({
    where: { id: passport.projectId, organizationId: passport.organizationId },
    select: { name: true, code: true },
  });
  if (!project) throw new AppError("not_found");
  const items: PassportLine[] = [];
  for (const item of passport.items) {
    const line = await lineFor(scope, passport.projectId, item.kind, item.recordId);
    if (line) items.push(line);
  }
  return { project, items };
}
