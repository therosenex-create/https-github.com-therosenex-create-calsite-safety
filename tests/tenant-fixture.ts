import { loadRegulatoryCatalog } from "../prisma/load-catalog";
import { prisma } from "../src/lib/db";

export type TenantIds = {
  organizationId: string;
  userId: string;
  rows: Record<string, string>;
};

type Column = {
  table: string;
  column: string;
  typ: string;
  notNull: boolean;
  def: string | null;
};

type ForeignKey = {
  table: string;
  column: string;
  foreignTable: string;
  foreignColumn: string;
};

const SKIP_TABLES = new Set(["_prisma_migrations"]);

function ident(name: string) {
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) throw new Error(`unsafe identifier ${name}`);
  return `"${name}"`;
}

function cuid(prefix: string) {
  return `${prefix}${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`.slice(0, 24);
}

async function rlsTables() {
  const rows = await prisma.$queryRaw<Array<{ table: string }>>`
    SELECT c.relname AS table
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relrowsecurity
    ORDER BY 1
  `;
  return rows.map((row) => row.table).filter((table) => !SKIP_TABLES.has(table));
}

async function columnsFor(table: string): Promise<Column[]> {
  return prisma.$queryRaw<Column[]>`
    SELECT c.relname AS table, a.attname AS column, pg_catalog.format_type(a.atttypid, a.atttypmod) AS typ,
           a.attnotnull AS "notNull", pg_get_expr(ad.adbin, ad.adrelid) AS def
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_attribute a ON a.attrelid = c.oid
    LEFT JOIN pg_attrdef ad ON ad.adrelid = c.oid AND ad.adnum = a.attnum
    WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relname = ${table}
      AND a.attnum > 0 AND NOT a.attisdropped
    ORDER BY a.attnum
  `;
}

async function foreignKeys(): Promise<ForeignKey[]> {
  return prisma.$queryRaw<ForeignKey[]>`
    SELECT tc.table_name AS table, kcu.column_name AS column,
           ccu.table_name AS "foreignTable", ccu.column_name AS "foreignColumn"
    FROM information_schema.table_constraints tc
    JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
    JOIN information_schema.constraint_column_usage ccu ON ccu.constraint_name = tc.constraint_name
    WHERE tc.constraint_type = 'FOREIGN KEY' AND tc.table_schema = 'public'
  `;
}

async function primaryKey(table: string): Promise<string> {
  const rows = await prisma.$queryRaw<Array<{ column: string }>>`
    SELECT a.attname AS column
    FROM pg_index i
    JOIN pg_class c ON c.oid = i.indrelid
    JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum = ANY (i.indkey)
    WHERE c.relname = ${table} AND i.indisprimary
    ORDER BY a.attnum
  `;
  if (rows.length !== 1) throw new Error(`expected single-column primary key on ${table}`);
  return rows[0]!.column;
}

async function enumLabel(typ: string) {
  const name = typ.replaceAll('"', "");
  const rows = await prisma.$queryRaw<Array<{ label: string }>>`
    SELECT e.enumlabel AS label
    FROM pg_type t
    JOIN pg_enum e ON e.enumtypid = t.oid
    WHERE t.typname = ${name}
    ORDER BY e.enumsortorder
    LIMIT 1
  `;
  if (!rows[0]) throw new Error(`no enum labels for ${typ}`);
  return rows[0].label;
}

async function ensureCatalog() {
  const existing = await prisma.$queryRaw<Array<{ id: string }>>`SELECT id FROM regulatory_requirements LIMIT 1`;
  if (existing[0]) return existing[0].id;
  await loadRegulatoryCatalog(prisma);
  const loaded = await prisma.$queryRaw<Array<{ id: string }>>`SELECT id FROM regulatory_requirements LIMIT 1`;
  if (!loaded[0]) throw new Error("catalog requirement missing after load");
  return loaded[0].id;
}

