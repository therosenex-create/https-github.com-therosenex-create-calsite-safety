import { randomBytes } from "crypto";
import { Prisma } from "@prisma/client";
import { buildActor, type Actor } from "../actor";
import { TRIAL_DAYS, defaultPlanFor } from "../billing/plans";
import { WORKSPACE_DELETE_PHRASE } from "../brand";
import { getStripe } from "../billing/stripe";
import { cancelLiveSubscription } from "./billing";
import { assertCan } from "../authz";
import { prisma, tenantPrisma, bindTenant } from "../db";
import { AppError } from "../errors";
import { logServerEvent } from "../log";
import { iippElementsForPack } from "../iipp-template";
import { isConfiguredPack } from "../regulatory-packs";
import { isLoginLimited, loginWindowStart } from "../rate-limit";
import { consumeThrottle, releaseThrottle } from "./throttle";
import { hashPassword, verifyPassword } from "../password";
import {
  deleteAccountSchema,
  inviteSchema,
  licenseCheckSchema,
  orgSchema,
  parseInput,
  passwordChangeSchema,
  passwordSchema,
  registerSchema,
} from "../validation";
import { audit, slugify } from "./common";

async function createDefaultIipp(tx: Prisma.TransactionClient, organizationId: string) {
  const program = await tx.iippProgram.create({
    data: { organizationId, status: "TEMPLATE", packCode: null },
  });
  await tx.iippElement.createMany({
    data: iippElementsForPack(null).map((element) => ({
      programId: program.id,
      sortOrder: element.sortOrder,
      key: element.key,
      citation: element.citation,
      titleEn: element.titleEn,
      titleEs: element.titleEs,
    })),
  });
}

export async function registerCompany(input: unknown) {
  const data = parseInput(registerSchema, input);
  const existing = await prisma.user.findUnique({ where: { email: data.email } });
  if (existing) throw new AppError("email_taken");
  const passwordHash = await hashPassword(data.password);
  try {
    return await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { email: data.email, name: data.name, passwordHash },
      });
      const kind = data.accountType;
      const organization = await tx.organization.create({
        data: {
          name: data.companyName,
          legalName: data.companyName,
          slug: slugify(data.companyName),
          kind,
          agencyType: kind === "AGENCY" ? (data.agencyType ?? "PUBLIC_AGENCY") : null,
        },
      });
      await tx.membership.create({
        data: { userId: user.id, organizationId: organization.id, role: "ADMIN" },
      });
      if (kind === "CONTRACTOR") await createDefaultIipp(tx, organization.id);
      const subscription = await tx.subscription.create({
        data: {
          organizationId: organization.id,
          plan: defaultPlanFor(kind),
          status: "TRIALING",
          trialEndsAt: new Date(Date.now() + TRIAL_DAYS * 24 * 60 * 60 * 1000),
        },
      });
      const actor = buildActor({ user, role: "ADMIN", organization, subscription });
      await audit(tx, actor, "register_company", "Organization", organization.id, { kind, plan: subscription.plan });
      return actor;
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new AppError("email_taken");
    }
    throw error;
  }
}

async function recentFailures(email: string) {
  return prisma.loginAttempt.count({
    where: { email, success: false, attemptedAt: { gte: loginWindowStart() } },
  });
}

export async function enforceLoginRateLimit(email: string) {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return;
  const failures = await recentFailures(normalized);
  if (isLoginLimited(failures)) throw new AppError("rate_limited");
}

async function recordLoginAttempt(email: string, success: boolean) {
  await prisma.loginAttempt.create({ data: { email, success } });
}

/** Existing admin enrollment landing. Layout already sends unenrolled admins to /app/mfa. */
export async function postLoginPath(email: string) {
  const user = await prisma.user.findUnique({
    where: { email: email.trim().toLowerCase() },
    select: {
      adminTotp: { select: { enabledAt: true } },
      memberships: { select: { role: true, organization: { select: { closedAt: true } } } },
    },
  });
  const admin = user?.memberships.some((item) => item.role === "ADMIN" && !item.organization.closedAt);
  if (admin && !user?.adminTotp?.enabledAt) return "/app/mfa";
  return "/app";
}

/**
 * `ip`, when given, also throttles password spraying across many emails from one address.
 * Each attempt reserves a slot up front (atomic under concurrency); a successful sign-in gives it back,
 * so only failures count against the address.
 */
