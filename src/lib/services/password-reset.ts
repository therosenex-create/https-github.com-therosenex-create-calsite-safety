import { randomBytes } from "crypto";
import type { Actor } from "../actor";
import { assertCan } from "../authz";
import { prisma } from "../db";
import { AppError } from "../errors";
import { sha256 } from "../fingerprint";
import { logServerEvent } from "../log";
import { getMailer, type MailResult } from "../mailer";
import { hashPassword } from "../password";
import { forgotPasswordSchema, parseInput, passwordResetSchema } from "../validation";
import { audit } from "./common";

export const SELF_SERVICE_TTL_MINUTES = 60;
export const ADMIN_LINK_TTL_MINUTES = 24 * 60;
/** Self-service requests allowed per account per hour. Extra requests are ignored silently. */
export const SELF_SERVICE_HOURLY_LIMIT = 3;

function newToken() {
  const token = randomBytes(32).toString("base64url");
  return { token, tokenHash: sha256(token) };
}

export function resetLink(baseUrl: string, token: string) {
  return `${baseUrl}/reset-password?token=${encodeURIComponent(token)}`;
}

/**
 * Self-service request. The result never says whether the email has an account.
 * When baseUrl is null (no configured site URL in production) nothing is sent.
 */
export async function requestPasswordReset(input: unknown, baseUrl: string | null): Promise<{ mail: MailResult | null }> {
  const { email } = parseInput(forgotPasswordSchema, input);
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    logServerEvent("password_reset_unknown_email", {});
    return { mail: null };
  }
  const recent = await prisma.passwordResetToken.count({
    where: { userId: user.id, origin: "SELF_SERVICE", createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) } },
  });
  if (recent >= SELF_SERVICE_HOURLY_LIMIT) {
    logServerEvent("password_reset_limited", { userId: user.id });
    return { mail: null };
  }
  if (!baseUrl) {
    logServerEvent("password_reset_no_site_url", { userId: user.id });
    return { mail: null };
  }
  const { token, tokenHash } = newToken();
  await prisma.passwordResetToken.create({
    data: {
      userId: user.id,
      tokenHash,
      origin: "SELF_SERVICE",
      expiresAt: new Date(Date.now() + SELF_SERVICE_TTL_MINUTES * 60 * 1000),
    },
  });
  const mail = await getMailer().sendPasswordReset({
    to: user.email,
    name: user.name,
    link: resetLink(baseUrl, token),
    expiresMinutes: SELF_SERVICE_TTL_MINUTES,
  });
  logServerEvent("password_reset_requested", { userId: user.id, delivered: mail.delivered, provider: mail.provider });
  return { mail };
}

/** An admin creates a one-time link for a member and hands it over in person or by text. */
export async function createAdminResetLink(actor: Actor, userId: string, baseUrl: string) {
  assertCan(actor, "manage_members");
  const membership = await prisma.membership.findFirst({ where: { userId, organizationId: actor.organizationId } });
  if (!membership) throw new AppError("not_found");
  const { token, tokenHash } = newToken();
  const expiresAt = new Date(Date.now() + ADMIN_LINK_TTL_MINUTES * 60 * 1000);
  await prisma.passwordResetToken.create({
    data: { userId, tokenHash, origin: "ADMIN_LINK", createdById: actor.userId, expiresAt },
  });
  await audit(prisma, actor, "create_reset_link", "User", userId, { expiresAt: expiresAt.toISOString() });
  return { link: resetLink(baseUrl, token), expiresAt };
}

async function findUsableToken(token: string) {
  const record = await prisma.passwordResetToken.findUnique({ where: { tokenHash: sha256(token) } });
  if (!record || record.usedAt || record.expiresAt.getTime() <= Date.now()) return null;
  return record;
}

export async function isResetTokenUsable(token: string | undefined) {
  if (!token || token.length < 20 || token.length > 200) return false;
  return Boolean(await findUsableToken(token));
}

/** Sets the new password, ends every session for the user, and burns all open reset tokens. */
export async function resetPasswordWithToken(input: unknown) {
  const data = parseInput(passwordResetSchema, input);
  const record = await findUsableToken(data.token);
  if (!record) throw new AppError("reset_invalid");
  const passwordHash = await hashPassword(data.password);
  await prisma.$transaction(async (tx) => {
    const claimed = await tx.passwordResetToken.updateMany({
      where: { id: record.id, usedAt: null },
      data: { usedAt: new Date() },
    });
    if (claimed.count !== 1) throw new AppError("reset_invalid");
    await tx.passwordResetToken.updateMany({
      where: { userId: record.userId, usedAt: null },
      data: { usedAt: new Date() },
    });
    await tx.user.update({
      where: { id: record.userId },
      data: { passwordHash, sessionVersion: { increment: 1 } },
    });
    const memberships = await tx.membership.findMany({ where: { userId: record.userId } });
    for (const membership of memberships) {
      await tx.auditEvent.create({
        data: {
          organizationId: membership.organizationId,
          actorUserId: record.userId,
          actorRole: membership.role,
          action: "reset_password",
          entityType: "User",
          entityId: record.userId,
          metadata: { origin: record.origin },
        },
      });
    }
  });
  const user = await prisma.user.findUniqueOrThrow({ where: { id: record.userId } });
  return { email: user.email };
}