function sqlLiteral(value: unknown, typ: string) {
  if (value === null) return "NULL";
  if (typ.endsWith("[]")) {
    const items = Array.isArray(value) ? value : [];
    if (items.length === 0) return `'{}'::${typ}`;
    return `ARRAY[${items.map((item) => `'${String(item).replaceAll("'", "''")}'`).join(",")}]::${typ}`;
  }
  if (typ === "boolean") return value ? "TRUE" : "FALSE";
  if (typ.includes("int") || typ.includes("double") || typ.includes("numeric") || typ.includes("real")) return String(value);
  if (typ === "bytea") return `'\\x${Buffer.from(String(value)).toString("hex")}'::bytea`;
  if (typ === "jsonb") return `'${JSON.stringify(value).replaceAll("'", "''")}'::jsonb`;
  if (typ.startsWith("timestamp") || typ === "date") return `'${String(value)}'`;
  if (typ.startsWith('"') || /^[A-Z]/.test(typ)) return `'${String(value).replaceAll("'", "''")}'::${typ.startsWith('"') ? typ : `"${typ}"`}`;
  return `'${String(value).replaceAll("'", "''")}'`;
}

async function valueFor(
  table: string,
  column: Column,
  fk: ForeignKey | undefined,
  ids: TenantIds,
  marker: string,
  catalogRequirementId: string,
): Promise<unknown> {
  if (column.column === "organization_id" || column.column === "contractor_org_id") return ids.organizationId;
  if (column.column === "agency_org_id") return ids.rows.agencyOrgId ?? ids.organizationId;
  if (column.column === "user_id" || column.column.endsWith("_user_id") || column.column.endsWith("_by_id") || column.column === "created_by_id" || column.column === "recorded_by_id" || column.column === "requested_by_id" || column.column === "reviewer_user_id" || column.column === "enrolled_by_user_id" || column.column === "actor_user_id" || column.column === "voided_by_user_id") {
    return ids.userId;
  }
  if (fk) {
    if (fk.foreignTable === "organizations") return ids.organizationId;
    if (fk.foreignTable === "users") return ids.userId;
    if (fk.foreignTable === "regulatory_requirements") return catalogRequirementId;
    const parent = ids.rows[fk.foreignTable];
    if (!parent) throw new Error(`missing parent ${fk.foreignTable} for ${table}.${column.column}`);
    return parent;
  }
  if (column.column === "id") return cuid(marker.slice(0, 4));
  if (column.typ.startsWith('"') || /^[A-Z][A-Za-z]+$/.test(column.typ)) return enumLabel(column.typ);
  if (column.typ === "boolean") return false;
  if (column.typ.includes("int") || column.typ.includes("double") || column.typ.includes("numeric")) return 1;
  if (column.typ.startsWith("timestamp") || column.typ === "date") return "2026-11-02 08:00:00";
  if (column.typ === "jsonb") return { marker };
  if (column.typ === "bytea") return marker;
  if (column.typ.endsWith("[]")) return [];
  if (column.column.includes("email")) return `${marker}@example.test`;
  if (column.column.includes("hash") || column.column.includes("token")) return `${marker}-${column.column}-${cuid("h")}`;
  if (column.column === "slug") return `${marker}-${cuid("s")}`.toLowerCase();
  return `${marker}-${column.column}`;
}

