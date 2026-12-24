import { Prisma } from "@prisma/client";
import type { Actor } from "../actor";
import { assertCan } from "../authz";
import { PRODUCT_NAME } from "../brand";
import { bindTenant, tenantPrisma } from "../db";
import { getMailer, type Mailer } from "../mailer";
import { pacificLocalToUtc, pacificTodayInput } from "../time";
import { listMissedCheckouts } from "./arrivals";

const DAY_MS = 24 * 60 * 60 * 1000;
const RULES = ["TRAINING_EXPIRING", "DOCUMENT_EXPIRING", "CORRECTIVE_OVERDUE", "MISSED_CHECKOUT"] as const;

function db(actor: Actor) {
  bindTenant(actor);
  return tenantPrisma;
}

function dayStart(now = new Date()) {
  return pacificLocalToUtc(`${pacificTodayInput(now)}T00:00`);
}

function weekStart(now = new Date()) {
  const [year, month, day] = pacificTodayInput(now).split("-").map(Number);
  const noon = new Date(Date.UTC(year, month - 1, day));
  const weekday = noon.getUTCDay();
  const delta = weekday === 0 ? 6 : weekday - 1;
  noon.setUTCDate(noon.getUTCDate() - delta);
  return pacificLocalToUtc(`${noon.toISOString().slice(0, 10)}T00:00`);
}