export async function authenticate(email: string, password: string, ip?: string) {
  const normalized = email.trim().toLowerCase();
  await enforceLoginRateLimit(normalized);
  const reservation = ip ? await consumeThrottle("sign_in_ip", ip) : null;
  const user = await prisma.user.findUnique({ where: { email: normalized } });
  if (!user) {
    await hashPassword(password);
    await recordLoginAttempt(normalized, false);
    logServerEvent("auth_failed", { email: normalized });
    return null;
  }
  const matches = await verifyPassword(password, user.passwordHash);
  await recordLoginAttempt(normalized, matches);
  if (!matches) {
    logServerEvent("auth_failed", { email: normalized });
    return null;
  }
  if (reservation) await releaseThrottle(reservation);
  return user;
}

function lockWorkspace(tx: Prisma.TransactionClient, organizationId: string) {
  return tx.$queryRaw`SELECT 1 FROM (SELECT pg_advisory_xact_lock(hashtext(${`account-delete:${organizationId}`}))) AS locked`;
}

type MemberDb = Prisma.TransactionClient;

async function lockUser(tx: MemberDb, userId: string) {
  await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
}

/**
 * Admin password changes, reset links, and session revocation edit one global
 * login. Allow them only when every membership for that person is in the
 * acting admin's company.
 *
 * An invite for an email that already belongs to another company is refused
 * with `shared_account`. Accepting that invite while the person is signed in
 * would need a pending-invite table. This change does not add one, so the
 * existing account stays where it is and is not attached here.
 */
export async function assertExclusiveCompany(tx: MemberDb, actor: Actor, userId: string) {
  await lockUser(tx, userId);
  const memberships = await tx.membership.findMany({
    where: { userId },
    select: { organizationId: true },
  });
  if (!memberships.some((row) => row.organizationId === actor.organizationId)) throw new AppError("not_found");
  if (memberships.some((row) => row.organizationId !== actor.organizationId)) throw new AppError("shared_account");
}

export type AssignableRole = "ADMIN" | "SAFETY_MANAGER" | "WORKER" | "ORG_REVIEWER";

export function rolesFor(kind: "CONTRACTOR" | "AGENCY", current?: AssignableRole): AssignableRole[] {
  const base: AssignableRole[] = kind === "AGENCY"
    ? ["ADMIN", "SAFETY_MANAGER", "ORG_REVIEWER"]
    : ["ADMIN", "SAFETY_MANAGER", "WORKER"];
  if (current && !base.includes(current)) return [current, ...base];
  return base;
}

function roleFits(kind: "CONTRACTOR" | "AGENCY", role: AssignableRole) {
  return rolesFor(kind).includes(role);
}

export async function inviteMember(actor: Actor, input: unknown) {
  assertCan(actor, "manage_members");
  const data = parseInput(inviteSchema, input);
  const passwordHash = await hashPassword(data.password);
  return prisma.$transaction(async (tx) => {
    await lockWorkspace(tx, actor.organizationId);
    const organization = await tx.organization.findUnique({ where: { id: actor.organizationId } });
    if (!organization) throw new AppError("not_found");
    if (!roleFits(organization.kind, data.role)) throw new AppError("forbidden");
    if (organization.closedAt) throw new AppError("workspace_closed");
    let user = await tx.user.findUnique({ where: { email: data.email } });
    if (!user) {
      user = await tx.user.create({
        data: { email: data.email, name: data.name, passwordHash },
      });
    } else {
      await lockUser(tx, user.id);
      const existing = await tx.membership.findUnique({
        where: { userId_organizationId: { userId: user.id, organizationId: actor.organizationId } },
      });
      if (existing) throw new AppError("email_taken");
      const elsewhere = await tx.membership.findFirst({
        where: { userId: user.id, organizationId: { not: actor.organizationId } },
        select: { id: true },
      });
      if (elsewhere) throw new AppError("shared_account");
    }
    const membership = await tx.membership.create({
      data: { userId: user.id, organizationId: actor.organizationId, role: data.role },
    });
    await audit(tx, actor, "invite_member", "Membership", membership.id, { role: data.role });
    return membership;
  });
}

export async function updateMemberRole(actor: Actor, membershipId: string, role: "ADMIN" | "SAFETY_MANAGER" | "WORKER" | "ORG_REVIEWER") {
  assertCan(actor, "manage_members");
  const membership = await prisma.membership.findFirst({
    where: { id: membershipId, organizationId: actor.organizationId },
    include: { organization: { select: { kind: true } } },
  });
  if (!membership) throw new AppError("not_found");
  if (!roleFits(membership.organization.kind, role) && role !== membership.role) throw new AppError("forbidden");
  if (membership.role === "ADMIN" && role !== "ADMIN") {
    const admins = await prisma.membership.count({
      where: { organizationId: actor.organizationId, role: "ADMIN" },
    });
    if (admins <= 1) throw new AppError("last_admin");
  }
  const updated = await prisma.membership.update({ where: { id: membership.id }, data: { role } });
  await audit(prisma, actor, "update_role", "Membership", membership.id, { role });
  return updated;
}

