import { randomBytes } from "crypto";
import type { Actor } from "../actor";
import { bindTenant, prisma, tenantPrisma } from "../db";
import { AppError } from "../errors";
import { sha256 } from "../fingerprint";
import { newTotpSecret, otpauthUrl, totpMatches } from "../totp";

function db(actor: Actor) {
  bindTenant(actor);
  return tenantPrisma;
}

function recoveryCode() {
  return base32ish(randomBytes(8));
}

function base32ish(bytes: Uint8Array) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return [...bytes].map((byte) => alphabet[byte % alphabet.length]).join("").slice(0, 10);
}

function hashesOf(codes: string[]) {
  return codes.map((code) => sha256(code));
}

async function isAdmin(userId: string) {
  const membership = await prisma.membership.findFirst({ where: { userId, role: "ADMIN" } });
  return Boolean(membership);
}

/** Sign-in check. Uses the table owner because the person has no session yet. */
export async function adminSignInTotp(userId: string, code: string | undefined) {
  if (!(await isAdmin(userId))) return "ok" as const;
  const row = await prisma.adminTotp.findUnique({ where: { userId } });
  if (!row?.enabledAt) return "ok" as const;
  const clean = (code ?? "").replace(/\s/g, "");
  if (totpMatches(row.secret, clean)) return "ok" as const;
  const digest = clean ? sha256(clean) : "";
  if (digest && row.recoveryHashes.includes(digest)) {
    await prisma.adminTotp.update({
      where: { userId },
      data: { recoveryHashes: row.recoveryHashes.filter((hash) => hash !== digest) },
    });
    return "ok" as const;
  }
  return clean ? ("invalid" as const) : ("required" as const);
}

export async function totpStatus(actor: Actor) {
  if (actor.role !== "ADMIN") return { required: false, enabled: false };
  const row = await db(actor).adminTotp.findUnique({ where: { userId: actor.userId }, select: { enabledAt: true } });
  return { required: true, enabled: Boolean(row?.enabledAt) };
}

export async function startTotp(actor: Actor) {
  if (actor.role !== "ADMIN") throw new AppError("forbidden");
  const existing = await db(actor).adminTotp.findUnique({ where: { userId: actor.userId } });
  if (existing?.enabledAt) throw new AppError("invalid_state");
  const secret = existing?.secret ?? newTotpSecret();
  if (!existing) {
    try {
      await db(actor).adminTotp.create({ data: { userId: actor.userId, secret } });
    } catch (error) {
      const raced = await db(actor).adminTotp.findUnique({ where: { userId: actor.userId } });
      if (!raced) throw error;
      return { secret: raced.secret, url: otpauthUrl(actor.email, raced.secret) };
    }
  }
  return { secret, url: otpauthUrl(actor.email, secret) };
}

export async function confirmTotp(actor: Actor, code: string) {
  if (actor.role !== "ADMIN") throw new AppError("forbidden");
  const row = await db(actor).adminTotp.findUnique({ where: { userId: actor.userId } });
  if (!row || row.enabledAt) throw new AppError("invalid_state");
  if (!totpMatches(row.secret, code)) throw new AppError("invalid_credentials");
  const recoveryCodes = Array.from({ length: 8 }, recoveryCode);
  await db(actor).adminTotp.update({
    where: { userId: actor.userId },
    data: { enabledAt: new Date(), recoveryHashes: hashesOf(recoveryCodes) },
  });
  return recoveryCodes;
}

export async function disableTotp(actor: Actor, code: string) {
  if (actor.role !== "ADMIN") throw new AppError("forbidden");
  const row = await db(actor).adminTotp.findUnique({ where: { userId: actor.userId } });
  if (!row?.enabledAt) throw new AppError("invalid_state");
  const gate = await adminSignInTotp(actor.userId, code);
  if (gate !== "ok") throw new AppError("invalid_credentials");
  await db(actor).adminTotp.delete({ where: { userId: actor.userId } });
}
