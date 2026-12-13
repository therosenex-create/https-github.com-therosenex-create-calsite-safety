import { z } from "zod";
import type { Actor } from "../actor";
import { AI_RECOMMENDATION, recommendDraft } from "../ai/recommend";
import { assertCan } from "../authz";
import { promptsFor } from "../checklists";
import { bindTenant, tenantPrisma } from "../db";
import { AppError } from "../errors";
import { parseInput } from "../validation";
import { audit } from "./common";
import {
  addCorrectiveAction,
  createDocument,
  createIncident,
  createInspection,
  createMeeting,
  saveChecklist,
} from "./work";

export const DRAFT_KINDS = ["TOOLBOX_TALK", "CHECKLIST", "IIPP_SUGGESTION", "INSPECTION_SUMMARY", "CORRECTIVE_ACTION", "INCIDENT"] as const;
export type DraftKind = (typeof DRAFT_KINDS)[number];

const optional = z.string().trim().max(160).optional().or(z.literal("")).transform((value) => value || null);
const personName = z.string().trim().max(120, "too_big").optional().or(z.literal("")).transform((value) => value || null);
const draftSchema = z
  .object({
    kind: z.enum(DRAFT_KINDS),
    title: z.string().trim().min(2, "too_small").max(160, "too_big"),
    notes: z.string().trim().min(2, "too_small").max(3200, "too_big"),
    projectId: optional,
    location: optional,
    findingId: optional,
    incidentType: optional,
    severity: optional,
    occurredAt: optional,
    scheduledAt: optional,
    leaderName: personName,
    inspectedAt: optional,
    inspectorName: personName,
    responsibleName: personName,
    dueDate: optional,
  })
  .strict();

const WHEN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const NEEDS_PROJECT = new Set<DraftKind>(["TOOLBOX_TALK", "CHECKLIST", "INSPECTION_SUMMARY"]);

type DraftInput = z.infer<typeof draftSchema>;

function requireFields(data: DraftInput) {
  if (NEEDS_PROJECT.has(data.kind) && !data.projectId) throw new AppError("invalid");
  if (data.kind === "INCIDENT") {
    if (!data.incidentType || !["NEAR_MISS", "PROPERTY_DAMAGE", "OTHER"].includes(data.incidentType)) throw new AppError("invalid");
    if (!data.severity || !["LOW", "MEDIUM", "HIGH", "IMMINENT_DANGER"].includes(data.severity)) throw new AppError("invalid");
    if (!data.occurredAt || !WHEN.test(data.occurredAt)) throw new AppError("invalid");
  }
  if (data.kind === "TOOLBOX_TALK") {
    if (!data.scheduledAt || !WHEN.test(data.scheduledAt)) throw new AppError("invalid");
    if (!data.leaderName || data.leaderName.length < 2) throw new AppError("invalid");
  }
  if (data.kind === "CHECKLIST" || data.kind === "INSPECTION_SUMMARY") {
    if (!data.inspectedAt || !WHEN.test(data.inspectedAt)) throw new AppError("invalid");
    if (!data.inspectorName || data.inspectorName.length < 2) throw new AppError("invalid");
  }
  if (data.kind === "CORRECTIVE_ACTION") {
    if (!data.findingId) throw new AppError("invalid");
    if (!data.responsibleName || data.responsibleName.length < 2) throw new AppError("invalid");
    if (!data.dueDate || !DAY.test(data.dueDate)) throw new AppError("invalid");
  }
}

function officialText(title: string, notes: string) {
  const text = `${AI_RECOMMENDATION}\n\n${title}\n\n${notes}`;
  return text.length <= 4000 ? text : text.slice(0, 4000);
}

function db(actor: Actor) {
  bindTenant(actor);
  return tenantPrisma;
}

function assertDraftPermission(actor: Actor, kind: DraftKind) {
  assertCan(actor, kind === "INCIDENT" ? "report_incident" : "write_operations");
}

export async function createDraft(actor: Actor, input: unknown) {
  const data = parseInput(draftSchema, input);
  assertDraftPermission(actor, data.kind);
  requireFields(data);
  if (data.projectId) {
    const project = await db(actor).project.findFirst({ where: { id: data.projectId, organizationId: actor.organizationId } });
    if (!project) throw new AppError("not_found");
  }
  if (data.findingId) {
    const finding = await db(actor).finding.findFirst({ where: { id: data.findingId, organizationId: actor.organizationId } });
    if (!finding) throw new AppError("not_found");
  }
  const recommendation = recommendDraft({ title: data.title, notes: data.notes });
  const source = { ...data };
  const draft = await db(actor).aiDraft.create({
    data: {
      organizationId: actor.organizationId,
      projectId: data.projectId,
      kind: data.kind,
      title: recommendation.title,
      body: recommendation.body,
      disclaimer: recommendation.disclaimer,
      source,
      createdById: actor.userId,
    },
  });
  await audit(tenantPrisma, actor, "create_ai_draft", "AiDraft", draft.id, { kind: draft.kind });
  return draft;
}

