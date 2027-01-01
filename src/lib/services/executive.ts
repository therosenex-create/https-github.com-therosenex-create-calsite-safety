import type { Actor } from "../actor";
import { tenantPrisma as prisma, bindTenant } from "../db";
import { getDashboard, getWorkerToday, listOpenTasks, listTailgateCadence } from "./work";
import { listAwaitingSignatures } from "./crew-sign";
import { listPendingAcknowledgments } from "./acknowledgments";
import { getOwnOpenArrival, listOpenArrivalsByProject } from "./arrivals";
import { localDateInZone, localDateRangeUtc } from "../time";

function pacificDayBounds(now = new Date()) {
  const today = localDateInZone(now, "America/Los_Angeles");
  return localDateRangeUtc(today, today, "America/Los_Angeles");
}

function startOfPacificDay(now = new Date()) {
  return pacificDayBounds(now).start;
}

export async function getExecutiveDashboard(actor: Actor) {
  bindTenant(actor);
  const organizationId = actor.organizationId;
  const worker = actor.role === "WORKER";
  const dayStart = startOfPacificDay();
  const todayDate = new Date(`${localDateInZone(new Date(), "America/Los_Angeles")}T00:00:00.000Z`);
  const inThirtyDays = new Date(todayDate.getTime() + 30 * 86_400_000);

  const [
    dash,
    tasks,
    awaiting,
    workforceActive,
    checkedInNow,
    openInspections,
    overdueActions,
    trainingExpiring,
    documents,
    recentInspections,
    recentIncidents,
    recentArrivals,
    projects,
  ] = await Promise.all([
    getDashboard(actor),
    listOpenTasks(actor),
    actor.role === "ADMIN" ? listAwaitingSignatures(actor) : Promise.resolve([]),
    worker
      ? Promise.resolve(0)
      : prisma.employee.count({ where: { organizationId, status: "ACTIVE" } }),
    worker
      ? Promise.resolve(0)
      : prisma.jobsiteArrival.count({ where: { organizationId, checkedOutAt: null } }),
    prisma.inspection.count({
      where: { organizationId, status: "OPEN", ...(worker ? { createdById: actor.userId } : {}) },
    }),
    worker
      ? Promise.resolve(0)
      : prisma.correctiveAction.count({
          where: { organizationId, status: "OPEN", dueDate: { lt: new Date() } },
        }),
    prisma.trainingRecord.count({
      where: {
        organizationId,
        status: "RECORDED",
        expiresOn: { gte: todayDate, lte: inThirtyDays },
        ...(worker ? { employee: { email: actor.email } } : {}),
      },
    }),
    prisma.safetyDocument.count({
      where: { organizationId, archived: false, ...(worker ? { createdById: actor.userId } : {}) },
    }),
    prisma.inspection.findMany({
      where: { organizationId, ...(worker ? { createdById: actor.userId } : {}) },
      orderBy: { inspectedAt: "desc" },
      take: 6,
      include: { project: { select: { name: true } } },
    }),
    prisma.incidentReport.findMany({
      where: {
        organizationId,
        status: { not: "ARCHIVED" },
        ...(worker ? { createdById: actor.userId } : {}),
      },
      orderBy: { occurredAt: "desc" },
      take: 6,
      select: { id: true, type: true, occurredAt: true, status: true, project: { select: { name: true } } },
    }),
    worker
      ? Promise.resolve([])
      : prisma.jobsiteArrival.findMany({
          where: { organizationId, checkedInAt: { gte: dayStart } },
          orderBy: { checkedInAt: "desc" },
          take: 8,
          include: {
            employee: { select: { firstName: true, lastName: true } },
            project: { select: { name: true } },
          },
        }),
    prisma.project.findMany({
      where: { organizationId, status: "ACTIVE" },
      orderBy: { name: "asc" },
      take: 8,
      select: { id: true, name: true, city: true, status: true },
    }),
  ]);

  return {
    dash,
    tasks,
    awaiting,
    workforceActive,
    checkedInNow,
    openInspections,
    overdueActions,
    trainingExpiring,
    documents,
    recentInspections,
    recentIncidents,
    recentArrivals,
    projects,
  };
}

