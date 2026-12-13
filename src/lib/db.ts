import { AsyncLocalStorage } from "node:async_hooks";
import { Prisma, PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

const base = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = base;
}

/**
 * Table-owner client. Bypasses row-level security. Used for sign-in, signup,
 * webhooks, throttles, tests, and migrations. Company data paths use tenantPrisma.
 */
export const prisma = base;

type TenantScope = { organizationId: string; userId: string };

const tenantStore = new AsyncLocalStorage<TenantScope>();
const txStore = new AsyncLocalStorage<Prisma.TransactionClient>();

export function bindTenant(actor: { organizationId: string; userId: string }) {
  tenantStore.enterWith({ organizationId: actor.organizationId, userId: actor.userId });
}

/** A kiosk request presents a token before the company is known. The app role may read only that token's link and attempt rows. */
export function withKioskToken<T>(tokenHash: string, fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  return base.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.kiosk_token', ${tokenHash}, true)`;
    await tx.$executeRawUnsafe("SET LOCAL ROLE calsite_app");
    return txStore.run(tx, () => fn(tx));
  });
}

/** A passport request presents a token before the company is known. The app role may read only that token's passport and its marked items. */
export function withPassportToken<T>(tokenHash: string, fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  return base.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.passport_token', ${tokenHash}, true)`;
    await tx.$executeRawUnsafe("SET LOCAL ROLE calsite_app");
    return txStore.run(tx, () => fn(tx));
  });
}

async function applyTenant(tx: Prisma.TransactionClient, tenant: TenantScope) {
  await tx.$executeRaw`SELECT set_config('app.organization_id', ${tenant.organizationId}, true)`;
  await tx.$executeRaw`SELECT set_config('app.user_id', ${tenant.userId}, true)`;
  await tx.$executeRawUnsafe("SET LOCAL ROLE calsite_app");
}

function runTenantWith<T>(
  captured: TenantScope | undefined,
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
  options?: { timeout?: number; maxWait?: number; isolationLevel?: Prisma.TransactionIsolationLevel },
): Promise<T> {
  const existing = txStore.getStore();
  if (existing) return fn(existing);
  const tenant = captured ?? tenantStore.getStore();
  if (!tenant) throw new Error("tenant_required");
  return base.$transaction(async (tx) => {
    await applyTenant(tx, tenant);
    return txStore.run(tx, () => fn(tx));
  }, options);
}

function runTenant<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>, options?: { timeout?: number; maxWait?: number; isolationLevel?: Prisma.TransactionIsolationLevel }): Promise<T> {
  return runTenantWith(tenantStore.getStore(), fn, options);
}

function wrapDelegate(model: string) {
  const key = model;
  return new Proxy({} as Record<string, unknown>, {
    get(_target, prop) {
      if (typeof prop !== "string") return undefined;
      return (...args: unknown[]) => {
        const captured = tenantStore.getStore();
        let started: Promise<unknown> | undefined;
        const run = () => {
          if (!started) {
            started = runTenantWith(captured, (tx) => {
              const delegate = (tx as unknown as Record<string, Record<string, (...a: unknown[]) => Promise<unknown>>>)[key];
              const fn = delegate?.[prop];
              if (typeof fn !== "function") throw new Error(`tenant_required:${key}.${prop}`);
              return fn.apply(delegate, args);
            });
          }
          return started;
        };
        return {
          then: (onFulfilled?: (value: unknown) => unknown, onRejected?: (reason: unknown) => unknown) => run().then(onFulfilled, onRejected),
          catch: (onRejected?: (reason: unknown) => unknown) => run().catch(onRejected),
          finally: (onFinally?: () => void) => run().finally(onFinally),
        };
      };
    },
  });
}

function tenantTransaction(arg: unknown, options?: { timeout?: number; maxWait?: number; isolationLevel?: Prisma.TransactionIsolationLevel }) {
  return runTenant(async (tx) => {
    if (typeof arg === "function") return arg(tx);
    if (Array.isArray(arg)) {
      const results = [];
      for (const query of arg) results.push(await query);
      return results;
    }
    throw new Error("tenant_required");
  }, options);
}

export const tenantPrisma = new Proxy(base, {
  get(target, prop) {
    if (prop === "$transaction") return tenantTransaction;
    if (prop === "$queryRaw" || prop === "$executeRaw" || prop === "$queryRawUnsafe" || prop === "$executeRawUnsafe") {
      return (...args: unknown[]) => {
        const captured = tenantStore.getStore();
        let started: Promise<unknown> | undefined;
        const run = () => {
          if (!started) {
            started = runTenantWith(captured, (tx) =>
              (tx as unknown as Record<string, (...a: unknown[]) => Promise<unknown>>)[prop as string](...args),
            );
          }
          return started;
        };
        return {
          then: (onFulfilled?: (value: unknown) => unknown, onRejected?: (reason: unknown) => unknown) => run().then(onFulfilled, onRejected),
          catch: (onRejected?: (reason: unknown) => unknown) => run().catch(onRejected),
          finally: (onFinally?: () => void) => run().finally(onFinally),
        };
      };
    }
    const value = (target as unknown as Record<string | symbol, unknown>)[prop];
    if (value && typeof value === "object" && "findMany" in (value as object)) return wrapDelegate(String(prop));
    if (typeof value === "function") return (value as (...args: unknown[]) => unknown).bind(target);
    return value;
  },
}) as PrismaClient;

export type { Prisma };