export async function listOpenFindings(actor: Actor) {
  assertCan(actor, "write_operations");
  return db(actor).finding.findMany({
    where: { organizationId: actor.organizationId, status: "OPEN" },
    select: { id: true, description: true },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}

export async function listDrafts(actor: Actor) {
  assertCan(actor, actor.role === "WORKER" ? "report_incident" : "write_operations");
  return db(actor).aiDraft.findMany({
    where: {
      organizationId: actor.organizationId,
      status: "PENDING_REVIEW",
      ...(actor.role === "WORKER" ? { createdById: actor.userId, kind: "INCIDENT" } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
}

type DraftSource = {
  notes?: string;
  location?: string | null;
  findingId?: string | null;
  incidentType?: string | null;
  severity?: string | null;
  occurredAt?: string | null;
  scheduledAt?: string | null;
  leaderName?: string | null;
  inspectedAt?: string | null;
  inspectorName?: string | null;
  responsibleName?: string | null;
  dueDate?: string | null;
};

async function copyDraft(actor: Actor, draft: { kind: DraftKind; title: string; projectId: string | null; source: unknown }) {
  const source = (draft.source ?? {}) as DraftSource;
  const notes = typeof source.notes === "string" ? source.notes : "";
  const projectId = draft.projectId;
  const text = officialText(draft.title, notes);
  if (draft.kind === "INCIDENT") {
    if (!source.incidentType || !source.severity || !source.occurredAt) throw new AppError("invalid");
    const incident = await createIncident(actor, {
      projectId: projectId ?? "",
      type: source.incidentType,
      severity: source.severity,
      occurredAt: source.occurredAt,
      location: source.location ?? "",
      description: text,
      immediateActions: "",
      peopleInvolved: "",
      investigationNotes: "",
      status: "OPEN",
    });
    return incident.id;
  }
  if (draft.kind === "TOOLBOX_TALK") {
    if (!source.scheduledAt || !source.leaderName) throw new AppError("invalid");
    const meeting = await createMeeting(actor, {
      projectId: projectId ?? "",
      title: draft.title,
      topic: draft.title,
      language: "en",
      scheduledAt: source.scheduledAt,
      leaderName: source.leaderName,
      policyBasis: "COMPANY_POLICY",
      requirementCode: "",
      discussionPoints: text,
      workerQuestions: "",
      followUp: "",
      notes: "",
      status: "SCHEDULED",
    });
    await db(actor).safetyMeeting.update({ where: { id: meeting.id }, data: { meetingKind: "TAILGATE" } });
    return meeting.id;
  }
  if (draft.kind === "CHECKLIST" || draft.kind === "INSPECTION_SUMMARY") {
    if (!source.inspectedAt || !source.inspectorName) throw new AppError("invalid");
    const inspection = await createInspection(actor, {
      projectId: projectId ?? "",
      category: draft.kind === "CHECKLIST" ? "housekeeping" : "other",
      inspectedAt: source.inspectedAt,
      inspectorName: source.inspectorName,
      location: source.location ?? "",
      summary: text,
      status: "OPEN",
    });
    if (draft.kind === "CHECKLIST") {
      await saveChecklist(
        actor,
        inspection.id,
        promptsFor("housekeeping").map((prompt) => ({ key: prompt.key, result: "UNANSWERED", note: "" })),
      );
    }
    return inspection.id;
  }
  if (draft.kind === "CORRECTIVE_ACTION") {
    if (!source.findingId || !source.responsibleName || !source.dueDate) throw new AppError("invalid");
    const action = await addCorrectiveAction(actor, source.findingId, {
      description: text,
      responsibleName: source.responsibleName,
      dueDate: source.dueDate,
      evidenceNote: AI_RECOMMENDATION,
      status: "OPEN",
    });
    return action.id;
  }
  const document = await createDocument(actor, {
    projectId: projectId ?? "",
    title: draft.title,
    category: "iipp",
    description: text,
  });
  return document.id;
}

export async function acceptDraft(actor: Actor, id: string) {
  const existing = await db(actor).aiDraft.findFirst({ where: { id, organizationId: actor.organizationId } });
  if (!existing) throw new AppError("not_found");
  if (actor.role === "WORKER" && existing.createdById !== actor.userId) throw new AppError("not_found");
  assertDraftPermission(actor, existing.kind);
  if (existing.status !== "PENDING_REVIEW") throw new AppError("invalid");
  let recordId = "";
  await db(actor).$transaction(async (tx) => {
    const claimed = await tx.aiDraft.updateMany({
      where: { id, organizationId: actor.organizationId, status: "PENDING_REVIEW" },
      data: { status: "ACCEPTED", reviewedAt: new Date(), reviewedById: actor.userId },
    });
    if (claimed.count !== 1) throw new AppError("not_found");
    recordId = await copyDraft(actor, existing);
    await tx.aiDraft.update({ where: { id }, data: { acceptedRecordId: recordId } });
  });
  await audit(tenantPrisma, actor, "accept_ai_draft", "AiDraft", id, { recordId, kind: existing.kind });
  return { id, recordId };
}

export async function rejectDraft(actor: Actor, id: string) {
  const existing = await db(actor).aiDraft.findFirst({ where: { id, organizationId: actor.organizationId } });
  if (!existing) throw new AppError("not_found");
  if (actor.role === "WORKER" && existing.createdById !== actor.userId) throw new AppError("not_found");
  assertDraftPermission(actor, existing.kind);
  const rejected = await db(actor).aiDraft.updateMany({
    where: { id, organizationId: actor.organizationId, status: "PENDING_REVIEW" },
    data: { status: "REJECTED", reviewedAt: new Date(), reviewedById: actor.userId },
  });
  if (rejected.count !== 1) throw new AppError("invalid");
  await audit(tenantPrisma, actor, "reject_ai_draft", "AiDraft", id, { kind: existing.kind });
}