export async function getWorkerHome(actor: Actor) {
  bindTenant(actor);
  const [today, acknowledgments, openArrival, training] = await Promise.all([
    getWorkerToday(actor),
    listPendingAcknowledgments(actor),
    getOwnOpenArrival(actor),
    prisma.trainingRecord.findMany({
      where: { organizationId: actor.organizationId, status: "RECORDED", employee: { email: actor.email } },
      orderBy: { completedOn: "desc" },
      take: 5,
    }),
  ]);
  return { today, acknowledgments, openArrival, training };
}

export async function getFieldReports(actor: Actor) {
  bindTenant(actor);
  const organizationId = actor.organizationId;
  const worker = actor.role === "WORKER";
  const { start: dayStart, end: dayEnd } = pacificDayBounds();
  const [arrivals, inspections, meetings, incidents] = await Promise.all([
    prisma.jobsiteArrival.findMany({
      where: {
        organizationId,
        checkedInAt: { gte: dayStart, lt: dayEnd },
        ...(worker ? { userId: actor.userId } : {}),
      },
      orderBy: { checkedInAt: "desc" },
      take: 40,
      include: {
        employee: { select: { firstName: true, lastName: true } },
        project: { select: { name: true } },
      },
    }),
    prisma.inspection.findMany({
      where: {
        organizationId,
        inspectedAt: { gte: dayStart, lt: dayEnd },
        ...(worker ? { createdById: actor.userId } : {}),
      },
      orderBy: { inspectedAt: "desc" },
      take: 20,
      include: { project: { select: { name: true } }, _count: { select: { photos: true, findings: true } } },
    }),
    prisma.safetyMeeting.findMany({
      where: { organizationId, meetingKind: "TAILGATE", status: { not: "ARCHIVED" }, scheduledAt: { gte: dayStart, lt: dayEnd } },
      orderBy: { scheduledAt: "desc" },
      take: 20,
      include: { project: { select: { name: true } }, _count: { select: { attendance: true } } },
    }),
    prisma.incidentReport.findMany({
      where: {
        organizationId,
        occurredAt: { gte: dayStart, lt: dayEnd },
        status: { not: "ARCHIVED" },
        ...(worker ? { createdById: actor.userId } : {}),
      },
      orderBy: { occurredAt: "desc" },
      take: 20,
      select: { id: true, type: true, occurredAt: true, project: { select: { name: true } } },
    }),
  ]);
  return { arrivals, inspections, meetings, incidents };
}

export async function getSafetyCenter(actor: Actor) {
  bindTenant(actor);
  const organizationId = actor.organizationId;
  const worker = actor.role === "WORKER";
  const [openInspections, openActions, openIncidents, heatPlans, smokePlans, cadence, pendingAcks] = await Promise.all([
    prisma.inspection.count({ where: { organizationId, status: "OPEN" } }),
    worker ? Promise.resolve(0) : prisma.correctiveAction.count({ where: { organizationId, status: "OPEN" } }),
    prisma.incidentReport.count({
      where: { organizationId, status: { in: ["OPEN", "UNDER_REVIEW"] }, ...(worker ? { createdById: actor.userId } : {}) },
    }),
    prisma.heatIllnessPlan.count({ where: { organizationId } }),
    prisma.wildfireSmokePlan.count({ where: { organizationId } }),
    worker ? Promise.resolve([]) : listTailgateCadence(actor),
    worker ? listPendingAcknowledgments(actor) : Promise.resolve([]),
  ]);
  return {
    openInspections,
    openActions,
    openIncidents,
    heatPlans,
    smokePlans,
    tailgatesDue: cadence.filter((row) => row.cadence === "REVIEW_DUE").length,
    pendingAcks: pendingAcks.filter((item) => !item.acknowledged).length,
  };
}

export async function getReportsOverview(actor: Actor) {
  bindTenant(actor);
  const executive = await getExecutiveDashboard(actor);
  const arrivals = actor.role === "WORKER" ? [] : await listOpenArrivalsByProject(actor);
  return { ...executive, openArrivalGroups: arrivals.length };
}
