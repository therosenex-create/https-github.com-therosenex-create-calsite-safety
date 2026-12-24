# Staging slice 3: jobsite check-in and check-out

This note is for staging review. It does not authorize a production publish, a Netlify setting change, a production database change, an authentication-provider change, a domain change, a billing change, or a host scheduler.

Branch: `cursor/fieldbrim-staging-slice-1007`. Draft PR only.

## Design

A signed-in worker records arrival on one company project, then records departure. The arrival is a tenant row, not a Crew Sign event.

- Worker phone path: `/app/check-in`, also linked from worker Today.
- Large check-in and check-out buttons, English and Spanish.
- One open check-in per worker. A second check-in is refused until check-out.
- A worker can check in only to a non-archived project in their own company.
- A worker sees only their own arrivals. Admins and safety managers see who is currently checked in for their company.
- Location is optional. The existing GPS control can store a point if the worker taps it. Check-in and check-out succeed with no location and do not require a new permission flow.
- The table enables row-level security with a tenant policy. `FORCE ROW LEVEL SECURITY` is not added.

## What changed

- Migration `20261224090000_jobsite_arrivals` adds `jobsite_arrivals` with tenant RLS and a partial unique index so one worker cannot have two open check-ins.
- Worker check-in and check-out, manager on-site list, and isolation coverage for the new table.
- Spanish acknowledgment detail uses the Spanish type heading when the stored title is the English type name. Stored customer titles and descriptions are unchanged.

## Why

The Owner directive asked for quick check-in and check-out on ordinary phones. The earlier review found no such feature.

## Migration

`prisma/migrations/20261224090000_jobsite_arrivals`

Apply it on this staging branch and local databases only. Do not apply it to production until the Owner approves a later release.

```sql
ALTER TABLE "jobsite_arrivals" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_jobsite_arrivals ON "jobsite_arrivals"
  USING (organization_id = current_setting('app.organization_id', true))
  WITH CHECK (organization_id = current_setting('app.organization_id', true));
```

## Tests and results

Local run:

- `npm run lint` — pass
- `npm run typecheck` — pass
- `npm test` — 40 files, 175 tests, pass
- `npm run build` — pass
- `npm run test:e2e` — 35 Playwright tests, pass

## Out of scope

Crew Sign rewrite, tenant Prisma client rewrite, billing, object storage, regulatory packs, production migration, cron, and a host scheduler.

## Outstanding

- Production still needs Owner approval before this migration is applied.
- Location stays optional and is never required to complete check-in or check-out.