export async function changePassword(actor: Actor, input: unknown) {
  const data = parseInput(passwordChangeSchema, input);
  const user = await prisma.user.findUnique({ where: { id: actor.userId } });
  if (!user) throw new AppError("not_found");
  const matches = await verifyPassword(data.currentPassword, user.passwordHash);
  if (!matches) throw new AppError("current_password");
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(data.password), sessionVersion: { increment: 1 } },
  });
  await audit(prisma, actor, "change_password", "User", user.id, {});
}

export async function adminSetPassword(actor: Actor, userId: string, password: string) {
  assertCan(actor, "manage_members");
  const parsed = parseInput(passwordSchema, password);
  const passwordHash = await hashPassword(parsed);
  await prisma.$transaction(async (tx) => {
    await assertExclusiveCompany(tx, actor, userId);
    await tx.user.update({
      where: { id: userId },
      data: { passwordHash, sessionVersion: { increment: 1 } },
    });
    await audit(tx, actor, "admin_set_password", "User", userId, {});
  });
}

const BILLED_STATUSES = ["ACTIVE", "TRIALING", "PAST_DUE", "UNPAID", "INCOMPLETE"] as const;

function isBilled(sub: { stripeSubscriptionId: string | null; status: string } | null | undefined) {
  return Boolean(sub?.stripeSubscriptionId && (BILLED_STATUSES as readonly string[]).includes(sub.status));
}

export type AccountDeletionDeps = {
  cancelSubscription?: (id: string) => Promise<{ id: string; status: string; cancelAtPeriodEnd: boolean }>;
};

/** What Settings should show before the person submits Delete sign-in. */
export async function accountDeletionState(userId: string) {
  const memberships = await prisma.membership.findMany({
    where: { userId },
    include: { organization: { include: { subscription: true } } },
  });
  let lastAdmin = false;
  let billableSoleMember = false;
  for (const membership of memberships) {
    const people = await prisma.membership.count({ where: { organizationId: membership.organizationId } });
    if (membership.role === "ADMIN" && people > 1) {
      const otherAdmins = await prisma.membership.count({
        where: { organizationId: membership.organizationId, role: "ADMIN", userId: { not: userId } },
      });
      if (otherAdmins === 0) lastAdmin = true;
    }
    if (people === 1 && isBilled(membership.organization.subscription)) billableSoleMember = true;
  }
  return { lastAdmin, billableSoleMember };
}

async function defaultCancelSubscription(id: string) {
  return cancelLiveSubscription(id, getStripe());
}

/** Stripe waits 20s and retries twice. The workspace lock stays held for that call. */
const DELETE_TX_TIMEOUT_MS = 90_000;

/**
 * Deletes the signed-in person's account.
 * The user row is anonymized, not removed: audit, signature, and review rows
 * reference it, and signature events are append-only.
 * A sole member of a workspace with a live Stripe subscription must type
 * DELETE WORKSPACE. Stripe renewal stops at the end of the paid period
 * (cancel_at_period_end). A subscription Stripe already ended, or one that
 * already will not renew, counts as success so a retry can finish after a rollback.
 * If Stripe refuses, nothing in the database changes. The same lock blocks
 * an invite until this finishes, and the member count is read again after
 * the cancel. A closed workspace rejects new members.
 * Safety records stay. See the privacy policy for the retention reasons.
 */
