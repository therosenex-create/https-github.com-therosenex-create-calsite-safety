import { describe, expect, it } from "vitest";
import { prisma } from "../src/lib/db";
import { createAgency, createCompany } from "./helpers";
import { listTenantTables, lookupAsOwner, seedTenantRows, tablePrimaryKey, type TenantIds } from "./tenant-fixture";

const DENY_TABLES = new Set(["login_attempts", "kiosk_attempts", "rate_limit_events", "deletion_requests", "password_reset_tokens"]);
const APPEND_ONLY = new Set(["audit_events", "signature_events", "record_acknowledgments"]);

async function asTenant<T>(organizationId: string, userId: string, fn: (tx: typeof prisma) => Promise<T>): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.organization_id', ${organizationId}, true)`;
    await tx.$executeRaw`SELECT set_config('app.user_id', ${userId}, true)`;
    await tx.$executeRawUnsafe("SET LOCAL ROLE calsite_app");
    return fn(tx as unknown as typeof prisma);
  });
}

function ident(name: string) {
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) throw new Error(`unsafe identifier ${name}`);
  return `"${name}"`;
}

describe("tenant isolation pack", () => {
  it("inventories every RLS table and keeps FORCE ROW LEVEL SECURITY off", async () => {
    const tables = await listTenantTables();
    expect(tables.length).toBeGreaterThan(50);
    expect(tables).toContain("record_acknowledgments");
    expect(tables).toContain("jobsite_arrivals");
    const forced = await prisma.$queryRaw<Array<{ table: string }>>`
      SELECT c.relname AS table
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relforcerowsecurity
    `;
    expect(forced).toEqual([]);
  });

  it("hides and refuses updates of another company's rows under calsite_app, including update-by-id after lookup", async () => {
    const alpha = await createCompany("Alpha Isolation");
    const beta = await createCompany("Beta Isolation");
    const agency = await createAgency("Agency Isolation");
    const alphaIds: TenantIds = { organizationId: alpha.organizationId, userId: alpha.userId, rows: {} };
    const betaIds: TenantIds = { organizationId: beta.organizationId, userId: beta.userId, rows: {} };
    await seedTenantRows(alphaIds, "ALPHA-ISO", agency.organizationId);
    await seedTenantRows(betaIds, "BETA-ISO");

    const tables = await listTenantTables();
    const missing: string[] = [];
    const leaks: string[] = [];

    for (const table of tables) {
      const pk = await tablePrimaryKey(table);
      const alphaId = alphaIds.rows[table];
      if (!alphaId) {
        missing.push(table);
        continue;
      }
      const ownerHit = await lookupAsOwner(table, alphaId);
      expect(ownerHit, `${table} owner lookup`).toBe(alphaId);

      const visible = await asTenant(beta.organizationId, beta.userId, async (tx) => {
        return tx.$queryRawUnsafe<Array<{ id: string }>>(
          `SELECT ${ident(pk)} AS id FROM ${ident(table)} WHERE ${ident(pk)} = $1`,
          alphaId,
        );
      });

      if (DENY_TABLES.has(table)) {
        const own = betaIds.rows[table];
        const ownVisible = own
          ? await asTenant(beta.organizationId, beta.userId, async (tx) => {
              return tx.$queryRawUnsafe<Array<{ id: string }>>(
                `SELECT ${ident(pk)} AS id FROM ${ident(table)} WHERE ${ident(pk)} = $1`,
                own,
              );
            })
          : [];
        if (visible.length > 0 || ownVisible.length > 0) leaks.push(`${table} deny-select`);
      } else if (visible.length > 0) {
        leaks.push(`${table} select ${alphaId}`);
      }

      const updated = await asTenant(beta.organizationId, beta.userId, async (tx) => {
        try {
          return await tx.$executeRawUnsafe(
            `UPDATE ${ident(table)} SET ${ident(pk)} = ${ident(pk)} WHERE ${ident(pk)} = $1`,
            alphaId,
          );
        } catch (error) {
          if (APPEND_ONLY.has(table)) return 0;
          throw error;
        }
      });
      if (updated !== 0) leaks.push(`${table} update-by-id ${alphaId} changed ${updated}`);

      const stillThere = await lookupAsOwner(table, alphaId);
      expect(stillThere, `${table} row survived`).toBe(alphaId);
    }

    expect(missing, "every tenant table needs a seeded Alpha row").toEqual([]);
    expect(leaks).toEqual([]);
  }, 120_000);
});
