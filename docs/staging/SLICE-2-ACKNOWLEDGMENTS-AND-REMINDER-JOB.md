# Staging slice 2: worker acknowledgments and reminder job

This note is for staging review. It does not authorize a production publish, a Netlify setting change, a production database change, an authentication-provider change, a domain change, a billing change, or a host scheduler.

Branch: `cursor/fieldbrim-staging-slice-1007`. Draft PR only.

## What changed

### Worker acknowledgments

A signed-in worker can acknowledge:

- their own training record
- the current company IIPP
- the company code of safe practices, when that file exists

The phone flow is `/app/acknowledge` and `/app/acknowledge/[kind]/[id]`, in English and Spanish. Worker Today lists items still waiting for an acknowledgment. List buttons show the record title once. The type label appears only when it adds information, so a code of safe practices titled with that same name is not repeated. Spanish confirmation copy uses "Confirmo que leí este registro" rather than wording that reads as an accusation.

Each acknowledgment is an append-only `record_acknowledgments` row tied to the company, the worker, the signed-in user, the record id, and a version hash of that record. A second acknowledgment of the same version returns the existing row. A worker cannot acknowledge another worker's training or another company's records. Admins and safety managers can see who acknowledged on the training and IIPP pages.

This reuses the existing acknowledgment idea from tailgates: the signed-in person confirms for themselves, and the server stores the time. It does not rewrite Crew Sign.

### Reminder job

Existing reminder evaluation is unchanged. `GET` or `POST /api/jobs/reminders` evaluates reminders and the weekly summary for each open contractor company.

- The call is refused when `REMINDER_JOB_SECRET` is unset (`503 job_unconfigured`).
- When the secret is set, a missing or wrong credential is refused (`401 unauthorized`). The expected secret is `REMINDER_JOB_SECRET`, sent as `Authorization: Bearer <secret>` or `x-reminder-job-secret`.
- This secret was not added to production.
- Organization discovery uses the table-owner client, because row-level security hides every company except the one bound to the connection.
- Each company's evaluation then binds the tenant client and reuses `evaluateReminders` and `evaluateWeekly`.
- A second run in the same window does not add another delivery.

This slice does not enable a Netlify scheduled function, cron, or paid service.

## Why

Workers could not record that they received training or were informed of the current IIPP. Reminders ran only when a manager opened the reminders page.

## Migration

`prisma/migrations/20261224080000_record_acknowledgments`

Adds `record_acknowledgments` with tenant RLS, a uniqueness key for one acknowledgment per worker and record version, and an append-only trigger. The unique index uses Prisma's 63-character name `record_acknowledgments_organization_id_employee_id_kind_rec_key`. Apply it on this staging branch only. Do not apply it to production until the Owner approves a later release.

Migration evidence:

```sql
ALTER TABLE "record_acknowledgments" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_record_acknowledgments ON "record_acknowledgments"
  USING (organization_id = current_setting('app.organization_id', true))
  WITH CHECK (organization_id = current_setting('app.organization_id', true));
```

`FORCE ROW LEVEL SECURITY` is not added. The isolation pack inventories every RLS table, including `record_acknowledgments`, and checks cross-company SELECT and UPDATE-by-id under `calsite_app`.

## How the reminder job would be scheduled later

1. Set `REMINDER_JOB_SECRET` on the host. Do not put the secret in the repository.
2. After Owner approval, a host scheduler can call `POST /api/jobs/reminders` with `Authorization: Bearer <secret>` once a day.
3. Do not turn that scheduler on in production without Owner approval.
4. The reminders page still evaluates on visit, as before.

## Files affected

- `prisma/schema.prisma`
- `prisma/migrations/20261224080000_record_acknowledgments/migration.sql`
- `src/lib/services/acknowledgments.ts`
- `src/lib/services/reminder-job.ts`
- `src/app/api/jobs/reminders/route.ts`
- `src/app/app/acknowledge/page.tsx`
- `src/app/app/acknowledge/[kind]/[id]/page.tsx`
- `src/server/ack-actions.ts`
- `src/app/app/page.tsx`
- `src/app/app/training/[id]/page.tsx`
- `src/app/app/iipp/page.tsx`
- `src/lib/navigation.ts`
- `src/lib/i18n.ts`
- `tests/acknowledgments.test.ts`
- `tests/reminder-job.test.ts`
- `tests/owner-client-allowlist.test.ts`
- `tests/phase0-scope.test.ts`
- `tests/i18n-field.test.ts`
- `.env.example`
- `docs/staging/SLICE-2-ACKNOWLEDGMENTS-AND-REMINDER-JOB.md`

## Tests and results

Local run:

- `npm run lint` — pass
- `npm run typecheck` — pass
- `npm test` — 39 files, 173 tests, pass
- `npm run build` — pass
- `npm run test:e2e` — 35 Playwright tests, pass

## Out of scope

Check-in/check-out, billing, object storage, regulatory packs, Crew Sign rewrite, production migration, and a live host scheduler.

## Outstanding

- Production still needs Owner approval before this migration or the reminder job is applied or scheduled.
- Organization discovery for the job still uses the owner client. Evaluation after that uses the tenant client.
- Stored record titles stay in the language they were entered.
- The acknowledgment is an on-screen confirmation, not a drawn Crew Sign signature.
