import { prisma, bindTenant } from "../db";
import { buildActor } from "../actor";
import { evaluateReminders, evaluateWeekly } from "./reminders";

/**
 * Discover contractor organizations with the table owner, then evaluate each
 * company through the tenant client. Listing organizations cannot use the
 * tenant client: row-level security hides every company except the one bound
 * to the current connection.
 */
export async function runReminderJob(now = new Date()) {
  const organizations = await prisma.organization.findMany({
    where: { kind: "CONTRACTOR", closedAt: null },
    select: { id: true, name: true, isDemonstration: true, kind: true },
    orderBy: { createdAt: "asc" },
  });

  const results: Array<{ organizationId: string; reminders: number; weekly: boolean; skipped?: string }> = [];

  for (const organization of organizations) {
    const membership = await prisma.membership.findFirst({
      where: { organizationId: organization.id, role: { in: ["ADMIN", "SAFETY_MANAGER"] } },
      include: { user: true, organization: { include: { subscription: true } } },
      orderBy: { createdAt: "asc" },
    });
    if (!membership) {
      results.push({ organizationId: organization.id, reminders: 0, weekly: false, skipped: "no_writer" });
      continue;
    }
    const actor = buildActor({
      user: membership.user,
      role: membership.role,
      organization: membership.organization,
      subscription: membership.organization.subscription,
    });
    bindTenant(actor);
    const reminders = await evaluateReminders(actor, now);
    await evaluateWeekly(actor, now);
    results.push({ organizationId: organization.id, reminders: reminders.length, weekly: true });
  }

  return { organizations: results.length, results };
}

export function reminderJobAuthorized(request: Request) {
  const secret = process.env.REMINDER_JOB_SECRET?.trim();
  if (!secret) return { ok: false as const, status: 503, error: "job_unconfigured" };
  const header = request.headers.get("authorization") ?? "";
  const bearer = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  const alternate = request.headers.get("x-reminder-job-secret")?.trim() ?? "";
  if (bearer !== secret && alternate !== secret) return { ok: false as const, status: 401, error: "unauthorized" };
  return { ok: true as const };
}
