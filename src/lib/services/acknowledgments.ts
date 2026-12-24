import { Prisma } from "@prisma/client";
import type { Actor } from "../actor";
import { assertCan } from "../authz";
import { bindTenant, tenantPrisma } from "../db";
import { AppError } from "../errors";
import { sha256 } from "../fingerprint";
import { t, type Locale } from "../i18n";
import { audit } from "./common";

export const ACK_KINDS = ["TRAINING", "IIPP", "CODE_OF_SAFE_PRACTICES"] as const;
export type AckKind = (typeof ACK_KINDS)[number];

export type PendingAcknowledgment = {
  kind: AckKind;
  recordId: string;
  recordVersion: string;
  title: string;
  summary: string;
  acknowledged: boolean;
};

function db(actor: Actor) {
  bindTenant(actor);
  return tenantPrisma;
}

function isUnique(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

export function acknowledgmentListLabel(locale: Locale, kind: AckKind, title: string) {
  const type = t(locale, `ack.kind.${kind}`);
  const englishType = t("en", `ack.kind.${kind}`);
  const normalized = title.trim().toLowerCase();
  if (normalized === type.trim().toLowerCase() || normalized === englishType.trim().toLowerCase()) return type;
  return `${type}: ${title}`;
}

export function acknowledgmentTypeAddsInfo(locale: Locale, kind: AckKind, title: string) {
  const type = t(locale, `ack.kind.${kind}`).trim().toLowerCase();
  const englishType = t("en", `ack.kind.${kind}`).trim().toLowerCase();
  const normalized = title.trim().toLowerCase();
  return normalized !== type && normalized !== englishType;
}

export function acknowledgmentDetailHeading(locale: Locale, kind: AckKind, title: string) {
  return acknowledgmentTypeAddsInfo(locale, kind, title) ? title : t(locale, `ack.kind.${kind}`);
}

function attestationFor(kind: AckKind, language: "en" | "es") {
  if (language === "es") {
    if (kind === "TRAINING") return "Confirmo que recibí esta capacitación y que el registro corresponde a mi persona.";
    if (kind === "IIPP") return "Confirmo que se me informó del programa de prevención de lesiones y enfermedades vigente de esta empresa.";
    return "Confirmo que se me informó del código de prácticas seguras de esta empresa.";
  }
  if (kind === "TRAINING") return "I confirm that I received this training and that the record is mine.";
  if (kind === "IIPP") return "I confirm that I was informed of this company's current injury and illness prevention program.";
  return "I confirm that I was informed of this company's code of safe practices.";
}

async function workerEmployee(actor: Actor) {
  const employee = await db(actor).employee.findFirst({
    where: { organizationId: actor.organizationId, email: actor.email, status: "ACTIVE" },
  });
  if (!employee) throw new AppError("not_found");
  return employee;
}

function trainingVersion(record: { id: string; topic: string; completedOn: Date; updatedAt: Date }) {
  return sha256(`${record.id}|${record.topic}|${record.completedOn.toISOString()}|${record.updatedAt.toISOString()}`);
}

function iippVersion(input: { programId: string; programUpdatedAt: Date; revisionId: string | null; revisionLabel: string | null }) {
  return sha256(`${input.programId}|${input.revisionId ?? "working"}|${input.revisionLabel ?? ""}|${input.programUpdatedAt.toISOString()}`);
}

function codeVersion(document: { id: string; sha256: string | null; updatedAt: Date }) {
  return document.sha256 || sha256(`${document.id}|${document.updatedAt.toISOString()}`);
}

async function currentIipp(actor: Actor) {
  const program = await db(actor).iippProgram.findUnique({
    where: { organizationId: actor.organizationId },
  });
  if (!program) return null;
  const live = await db(actor).iippRevision.findFirst({
    where: { organizationId: actor.organizationId, programId: program.id, state: { in: ["ACTIVE", "VERIFIED"] } },
    orderBy: { createdAt: "desc" },
  });
  return { program, live };
}

async function currentCode(actor: Actor) {
  return db(actor).safetyDocument.findFirst({
    where: { organizationId: actor.organizationId, archived: false, category: "code_of_safe_practices" },
    orderBy: { createdAt: "desc" },
  });
}

async function alreadyAcknowledged(actor: Actor, employeeId: string, kind: AckKind, recordId: string, recordVersion: string) {
  return db(actor).recordAcknowledgment.findFirst({
    where: { organizationId: actor.organizationId, employeeId, kind, recordId, recordVersion },
  });
}

export async function listPendingAcknowledgments(actor: Actor): Promise<PendingAcknowledgment[]> {
  bindTenant(actor);
  if (actor.role !== "WORKER") return [];
  const employee = await db(actor).employee.findFirst({
    where: { organizationId: actor.organizationId, email: actor.email, status: "ACTIVE" },
  });
  if (!employee) return [];

  const pending: PendingAcknowledgment[] = [];
  const trainings = await db(actor).trainingRecord.findMany({
    where: { organizationId: actor.organizationId, employeeId: employee.id, status: "RECORDED" },
    orderBy: { completedOn: "desc" },
    take: 20,
  });
  for (const record of trainings) {
    const recordVersion = trainingVersion(record);
    const existing = await alreadyAcknowledged(actor, employee.id, "TRAINING", record.id, recordVersion);
    pending.push({
      kind: "TRAINING",
      recordId: record.id,
      recordVersion,
      title: record.topic,
      summary: record.provider || record.topic,
      acknowledged: Boolean(existing),
    });
  }

  const iipp = await currentIipp(actor);
  if (iipp) {
    const recordId = iipp.live?.id ?? iipp.program.id;
    const recordVersion = iippVersion({
      programId: iipp.program.id,
      programUpdatedAt: iipp.program.updatedAt,
      revisionId: iipp.live?.id ?? null,
      revisionLabel: iipp.live?.revisionLabel ?? iipp.program.revisionLabel,
    });
    const existing = await alreadyAcknowledged(actor, employee.id, "IIPP", recordId, recordVersion);
    pending.push({
      kind: "IIPP",
      recordId,
      recordVersion,
      title: iipp.live?.title || iipp.program.title || "IIPP",
      summary: iipp.live?.revisionLabel || iipp.program.revisionLabel || "",
      acknowledged: Boolean(existing),
    });
  }

  const code = await currentCode(actor);
  if (code) {
    const recordVersion = codeVersion(code);
    const existing = await alreadyAcknowledged(actor, employee.id, "CODE_OF_SAFE_PRACTICES", code.id, recordVersion);
    pending.push({
      kind: "CODE_OF_SAFE_PRACTICES",
      recordId: code.id,
      recordVersion,
      title: code.title,
      summary: code.description || code.title,
      acknowledged: Boolean(existing),
    });
  }

  return pending;
}

export async function getAcknowledgmentTarget(actor: Actor, kind: string, recordId: string) {
  const pending = await listPendingAcknowledgments(actor);
  const match = pending.find((row) => row.kind === kind && row.recordId === recordId);
  if (!match) throw new AppError("not_found");
  return match;
}

export async function acknowledgeOwnRecord(actor: Actor, input: { kind: string; recordId: string; language?: string; confirmed?: string }) {
  bindTenant(actor);
  assertCan(actor, "read");
  if (actor.role !== "WORKER") throw new AppError("forbidden");
  if (input.confirmed !== "yes") throw new AppError("confirm_record_ack");
  if (!ACK_KINDS.includes(input.kind as AckKind)) throw new AppError("invalid", "kind");
  const kind = input.kind as AckKind;
  const language = input.language === "es" ? "es" : "en";
  const employee = await workerEmployee(actor);
  const target = await getAcknowledgmentTarget(actor, kind, input.recordId);

  if (kind === "TRAINING") {
    const record = await db(actor).trainingRecord.findFirst({
      where: { id: input.recordId, organizationId: actor.organizationId, employeeId: employee.id, status: "RECORDED" },
    });
    if (!record) throw new AppError("not_found");
  }

  const existing = await alreadyAcknowledged(actor, employee.id, kind, target.recordId, target.recordVersion);
  if (existing) return existing;

  try {
    const row = await db(actor).recordAcknowledgment.create({
      data: {
        organizationId: actor.organizationId,
        employeeId: employee.id,
        userId: actor.userId,
        kind,
        recordId: target.recordId,
        recordVersion: target.recordVersion,
        language,
        attestation: attestationFor(kind, language),
        method: "onscreen_ack",
        acknowledgedAt: new Date(),
      },
    });
    await audit(tenantPrisma, actor, "acknowledge_record", "RecordAcknowledgment", row.id, {
      kind,
      recordId: target.recordId,
      recordVersion: target.recordVersion,
    });
    return row;
  } catch (error) {
    if (!isUnique(error)) throw error;
    return db(actor).recordAcknowledgment.findFirstOrThrow({
      where: {
        organizationId: actor.organizationId,
        employeeId: employee.id,
        kind,
        recordId: target.recordId,
        recordVersion: target.recordVersion,
      },
    });
  }
}

export async function currentCompanyAckTargets(actor: Actor) {
  bindTenant(actor);
  const iipp = await currentIipp(actor);
  const code = await currentCode(actor);
  return {
    iipp: iipp
      ? {
          recordId: iipp.live?.id ?? iipp.program.id,
          title: iipp.live?.title || iipp.program.title || "IIPP",
        }
      : null,
    code: code ? { recordId: code.id, title: code.title } : null,
  };
}

export async function listRecordAcknowledgments(actor: Actor, kind: AckKind, recordId: string) {
  bindTenant(actor);
  assertCan(actor, "write_operations");
  return db(actor).recordAcknowledgment.findMany({
    where: { organizationId: actor.organizationId, kind, recordId },
    orderBy: { acknowledgedAt: "desc" },
    include: { employee: { select: { firstName: true, lastName: true, email: true } } },
  });
}