export async function deleteOwnAccount(actor: Actor, input: unknown, deps: AccountDeletionDeps = {}) {
  const data = parseInput(deleteAccountSchema, input);
  if (data.confirmDeletion !== "yes") throw new AppError("confirm_delete");
  const user = await prisma.user.findUnique({ where: { id: actor.userId } });
  if (!user) throw new AppError("not_found");
  const reservation = await consumeThrottle("account_delete", user.id);
  const matches = await verifyPassword(data.currentPassword, user.passwordHash);
  if (!matches) throw new AppError("current_password");
  await releaseThrottle(reservation);

  const phrase = (data.confirmWorkspace ?? "").trim();
  const cancelSubscription = deps.cancelSubscription ?? defaultCancelSubscription;
  const retiredHash = await hashPassword(randomBytes(24).toString("base64url"));
  const previousEmail = user.email;

  await prisma.$transaction(
    async (tx) => {
      const memberships = await tx.membership.findMany({
        where: { userId: user.id },
        include: { organization: { include: { subscription: true } } },
      });
      const closing: { organizationId: string; subscriptionId: string | null; stripeSubscriptionId: string | null; cancelAtPeriodEnd: boolean }[] = [];
      for (const membership of memberships) {
        await lockWorkspace(tx, membership.organizationId);
        const people = await tx.membership.count({ where: { organizationId: membership.organizationId } });
        if (membership.role === "ADMIN" && people > 1) {
          const otherAdmins = await tx.membership.count({
            where: { organizationId: membership.organizationId, role: "ADMIN", userId: { not: user.id } },
          });
          if (otherAdmins === 0) throw new AppError("last_admin");
        }
        if (people !== 1) continue;
        const fresh = await tx.subscription.findUnique({ where: { organizationId: membership.organizationId } });
        const stripeSubscriptionId = isBilled(fresh) ? fresh?.stripeSubscriptionId ?? null : null;
        if (stripeSubscriptionId && phrase !== WORKSPACE_DELETE_PHRASE) throw new AppError("billing_blocks_deletion");
        closing.push({
          organizationId: membership.organizationId,
          subscriptionId: fresh?.id ?? null,
          stripeSubscriptionId,
          cancelAtPeriodEnd: false,
        });
      }
      for (const row of closing) {
        if (!row.stripeSubscriptionId) continue;
        try {
          const outcome = await cancelSubscription(row.stripeSubscriptionId);
          row.cancelAtPeriodEnd = outcome.cancelAtPeriodEnd;
        } catch (error) {
          if (error instanceof AppError && error.code === "billing_cancel_failed") throw error;
          logServerEvent("billing_cancel_failed", { organizationId: row.organizationId });
          throw new AppError("billing_cancel_failed");
        }
      }
      const stillClosing: typeof closing = [];
      for (const row of closing) {
        const people = await tx.membership.count({ where: { organizationId: row.organizationId } });
        if (people === 1) {
          stillClosing.push(row);
          continue;
        }
        if (row.stripeSubscriptionId) logServerEvent("billing_canceled_membership_changed", { organizationId: row.organizationId });
        const otherAdmins = await tx.membership.count({
          where: { organizationId: row.organizationId, role: "ADMIN", userId: { not: user.id } },
        });
        if (otherAdmins === 0) throw new AppError("last_admin");
      }

      for (const membership of memberships) {
        await tx.auditEvent.create({
          data: {
            organizationId: membership.organizationId,
            actorUserId: user.id,
            actorRole: membership.role,
            action: "delete_account",
            entityType: "User",
            entityId: user.id,
            metadata: { closedWorkspace: stillClosing.some((row) => row.organizationId === membership.organizationId) },
          },
        });
      }
      const organizationIds = memberships.map((row) => row.organizationId);
      if (organizationIds.length > 0) {
        await tx.employee.updateMany({
          where: { email: { equals: previousEmail, mode: "insensitive" }, organizationId: { in: organizationIds } },
          data: { email: null, phone: null },
        });
      }
      const now = new Date();
      for (const row of stillClosing) {
        await tx.organization.update({ where: { id: row.organizationId }, data: { closedAt: now } });
        if (row.subscriptionId && row.cancelAtPeriodEnd) {
          await tx.subscription.update({
            where: { id: row.subscriptionId },
            data: { cancelAtPeriodEnd: true, lastEventAt: now },
          });
        } else if (row.subscriptionId) {
          await tx.subscription.update({
            where: { id: row.subscriptionId },
            data: { status: "CANCELED", cancelAtPeriodEnd: false, lastEventAt: now },
          });
        }
      }
      await tx.loginAttempt.deleteMany({ where: { email: previousEmail } });
      await tx.passwordResetToken.deleteMany({ where: { userId: user.id } });
      await tx.membership.deleteMany({ where: { userId: user.id } });
      await tx.user.update({
        where: { id: user.id },
        data: {
          name: "Deleted account",
          email: `deleted-${user.id}@deleted.invalid`,
          passwordHash: retiredHash,
          sessionVersion: { increment: 1 },
        },
      });
    },
    { timeout: DELETE_TX_TIMEOUT_MS },
  );
}

