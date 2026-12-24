# Staging slice 1: isolation regression pack and worker phone path

This note is for staging review. It does not authorize a production publish, a Netlify setting change, a production database change, an authentication-provider change, a domain change, or a billing change.

Base: production `main` at `f9d2a58f4a96`.

## What changed

### Isolation regression pack

- `tests/tenant-isolation-pack.test.ts` seeds a row on every row-level-security table for company Alpha, then signs in as company Beta under `calsite_app`.
- For each table the test checks:
  - Beta cannot select Alpha's row by id.
  - After the owner client looks up Alpha's id, Beta's update-by-id changes zero rows.
  - Deny-all operational tables stay unreadable to the app role.
- The same test asserts that `FORCE ROW LEVEL SECURITY` is still off on every public table. This slice does not add `FORCE ROW LEVEL SECURITY`.
- `tests/owner-client-allowlist.test.ts` inventories owner-client query sites in `src/` and fails if a new file or a new query appears outside the frozen allowlist.

The table-owner client still bypasses row-level security. That is the current production design: sign-in, billing, catalog reads, consent-gated monitoring, account administration, throttles, and password reset use the owner client. Company pages continue to use `tenantPrisma`, which sets `calsite_app` and `app.organization_id`.

No isolation bug that leaked another company's safety record was found in this pack. No schema change and no production RLS change were made.

### Worker phone path

- A signed-in worker opening Today now sees a short action list: open a tailgate to acknowledge, open an inspection to finish, and report an incident.
- The manager, admin, and agency Today dashboards are unchanged.
- On small screens the tailgate log shows stacked cards. The wide table remains on medium and larger screens.
- The worker acknowledge button and the worker incident submit button are larger, closer to the kiosk tap size. Kiosk pages were not rewritten.
- Leftover English meeting strings (`Code:`, `void`, `flagged`, paper-original note, language option names, and stored method tokens) now go through the English/Spanish table.

### Demo seed

- The existing demonstration tailgate is marked `TAILGATE` so the tailgate log can list it.
- A second scheduled demonstration tailgate gives the worker Today list an open acknowledgment. Demonstration data only.

## Why

Cross-company tests already covered several records, but they did not walk every tenant table for select and update-by-id under `calsite_app`. Workers were sharing the manager work-queue dashboard, and the tailgate log was a wide table on a phone. Some meeting labels stayed English when the rest of the screen was Spanish.

## Files affected

- `tests/tenant-fixture.ts`
- `tests/tenant-isolation-pack.test.ts`
- `tests/owner-client-allowlist.test.ts`
- `tests/worker-today.test.ts`
- `src/lib/services/work.ts`
- `src/app/app/page.tsx`
- `src/app/app/tailgates/page.tsx`
- `src/app/app/meetings/page.tsx`
- `src/app/app/meetings/[id]/page.tsx`
- `src/app/app/meetings/[id]/print/page.tsx`
- `src/app/app/incidents/page.tsx`
- `src/app/globals.css`
- `src/lib/i18n.ts`
- `prisma/seed.ts`
- `docs/staging/SLICE-1-ISOLATION-AND-WORKER-PHONE.md`

## Tests and results

Local run against Postgres 16, Node 22:

- `npm run lint` — pass
- `npm run typecheck` — pass
- `npm test` — 37 files, 168 tests, pass
- `npm run build` — pass
- `npm run test:e2e` — 35 Playwright tests, pass on the second run. The first run failed one Pixel 7 MFA enrollment assertion (`Save these recovery codes`); that path was not changed in this slice, and the retry passed.

## Out of scope

Check-in/check-out, worker document upload, training acknowledgment, reminder scheduling, regulatory packs, billing, Crew Sign rewrite, tenant Prisma client rewrite, safety-record service rewrite, `FORCE ROW LEVEL SECURITY`, production, Netlify settings, domains, and authentication providers.

## Outstanding

- Owner-client paths still bypass RLS. The allowlist freezes the current sites; it does not move those queries onto `tenantPrisma`.
- `accounts.ts` still uses the owner client for organization settings, member lists, and license checks, with `organizationId` filters in application code.
- Billing capacity counts and consent-gated monitoring summaries still use the owner client.
- Open solicitations remain readable across companies by existing RLS policy. The pack stores solicitations as `DRAFT` so the private-row check stays meaningful. Update-by-id is still denied.
- Catalog tables have no RLS. They are shared reference data.
- Stored record text, such as a project name or a meeting title entered in English, is not auto-translated.
- Check-in/check-out, worker uploads, training acknowledgment, reminders, regulatory packs, and billing stay for a later slice.