function isUnique(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

async function remember(
  actor: Actor,
  input: { rule: string; entityId: string; channel: string; windowStart: Date; title: string; body: string },
) {
  const where = {
    organizationId: actor.organizationId,
    rule: input.rule,
    entityId: input.entityId,
    channel: input.channel,
    windowStart: input.windowStart,
  };
  const existing = await db(actor).notificationDelivery.findFirst({ where });
  if (existing) return { row: existing, created: false };
  try {
    const row = await db(actor).notificationDelivery.create({
      data: { ...where, title: input.title, body: input.body },
    });
    return { row, created: true };
  } catch (error) {
    if (!isUnique(error)) throw error;
    const row = await db(actor).notificationDelivery.findFirstOrThrow({ where });
    return { row, created: false };
  }
}

async function channelEnabled(actor: Actor, rule: string, channel: string) {
  const ruleRow = await db(actor).notificationRule.findFirst({
    where: { organizationId: actor.organizationId, rule, channel },
  });
  return ruleRow ? ruleRow.enabled : true;
}

function calendarDay(now: Date) {
  return new Date(`${pacificTodayInput(now)}T00:00:00.000Z`);
}

export async function evaluateReminders(actor: Actor, now = new Date(), mailer: Mailer = getMailer()) {
  assertCan(actor, "write_operations");
  const windowStart = dayStart(now);
  const today = calendarDay(now);
  const horizon = new Date(today.getTime() + 30 * DAY_MS);
  const organizationId = actor.organizationId;
  const notices: { title: string; body: string }[] = [];

  if (await channelEnabled(actor, "TRAINING_EXPIRING", "IN_APP")) {
    const rows = await db(actor).trainingRecord.findMany({
      where: { organizationId, status: "RECORDED", expiresOn: { gte: today, lte: horizon } },
      select: { id: true, topic: true, expiresOn: true },
      take: 200,
    });
    for (const row of rows) {
      const title = "Training date is due";
      const body = `${row.topic} has a date of ${row.expiresOn?.toISOString().slice(0, 10) ?? ""}.`;
      await remember(actor, { rule: "TRAINING_EXPIRING", entityId: row.id, channel: "IN_APP", windowStart, title, body });
      notices.push({ title, body });
    }
  }

  if (await channelEnabled(actor, "DOCUMENT_EXPIRING", "IN_APP")) {
    const rows = await db(actor).safetyDocument.findMany({
      where: { organizationId, archived: false, expiresOn: { gte: today, lte: horizon } },
      select: { id: true, title: true, expiresOn: true },
      take: 200,
    });
    for (const row of rows) {
      const title = "File date is due";
      const body = `${row.title} has a date of ${row.expiresOn?.toISOString().slice(0, 10) ?? ""}.`;
      await remember(actor, { rule: "DOCUMENT_EXPIRING", entityId: row.id, channel: "IN_APP", windowStart, title, body });
      notices.push({ title, body });
    }
  }

  if (await channelEnabled(actor, "CORRECTIVE_OVERDUE", "IN_APP")) {
    const rows = await db(actor).correctiveAction.findMany({
      where: { organizationId, status: "OPEN", dueDate: { not: null, lt: today } },
      select: { id: true, dueDate: true },
      take: 200,
    });
    for (const row of rows) {
      const title = "Corrective action is overdue";
      const body = `An open corrective action has a due date of ${row.dueDate?.toISOString().slice(0, 10) ?? ""}.`;
      await remember(actor, { rule: "CORRECTIVE_OVERDUE", entityId: row.id, channel: "IN_APP", windowStart, title, body });
      notices.push({ title, body });
    }
  }

  const missed = await listMissedCheckouts(actor, now);
  for (const row of missed) {
    const title = "Check-out is missing";
    const body = `${row.employee.firstName} ${row.employee.lastName} is still checked in at ${row.project.name}. The record was not closed automatically.`;
    await remember(actor, { rule: "MISSED_CHECKOUT", entityId: row.id, channel: "IN_APP", windowStart, title, body });
  }

  if (notices.length > 0 && (await channelEnabled(actor, "REMINDER_EMAIL", "EMAIL"))) {
    const admins = await db(actor).membership.findMany({
      where: { organizationId, role: "ADMIN" },
      include: { user: { select: { email: true } } },
    });
    const text = notices.map((notice) => `${notice.title}\n${notice.body}`).join("\n\n");
    for (const admin of admins) {
      const already = await db(actor).notificationDelivery.findFirst({
        where: { organizationId, rule: "REMINDER_EMAIL", entityId: admin.userId, channel: "EMAIL", windowStart },
      });
      if (already) continue;
      const result = await mailer.sendNotice({
        to: admin.user.email,
        subject: `${PRODUCT_NAME} reminders`,
        text: `${text}\n\nThese are company reminders. They are not a compliance determination.`,
      });
      if (result.delivered) {
        await remember(actor, {
          rule: "REMINDER_EMAIL",
          entityId: admin.userId,
          channel: "EMAIL",
          windowStart,
          title: "Reminders",
          body: text,
        });
      }
    }
  }

  return db(actor).notificationDelivery.findMany({
    where: { organizationId, channel: "IN_APP", rule: { in: [...RULES] }, windowStart },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
}

export async function evaluateWeekly(actor: Actor, now = new Date(), mailer: Mailer = getMailer()) {
  assertCan(actor, "write_operations");
  const windowStart = weekStart(now);
  const today = calendarDay(now);
  const horizon = new Date(today.getTime() + 30 * DAY_MS);
  const organizationId = actor.organizationId;
  const [corrective, training, documents, incidents] = await Promise.all([
    db(actor).correctiveAction.count({ where: { organizationId, status: "OPEN" } }),
    db(actor).trainingRecord.count({ where: { organizationId, status: "RECORDED", expiresOn: { gte: today, lte: horizon } } }),
    db(actor).safetyDocument.count({ where: { organizationId, archived: false, expiresOn: { gte: today, lte: horizon } } }),
    db(actor).incidentReport.count({ where: { organizationId, status: { in: ["OPEN", "UNDER_REVIEW"] } } }),
  ]);
  const title = "Weekly summary";
  const body = [
    `Open corrective actions: ${corrective}`,
    `Training dates inside 30 days: ${training}`,
    `File dates inside 30 days: ${documents}`,
    `Open incidents: ${incidents}`,
    "Counts only. This is not a compliance determination.",
  ].join("\n");
  const saved = await remember(actor, { rule: "WEEKLY_SUMMARY", entityId: organizationId, channel: "IN_APP", windowStart, title, body });
  if (await channelEnabled(actor, "WEEKLY_SUMMARY", "EMAIL")) {
    const already = await db(actor).notificationDelivery.findFirst({
      where: { organizationId, rule: "WEEKLY_SUMMARY", entityId: organizationId, channel: "EMAIL", windowStart },
    });
    if (!already) {
      const admins = await db(actor).membership.findMany({
        where: { organizationId, role: "ADMIN" },
        include: { user: { select: { email: true } } },
      });
      let delivered = admins.length > 0;
      for (const admin of admins) {
        const result = await mailer.sendNotice({ to: admin.user.email, subject: `${PRODUCT_NAME} weekly summary`, text: body });
        if (!result.delivered) delivered = false;
      }
      if (delivered) {
        await remember(actor, { rule: "WEEKLY_SUMMARY", entityId: organizationId, channel: "EMAIL", windowStart, title, body });
      }
    }
  }
  return saved.row;
}

export async function listReminders(actor: Actor) {
  assertCan(actor, "write_operations");
  return db(actor).notificationDelivery.findMany({
    where: { organizationId: actor.organizationId, channel: "IN_APP", rule: { in: [...RULES] } },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
}
