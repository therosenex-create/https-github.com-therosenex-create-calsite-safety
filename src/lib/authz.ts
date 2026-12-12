import type { MembershipRole, OrgKind } from "@prisma/client";
import type { Actor } from "./actor";
import type { Feature } from "./billing/plans";
import { AppError } from "./errors";

export type Permission =
  | "read"
  | "write_operations"
  | "capture_field"
  | "report_incident"
  | "acknowledge_meeting"
  | "manage_org"
  | "manage_members"
  | "manage_billing"
  | "flag_source"
  | "respond_solicitations"
  | "manage_sharing"
  | "manage_solicitations"
  | "view_monitoring";

const matrix: Record<Permission, MembershipRole[]> = {
  read: ["ADMIN", "SAFETY_MANAGER", "WORKER"],
  write_operations: ["ADMIN", "SAFETY_MANAGER"],
  capture_field: ["ADMIN", "SAFETY_MANAGER", "WORKER"],
  report_incident: ["ADMIN", "SAFETY_MANAGER", "WORKER"],
  acknowledge_meeting: ["ADMIN", "SAFETY_MANAGER", "WORKER"],
  manage_org: ["ADMIN"],
  manage_members: ["ADMIN"],
  manage_billing: ["ADMIN"],
  flag_source: ["ADMIN"],
  respond_solicitations: ["ADMIN", "SAFETY_MANAGER"],
  manage_sharing: ["ADMIN"],
  manage_solicitations: ["ADMIN", "SAFETY_MANAGER"],
  view_monitoring: ["ADMIN", "SAFETY_MANAGER", "WORKER", "ORG_REVIEWER"],
};

/** Permissions that only make sense on one side of the platform. Deny by default on the other side. */
const sideOnly: Partial<Record<Permission, OrgKind>> = {
  write_operations: "CONTRACTOR",
  capture_field: "CONTRACTOR",
  report_incident: "CONTRACTOR",
  acknowledge_meeting: "CONTRACTOR",
  flag_source: "CONTRACTOR",
  respond_solicitations: "CONTRACTOR",
  manage_sharing: "CONTRACTOR",
  manage_solicitations: "AGENCY",
  view_monitoring: "AGENCY",
};

/**
 * Permissions that create new work and therefore need a writable plan.
 * Incident reporting, meeting acknowledgment, sharing control, and account or
 * billing administration stay open on a lapsed plan: safety reporting must not
 * stop, a contractor can always revoke what it shares, and an admin must be able
 * to fix billing.
 */
const needsWritablePlan = new Set<Permission>(["write_operations", "capture_field", "flag_source", "respond_solicitations", "manage_solicitations"]);

export function can(actor: Actor, permission: Permission) {
  if (!matrix[permission].includes(actor.role)) return false;
  const side = sideOnly[permission];
  if (side && actor.orgKind !== side) return false;
  return true;
}

export function assertCan(actor: Actor, permission: Permission) {
  if (!can(actor, permission)) throw new AppError("forbidden");
  if (needsWritablePlan.has(permission) && !actor.access.writable) throw new AppError("subscription_inactive");
}

export function hasFeature(actor: Actor, feature: Feature) {
  return actor.access.features.has(feature);
}

export function assertFeature(actor: Actor, feature: Feature) {
  if (!hasFeature(actor, feature)) throw new AppError(actor.access.writable ? "plan_upgrade_required" : "subscription_inactive");
}

export function assertKind(actor: Actor, kind: OrgKind) {
  if (actor.orgKind !== kind) throw new AppError("forbidden");
}