async function existingId(table: string, organizationId: string, userId: string) {
  const cols = await columnsFor(table);
  const pk = await primaryKey(table);
  if (cols.some((col) => col.column === "organization_id")) {
    const rows = await prisma.$queryRawUnsafe<Array<{ id: string }>>(
      `SELECT ${ident(pk)} AS id FROM ${ident(table)} WHERE organization_id = $1 LIMIT 1`,
      organizationId,
    );
    return rows[0]?.id ?? null;
  }
  if (table === "organizations") return organizationId;
  if (table === "users") return userId;
  if (table === "memberships") {
    const rows = await prisma.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM memberships WHERE organization_id = ${organizationId} AND user_id = ${userId} LIMIT 1
    `;
    return rows[0]?.id ?? null;
  }
  if (table === "iipp_elements") {
    const rows = await prisma.$queryRaw<Array<{ id: string }>>`
      SELECT e.id FROM iipp_elements e
      JOIN iipp_programs p ON p.id = e.program_id
      WHERE p.organization_id = ${organizationId}
      LIMIT 1
    `;
    return rows[0]?.id ?? null;
  }
  if (table === "admin_totp") {
    const rows = await prisma.$queryRaw<Array<{ id: string }>>`SELECT user_id AS id FROM admin_totp WHERE user_id = ${userId} LIMIT 1`;
    return rows[0]?.id ?? null;
  }
  if (table === "share_grants") {
    const rows = await prisma.$queryRaw<Array<{ id: string }>>`
      SELECT g.id FROM share_grants g
      JOIN compliance_shares s ON s.id = g.compliance_share_id
      WHERE s.contractor_org_id = ${organizationId} OR s.agency_org_id = ${organizationId}
      LIMIT 1
    `;
    return rows[0]?.id ?? null;
  }
  return null;
}

export async function listTenantTables() {
  return rlsTables();
}

export async function tablePrimaryKey(table: string) {
  return primaryKey(table);
}

export async function seedTenantRows(ids: TenantIds, marker: string, agencyOrgId?: string) {
  const catalogRequirementId = await ensureCatalog();
  const tables = await rlsTables();
  const fks = await foreignKeys();
  const remaining = new Set(tables);
  if (agencyOrgId) ids.rows.agencyOrgId = agencyOrgId;

  for (const table of ["organizations", "users", "memberships", "iipp_programs", "iipp_elements", "subscriptions"]) {
    const id = await existingId(table, ids.organizationId, ids.userId);
    if (id) {
      ids.rows[table] = id;
      remaining.delete(table);
    }
  }

  let guard = 0;
  while (remaining.size > 0 && guard < 20) {
    guard += 1;
    let progressed = false;
    for (const table of [...remaining]) {
      const already = await existingId(table, ids.organizationId, ids.userId);
      if (already) {
        ids.rows[table] = already;
        remaining.delete(table);
        progressed = true;
        continue;
      }
      const cols = await columnsFor(table);
      const tableFks = fks.filter((fk) => fk.table === table);
      const missingParent = tableFks.some((fk) => {
        if (["organizations", "users", "regulatory_requirements", "agencies", "jurisdictions", "regulatory_sources"].includes(fk.foreignTable)) {
          return false;
        }
        const col = cols.find((item) => item.column === fk.column);
        if (col && !col.notNull) return false;
        return !ids.rows[fk.foreignTable];
      });
      if (missingParent) continue;

      const insertCols: string[] = [];
      const insertVals: string[] = [];
      for (const column of cols) {
        const fk = tableFks.find((item) => item.column === column.column);
        const required = column.notNull && !column.def;
        const force =
          column.column === "id" ||
          column.column === "organization_id" ||
          column.column === "user_id" ||
          Boolean(fk && column.notNull);
        if (!required && !force) continue;
        if (column.column === "agency_org_id" && agencyOrgId) {
          insertCols.push(ident(column.column));
          insertVals.push(sqlLiteral(agencyOrgId, column.typ));
          continue;
        }
        if (table === "solicitations" && column.column === "status") {
          insertCols.push(ident(column.column));
          insertVals.push(`'DRAFT'::"SolicitationStatus"`);
          continue;
        }
        const value = await valueFor(table, column, fk, ids, marker, catalogRequirementId);
        insertCols.push(ident(column.column));
        insertVals.push(sqlLiteral(value, column.typ));
      }
      const pk = await primaryKey(table);
      try {
        const inserted = await prisma.$queryRawUnsafe<Array<{ id: string }>>(
          `INSERT INTO ${ident(table)} (${insertCols.join(",")}) VALUES (${insertVals.join(",")}) RETURNING ${ident(pk)} AS id`,
        );
        ids.rows[table] = inserted[0]!.id;
        remaining.delete(table);
        progressed = true;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (guard >= 19) throw new Error(`insert ${table} failed: ${message}`);
      }
    }
    if (!progressed) {
      throw new Error(`could not seed tenant tables: ${[...remaining].join(", ")}`);
    }
  }
  return ids;
}

export async function lookupAsOwner(table: string, id: string) {
  const pk = await primaryKey(table);
  const rows = await prisma.$queryRawUnsafe<Array<{ id: string }>>(
    `SELECT ${ident(pk)} AS id FROM ${ident(table)} WHERE ${ident(pk)} = $1`,
    id,
  );
  return rows[0]?.id ?? null;
}
