import { prisma } from "../db";
import { AppError } from "../errors";
import { sha256 } from "../fingerprint";
import { logServerEvent } from "../log";

/**
 * Database-backed throttle for anonymous endpoints, keyed by a hash of the client address.
 * It is per-database, not an edge filter: put a WAF or edge rate limit in front for volumetric abuse.
 */
export const THROTTLES = {
  sign_in_ip: { limit: 30, windowMs: 15 * 60 * 1000 },
  sign_up_ip: { limit: 5, windowMs: 60 * 60 * 1000 },
  password_reset_ip: { limit: 10, windowMs: 60 * 60 * 1000 },
  /** Wrong-password attempts on Delete sign-in, keyed by user id. */
  account_delete: { limit: 8, windowMs: 15 * 60 * 1000 },
  /** Public deletion-request form, keyed by client address. */
  deletion_request: { limit: 5, windowMs: 60 * 60 * 1000 },
} as const;

export type ThrottleBucket = keyof typeof THROTTLES;

const RETENTION_MS = 24 * 60 * 60 * 1000;

function keyFor(subject: string) {
  return sha256(subject.trim().toLowerCase() || "unknown");
}

function windowStart(bucket: ThrottleBucket) {
  return new Date(Date.now() - THROTTLES[bucket].windowMs);
}

/** Read-only check, for showing the lockout message early. Use consumeThrottle to enforce. */
export async function assertNotThrottled(bucket: ThrottleBucket, subject: string) {
  const count = await prisma.rateLimitEvent.count({
    where: { bucket, key: keyFor(subject), createdAt: { gte: windowStart(bucket) } },
  });
  if (count >= THROTTLES[bucket].limit) {
    logServerEvent("throttled", { bucket });
    throw new AppError("rate_limited");
  }
}

/**
 * Atomically checks the limit and reserves one slot. A transaction-scoped advisory lock on the
 * bucket and key serializes concurrent requests from the same address, so the cap holds under load.
 * Returns the reservation id; pass it to releaseThrottle when the attempt should not count
 * (for example, a successful sign-in).
 */
export async function consumeThrottle(bucket: ThrottleBucket, subject: string): Promise<string> {
  const key = keyFor(subject);
  const id = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM (SELECT pg_advisory_xact_lock(hashtext(${`${bucket}:${key}`}))) AS locked`;
    const count = await tx.rateLimitEvent.count({ where: { bucket, key, createdAt: { gte: windowStart(bucket) } } });
    if (count >= THROTTLES[bucket].limit) return null;
    const row = await tx.rateLimitEvent.create({ data: { bucket, key } });
    return row.id;
  });
  if (!id) {
    logServerEvent("throttled", { bucket });
    throw new AppError("rate_limited");
  }
  if (Math.random() < 0.02) await pruneThrottleEvents();
  return id;
}

export async function releaseThrottle(id: string) {
  await prisma.rateLimitEvent.deleteMany({ where: { id } });
}

export async function pruneThrottleEvents(now = Date.now()) {
  const before = new Date(now - RETENTION_MS);
  const [events, logins, kiosk] = await Promise.all([
    prisma.rateLimitEvent.deleteMany({ where: { createdAt: { lt: before } } }),
    prisma.loginAttempt.deleteMany({ where: { attemptedAt: { lt: before } } }),
    prisma.kioskAttempt.deleteMany({ where: { attemptedAt: { lt: before } } }),
  ]);
  return { events: events.count, logins: logins.count, kiosk: kiosk.count };
}
