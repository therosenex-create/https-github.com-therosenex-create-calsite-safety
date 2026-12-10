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
} as const;

export type ThrottleBucket = keyof typeof THROTTLES;

const RETENTION_MS = 24 * 60 * 60 * 1000;

function keyFor(subject: string) {
  return sha256(subject.trim().toLowerCase() || "unknown");
}

export async function assertNotThrottled(bucket: ThrottleBucket, subject: string) {
  const { limit, windowMs } = THROTTLES[bucket];
  const count = await prisma.rateLimitEvent.count({
    where: { bucket, key: keyFor(subject), createdAt: { gte: new Date(Date.now() - windowMs) } },
  });
  if (count >= limit) {
    logServerEvent("throttled", { bucket });
    throw new AppError("rate_limited");
  }
}

/** Counts one event. About one call in fifty also prunes rows past the retention window. */
export async function recordThrottleEvent(bucket: ThrottleBucket, subject: string) {
  await prisma.rateLimitEvent.create({ data: { bucket, key: keyFor(subject) } });
  if (Math.random() < 0.02) await pruneThrottleEvents();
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
