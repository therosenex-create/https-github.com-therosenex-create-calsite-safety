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

const draftSchema = z
  .object({
    kind: z.enum(DRAFT_KINDS),
    title: z.string().trim().min(2, "too_small").max(160, "too_big"),
    notes: z.string().trim().min(2, "too_small").max(4000, "too_big"),
    projectId: z.string().trim().optional().or(z.literal("")).transform((value) => value || null),
    location: z.string().trim().max(160).optional().or(z.literal("")).transform((value) => value || null),
    findingId: z.string().trim().optional().or(z.literal("")).transform((value) => value || null),
  })
  .strict();

const NEEDS_PROJECT = new Set<DraftKind>(["TOOLBOX_TALK", "CHECKLIST", "INSPECTION_SUMMARY"]);

function pacificStamp(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Los_Angeles",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const read = (type: string) => parts.find((part) => part.type === type)?.value ?? "00";
  const hour = read("hour") === "24" ? "00" : read("hour");
  return { date: `${read("year")}-${read("month")}-${read("day")}`, at: `${read("year")}-${read("month")}-${read("day")}T${hour}:${read("minute")}` };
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
  if (NEEDS_PROJECT.has(data.kind) && !data.projectId) throw new AppError("invalid");
  if (data.kind === "CORRECTIVE_ACTION" && !data.findingId) throw new AppError("invalid");
  if (data.projectId) {
    const project = await db(actor).project.findFirst({ where: { id: data.projectId, organizationId: actor.organizationId } });
    if (!project) throw new AppError("not_found");
  }
  if (data.findingId) {
    const finding = await db(actor).finding.findFirst({ where: { id: data.findingId, organizationId: actor.organizationId } });
    if (!finding) throw new AppError("not_found");
  }
  const recommendation = recommendDraft({ title: data.title, notes: data.notes });
  const source = {
    title: data.title,
    notes: data.notes,
    projectId: data.projectId,
    location: data.location,
    findingId: data.findingId,
  };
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

async function copyDraft(actor: Actor, draft: { kind: DraftKind; title: string; body: string; projectId: string | null; source: unknown }) {
  const source = (draft.source ?? {}) as { notes?: string; location?: string | null; findingId?: string | null; projectId?: string | null };
  const notes = typeof source.notes === "string" ? source.notes : draft.title;
  const projectId = draft.projectId;
  const stamped = `${AI_RECOMMENDATION}\n\n${notes}`;
  const when = pacificStamp();
  if (draft.kind === "INCIDENT") {
    const incident = await createIncident(actor, {
      projectId: projectId ?? "",
      type: "NEAR_MISS",
      severity: "LOW",
      occurredAt: when.at,
      location: source.location ?? "",
      description: stamped,
      immediateActions: "",
      peopleInvolved: "",
      investigationNotes: "",
      status: "OPEN",
    });
    return incident.id;
  }
  if (draft.kind === "TOOLBOX_TALK") {
    const meeting = await createMeeting(actor, {
      projectId: projectId ?? "",
      title: draft.title,
      topic: draft.title,
      language: "en",
      scheduledAt: when.at,
      leaderName: actor.name,
      policyBasis: "COMPANY_POLICY",
      requirementCode: "",
      discussionPoints: stamped,
      workerQuestions: "",
      followUp: "",
      notes: "",
      status: "SCHEDULED",
    });
    return meeting.id;
  }
  if (draft.kind === "CHECKLIST" || draft.kind === "INSPECTION_SUMMARY") {
    const inspection = await createInspection(actor, {
      projectId: projectId ?? "",
      category: draft.kind === "CHECKLIST" ? "housekeeping" : "other",
      inspectedAt: when.at,
      inspectorName: actor.name,
      location: source.location ?? "",
      summary: stamped,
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
    if (!source.findingId) throw new AppError("invalid");
    const action = await addCorrectiveAction(actor, source.findingId, {
      description: stamped,
      responsibleName: actor.name,
      dueDate: when.date,
      evidenceNote: AI_RECOMMENDATION,
      status: "OPEN",
    });
    return action.id;
  }
  const document = await createDocument(actor, {
    projectId: projectId ?? "",
    title: draft.title,
    category: "iipp",
    description: stamped,
  });
  return document.id;
}

export async function acceptDraft(actor: Actor, id: string) {
  const existing = await db(actor).aiDraft.findFirst({ where: { id, organizationId: actor.organizationId } });
  if (!existing) throw new AppError("not_found");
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
  assertDraftPermission(actor, existing.kind);
  const rejected = await db(actor).aiDraft.updateMany({
    where: { id, organizationId: actor.organizationId, status: "PENDING_REVIEW" },
    data: { status: "REJECTED", reviewedAt: new Date(), reviewedById: actor.userId },
  });
  if (rejected.count !== 1) throw new AppError("invalid");
  await audit(tenantPrisma, actor, "reject_ai_draft", "AiDraft", id, { kind: existing.kind });
}