export async function revokeSessions(actor: Actor, userId: string) {
  const adminRevoke = actor.userId !== userId;
  if (adminRevoke) assertCan(actor, "manage_members");
  await prisma.$transaction(async (tx) => {
    if (adminRevoke) await assertExclusiveCompany(tx, actor, userId);
    await tx.user.update({
      where: { id: userId },
      data: { sessionVersion: { increment: 1 } },
    });
    await audit(tx, actor, "revoke_sessions", "User", userId, {});
  });
}

export async function updateOrganization(actor: Actor, input: unknown) {
  assertCan(actor, "manage_org");
  const data = parseInput(orgSchema, input);
  const current = await prisma.organization.findUnique({ where: { id: actor.organizationId } });
  if (!current) throw new AppError("not_found");
  const licenseChanged =
    (data.cslbLicenseNumber ?? null) !== current.cslbLicenseNumber ||
    (data.cslbClassification ?? null) !== current.cslbClassification;
  const dirChanged = (data.dirRegistrationNumber ?? null) !== current.dirRegistrationNumber;
  const updated = await prisma.organization.update({
    where: { id: current.id },
    data: {
      name: data.name,
      legalName: data.legalName,
      dba: data.dba,
      mailingCity: data.mailingCity,
      mailingState: data.mailingState ? data.mailingState.toUpperCase() : null,
      cslbLicenseNumber: data.cslbLicenseNumber,
      cslbClassification: data.cslbClassification,
      dirRegistrationNumber: data.dirRegistrationNumber,
      regulatoryPackCode: data.regulatoryPackCode,
      ...(licenseChanged ? { cslbVerificationStatus: "VERIFICATION_REQUIRED" } : {}),
      ...(dirChanged ? { dirVerificationStatus: "VERIFICATION_REQUIRED" } : {}),
    },
  });
  await audit(prisma, actor, "update_organization", "Organization", updated.id, {
    licenseReset: licenseChanged,
    dirReset: dirChanged,
  });
  if (isConfiguredPack(updated.regulatoryPackCode)) {
    bindTenant(actor);
    const program = await tenantPrisma.iippProgram.findUnique({
      where: { organizationId: updated.id },
      include: { elements: true },
    });
    if (program && program.elements.every((element) => !element.citation)) {
      const citations = new Map<string, string>(iippElementsForPack(updated.regulatoryPackCode).map((element) => [element.key, element.citation]));
      for (const element of program.elements) {
        const citation = citations.get(element.key);
        if (citation) await tenantPrisma.iippElement.update({ where: { id: element.id }, data: { citation } });
      }
      await tenantPrisma.iippProgram.update({ where: { id: program.id }, data: { packCode: updated.regulatoryPackCode } });
    }
  }
  return updated;
}

export async function recordLicenseCheck(actor: Actor, input: unknown) {
  assertCan(actor, "manage_org");
  const data = parseInput(licenseCheckSchema, input);
  if (data.documentId) {
    const document = await prisma.safetyDocument.findFirst({
      where: { id: data.documentId, organizationId: actor.organizationId },
    });
    if (!document) throw new AppError("not_found");
  }
  return prisma.$transaction(async (tx) => {
    const check = await tx.licenseCheck.create({
      data: {
        organizationId: actor.organizationId,
        kind: data.kind,
        status: data.status,
        note: data.note,
        checkedAt: new Date(),
        recordedById: actor.userId,
        documentId: data.documentId,
      },
    });
    if (data.kind === "CSLB") {
      await tx.organization.update({
        where: { id: actor.organizationId },
        data: { cslbVerificationStatus: data.status },
      });
    } else {
      await tx.organization.update({
        where: { id: actor.organizationId },
        data: { dirVerificationStatus: data.status },
      });
    }
    await audit(tx, actor, "record_license_check", "LicenseCheck", check.id, {
      kind: data.kind,
      status: data.status,
    });
    return check;
  });
}

export async function listMembers(actor: Actor) {
  return prisma.membership.findMany({
    where: { organizationId: actor.organizationId },
    include: { user: { select: { id: true, name: true, email: true } } },
    orderBy: { createdAt: "asc" },
  });
}

export async function getOrganization(actor: Actor) {
  const organization = await prisma.organization.findUnique({ where: { id: actor.organizationId } });
  if (!organization) throw new AppError("not_found");
  const checks = await prisma.licenseCheck.findMany({
    where: { organizationId: actor.organizationId },
    orderBy: { checkedAt: "desc" },
    take: 8,
  });
  return { organization, checks };
}
