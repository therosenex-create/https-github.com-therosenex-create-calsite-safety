# CalSite transformation progress

Updated when a pull request is opened. Status is what was tested, not an estimate.

## Completed and tested

- **Phase 1 docs** — merged in PR 24. Inventory, schema, security findings, roles, design tokens, phased plan, and pricing.
- **PR 25** — cross-company account takeover blocked. Merged to `main` as `dc70cfb`. An invite for an email that already belongs to another company is refused (`shared_account`). Admin password set, admin reset links, and admin session revoke require every membership to be in the acting admin's company.
- **PR 26** — database tenant isolation and an append-only audit log. Merged to `main` as `b69e02c`. Production health on 12 Dec 2026 reported commit `b69e02c29c27`, `db: up`. Signed-out app routes redirect to sign-in. Under `calsite_app`, the existing contractor admin's company reads 1 project, 0 incidents, 1 meeting, and 2 inspections. The browser sign-in was not repeated: the production password was not available, and it was not reset.

- **PR 27** — kiosk and signature writes run as `calsite_app`. Merged to `main` as `d0e3e9f`. Production health on 12 Dec 2026 reported commit `d0e3e9f2e720`, `db: up`. Signed-out routes still redirect to sign-in. The same company still reads 1 project, 0 incidents, 1 meeting, and 2 inspections under `calsite_app`.

- **PR 28** — admin authenticator. Merged to `main` as `2510887`. Production health on 12 Dec 2026 reported commit `25108873996d`, `db: up`. Company admins who have not enrolled are sent to `/app/mfa`. Workers are not asked. The existing company has no authenticator row yet.

- **PR 29** — revocable category share grants. Merged to `main` as `b2a5fc7`. Production health on 12 Dec 2026 reported commit `b2a5fc717485`, `db: up`. Accepting a share starts with summary counts. Incident rows and narratives stay hidden until those categories are granted.

- **PR 30** — worker field navigation. Merged to `main` as `79620ec`. GitHub CI on that commit succeeded. At 22:43 UTC on 12 Dec 2026, production health still reported `b2a5fc717485` and `db: up`. The Netlify check suite was created at merge time and never updated, which is the same GitHub record the previous successful publish left behind. No migration was in progress on the production database. This pull request is the next production build, so publishing it also publishes the field navigation.

## In development

This pull request: field photo resize and a signed-in project code.

- A field photo is resized on the phone to a 1600 pixel longest edge and saved as JPEG at quality 0.7 before upload. Object storage stays off.
- If the phone is offline, the photo stays on the screen with a retry. It is not stored in a queue.
- `/go/{project}` asks a signed-out person to sign in. A signed-in person from another company gets not found.
- Worker-facing screens used by this change have English and Spanish, and a test fails when a key is missing.

- The checklist on an inspection is full width, with large controls, in English and Spanish.
- A worker can save checklist answers and attach a JPEG, PNG, or WEBP photo. The photo is a company document linked to that inspection, stored through the existing database adapter. Object storage stays off until its variables are set.
- A photo over 8 MB is refused and is not saved. Another company cannot download it.
- Workers still cannot create general company documents.

## Outstanding issues

- Password reset, login throttles, and Stripe webhooks use the table-owner connection.
- Files are plaintext bytea, 8 MB. Object storage fails closed.
- Legacy non-safety routes stay hidden. Their server actions still exist.
- Local test database role is a superuser, so it can still set `row_security` after `SET ROLE`. Production `calsite_owner` is not a superuser. `calsite_app` does not have `BYPASSRLS`.

## Security findings

| Id | Severity | Status |
| --- | --- | --- |
| S1 Cross-company password | Critical | Fixed in PR 25. Tested in `tests/cross-company-account.test.ts`. |
| S2 No database tenant isolation | High | Fixed for company queries in PR 26 and for kiosk and signature writes in PR 27. Owner-role bypass remains for sign-in and webhooks. |
| S3 No admin MFA | High | Fixed in PR 28 for company admins. Tested in `tests/mfa.test.ts`. |
| S4 Audit events are mutable | Medium | Fixed in PR 26. Update and delete raise `audit_events are append-only`. |
| S5 Plaintext file bytes, 8 MB cap | Medium | Open. Adapter planned. No new storage vendor. |
| S6 Check-then-update by id only | Low | Open. Writes still run under the tenant role, so a mismatched organization id fails the policy. |
| S7 Signature verify returns 200 for an unknown id | Low | Open. |
| S8 Legacy actions stay callable while pages are hidden | Medium | Open. |

## Database changes

Backup branch before the inspection-photo migration: `backup-2026-12-12-inspection-photos`, id `br-old-hall-bf90wv4p`, parent `br-proud-heart-bfif2lz1`. No compute endpoint. Not deleted.

Earlier backup before the share-grant migration: `backup-2026-12-12-share-grants`, id `br-small-king-bf81gol9`.

Earlier backups, not deleted: `backup-2026-12-12-admin-totp` `br-blue-base-bflqwy4q`, `backup-2026-12-12-kiosk-app-role` `br-flat-leaf-bfm7eqkp`, and `backup-2026-12-12-rls-audit` `br-fragrant-dust-bf7plb8m`.

Migrations in this pull request:

- `20261213100000_inspection_photos` — nullable `safety_documents.inspection_id`. Existing documents are unchanged.

PR 26 and PR 27 migrations already on production, including `20261213070000_kiosk_token_rls`:

- `20261213060000_tenant_rls_audit_append_only`
- `20261213061000_rls_published_solicitation_read`
- `20261213062000_rls_lock_and_share_assert`
- `20261213063000_rls_bidder_org_read`
- `20261213064000_rls_flag_catalog_change`
- `20261213065000_rls_closed_solicitation_and_plan_holders`
- `20261213066000_rls_break_policy_recursion`
- `20261213067000_rls_seal_bid_amounts` — other contractors cannot read a bid row. Names and the public count come from functions that return only those fields.

Additive only. No customer rows deleted or rewritten.

## Test results

Local on this branch: 23 files, 144 tests passed. Lint, typecheck, and `prisma migrate diff` passed. The new test covers a worker checklist save, an 8 MB refusal, a non-image refusal, and a second company that cannot download the file.

## Remaining work

Contractor and organization navigation, field app, passport, evidence PDFs, AI adapter, notifications, security documentation, and the marketing site. Phases 3 through 8 in `06-phased-plan.md`. Paid vendors stay behind env adapters.
