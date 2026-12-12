import { Prisma } from "@prisma/client";
import type { Actor } from "../actor";
import { can } from "../authz";
import { tenantPrisma as prisma, bindTenant } from "../db";
import { AppError } from "../errors";
import { acknowledgeOwnAttendance, createIncident, saveChecklist } from "./work";

const CLIENT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KINDS = new Set(["checklist", "incident", "attendance"]);

export type SyncResult = {
  id: string;
  ok: boolean;
  resultId: string | null;
  replayed: boolean;
  error?: string;
};

type Incoming = { id: string; kind: string; payload: Record<string, unknown> };

function isUnique(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

function parseBatch(input: unknown): Incoming[] {
  if (!input || typeof input !== "object" || !Array.isArray((input as { items?: unknown }).items)) {
    throw new AppError("invalid");
  }
  const items = (input as { items: unknown[] }).items;
  if (items.length > 20) throw new AppError("invalid");
  return items.map((item) => {
    if (!item || typeof item !== "object") throw new AppError("invalid");
    const row = item as { id?: unknown; kind?: unknown; payload?: unknown };
    if (typeof row.id !== "string" || !CLIENT_ID.test(row.id)) throw new AppError("invalid");
    if (typeof row.kind !== "string" || !KINDS.has(row.kind)) throw new AppError("invalid");
    if (!row.payload || typeof row.payload !== "object" || Array.isArray(row.payload)) throw new AppError("invalid");
    if (JSON.stringify(row.payload).length > 20_000) throw new AppError("invalid");
    return { id: row.id.toLowerCase(), kind: row.kind, payload: row.payload as Record<string, unknown> };
  });
}

async function applyItem(actor: Actor, item: Incoming) {
  if (item.kind === "checklist") {
    if (!can(actor, "capture_field")) throw new AppError("forbidden");
    const inspectionId = String(item.payload.inspectionId ?? "");
    const answers = Array.isArray(item.payload.answers) ? item.payload.answers : [];
    const parsed = answers.map((answer) => {
      const row = answer as { key?: unknown; result?: unknown; note?: unknown };
      return { key: String(row.key ?? ""), result: String(row.result ?? ""), note: String(row.note ?? "") };
    });
    await saveChecklist(actor, inspectionId, parsed);
    return inspectionId;
  }
  if (item.kind === "incident") {
    if (!can(actor, "report_incident")) throw new AppError("forbidden");
    const incident = await createIncident(actor, { ...item.payload, status: "OPEN", investigationNotes: "" });
    return incident.id;
  }
  if (!can(actor, "acknowledge_meeting")) throw new AppError("forbidden");
  const meetingId = String(item.payload.meetingId ?? "");
  const row = await acknowledgeOwnAttendance(actor, meetingId);
  return row.id;
}

async function syncOne(actor: Actor, item: Incoming): Promise<SyncResult> {
  bindTenant(actor);
  try {
    return await prisma.$transaction(async (tx) => {
      const existing = await tx.fieldSyncReceipt.findFirst({ where: { id: item.id } });
      if (existing?.organizationId && existing.organizationId !== actor.organizationId) throw new AppError("not_found");
      if (existing?.resultId) {
        return { id: item.id, ok: true, resultId: existing.resultId, replayed: true };
      }
      if (existing) await tx.fieldSyncReceipt.delete({ where: { id: item.id } });
      await tx.fieldSyncReceipt.create({
        data: {
          id: item.id,
          organizationId: actor.organizationId,
          userId: actor.userId,
          kind: item.kind,
          resultId: null,
        },
      });
      const resultId = await applyItem(actor, item);
      await tx.fieldSyncReceipt.update({ where: { id: item.id }, data: { resultId } });
      return { id: item.id, ok: true, resultId, replayed: false };
    });
  } catch (error) {
    if (!isUnique(error)) throw error;
    bindTenant(actor);
    const existing = await prisma.fieldSyncReceipt.findFirst({
      where: { id: item.id, organizationId: actor.organizationId },
    });
    if (existing?.resultId) return { id: item.id, ok: true, resultId: existing.resultId, replayed: true };
    throw new AppError("not_found");
  }
}

export async function syncFieldBatch(actor: Actor, input: unknown): Promise<SyncResult[]> {
  const items = parseBatch(input);
  const results: SyncResult[] = [];
  for (const item of items) {
    try {
      results.push(await syncOne(actor, item));
    } catch (error) {
      results.push({
        id: item.id,
        ok: false,
        resultId: null,
        replayed: false,
        error: error instanceof AppError ? error.code : "generic",
      });
    }
  }
  return results;
}
