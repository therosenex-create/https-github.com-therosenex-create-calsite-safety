import { Prisma } from "@prisma/client";
import type { Actor } from "../actor";
import { assertCan } from "../authz";
import { bindTenant, tenantPrisma } from "../db";
import { AppError } from "../errors";
import { geoPair } from "../validation";
import { audit, requireProject } from "./common";

function db(actor: Actor) {
  bindTenant(actor);
  return tenantPrisma;
}

function isUnique(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

async function workerEmployee(actor: Actor) {
  const employee = await db(actor).employee.findFirst({
    where: { organizationId: actor.organizationId, email: actor.email, status: "ACTIVE" },
  });
  if (!employee) throw new AppError("not_found");
  return employee;
}

function optionalGeo(input: { latitude?: unknown; longitude?: unknown; locationAccuracyM?: unknown }) {
  const latitude = input.latitude === "" || input.latitude == null ? null : Number(input.latitude);
  const longitude = input.longitude === "" || input.longitude == null ? null : Number(input.longitude);
  const locationAccuracyM =
    input.locationAccuracyM === "" || input.locationAccuracyM == null ? null : Math.round(Number(input.locationAccuracyM));
  return geoPair({
    latitude: Number.isFinite(latitude) ? latitude : null,
    longitude: Number.isFinite(longitude) ? longitude : null,
    locationAccuracyM: locationAccuracyM != null && Number.isFinite(locationAccuracyM) ? locationAccuracyM : null,
  });
}

export async function listCheckInProjects(actor: Actor) {
  bindTenant(actor);
  assertCan(actor, "read");
  return db(actor).project.findMany({
    where: { organizationId: actor.organizationId, status: { not: "ARCHIVED" } },
    orderBy: { name: "asc" },
    select: { id: true, name: true, jobsiteName: true, city: true },
  });
}

export async function getOwnOpenArrival(actor: Actor) {
  bindTenant(actor);
  if (actor.role !== "WORKER") return null;
  const employee = await db(actor).employee.findFirst({
    where: { organizationId: actor.organizationId, email: actor.email, status: "ACTIVE" },
  });
  if (!employee) return null;
  return db(actor).jobsiteArrival.findFirst({
    where: { organizationId: actor.organizationId, employeeId: employee.id, checkedOutAt: null },
    include: { project: { select: { id: true, name: true, timezone: true } } },
  });
}

export async function listOwnArrivals(actor: Actor) {
  bindTenant(actor);
  if (actor.role !== "WORKER") throw new AppError("forbidden");
  const employee = await workerEmployee(actor);
  return db(actor).jobsiteArrival.findMany({
    where: { organizationId: actor.organizationId, employeeId: employee.id },
    orderBy: { checkedInAt: "desc" },
    take: 10,
    include: { project: { select: { name: true, timezone: true } } },
  });
}

export async function listOpenArrivals(actor: Actor) {
  bindTenant(actor);
  assertCan(actor, "write_operations");
  return db(actor).jobsiteArrival.findMany({
    where: { organizationId: actor.organizationId, checkedOutAt: null },
    orderBy: { checkedInAt: "asc" },
    include: {
      project: { select: { name: true, timezone: true } },
      employee: { select: { firstName: true, lastName: true, email: true } },
    },
  });
}

export async function checkInToProject(
  actor: Actor,
  input: { projectId: string; latitude?: unknown; longitude?: unknown; locationAccuracyM?: unknown },
) {
  bindTenant(actor);
  if (actor.role !== "WORKER") throw new AppError("forbidden");
  assertCan(actor, "capture_field");
  const employee = await workerEmployee(actor);
  const project = await requireProject(actor, input.projectId);
  if (project.status === "ARCHIVED") throw new AppError("not_found");

  const open = await db(actor).jobsiteArrival.findFirst({
    where: { organizationId: actor.organizationId, employeeId: employee.id, checkedOutAt: null },
  });
  if (open) throw new AppError("already_checked_in");

  const geo = optionalGeo(input);
  try {
    const row = await db(actor).jobsiteArrival.create({
      data: {
        organizationId: actor.organizationId,
        employeeId: employee.id,
        userId: actor.userId,
        projectId: project.id,
        checkedInAt: new Date(),
        checkInLatitude: geo.latitude,
        checkInLongitude: geo.longitude,
        checkInAccuracyM: geo.locationAccuracyM,
      },
    });
    await audit(tenantPrisma, actor, "check_in", "JobsiteArrival", row.id, { projectId: project.id });
    return row;
  } catch (error) {
    if (isUnique(error)) throw new AppError("already_checked_in");
    throw error;
  }
}

export async function checkOutOfProject(
  actor: Actor,
  input: { latitude?: unknown; longitude?: unknown; locationAccuracyM?: unknown } = {},
) {
  bindTenant(actor);
  if (actor.role !== "WORKER") throw new AppError("forbidden");
  assertCan(actor, "capture_field");
  const employee = await workerEmployee(actor);
  const open = await db(actor).jobsiteArrival.findFirst({
    where: { organizationId: actor.organizationId, employeeId: employee.id, checkedOutAt: null },
  });
  if (!open) throw new AppError("not_checked_in");

  const geo = optionalGeo(input);
  const row = await db(actor).jobsiteArrival.update({
    where: { id: open.id },
    data: {
      checkedOutAt: new Date(),
      checkOutLatitude: geo.latitude,
      checkOutLongitude: geo.longitude,
      checkOutAccuracyM: geo.locationAccuracyM,
    },
  });
  await audit(tenantPrisma, actor, "check_out", "JobsiteArrival", row.id, { projectId: row.projectId });
  return row;
}
