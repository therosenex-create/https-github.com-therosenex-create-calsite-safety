# CalSite transformation progress

Updated when a pull request is opened. Status is what was tested, not an estimate.

## Completed and tested

- **Phase 1 docs** — merged in PR 24. Inventory, schema, security findings, roles, design tokens, phased plan, and pricing.
- **PR 25** — cross-company account takeover blocked. Merged to `main` as `dc70cfb`. An invite for an email that already belongs to another company is refused (`shared_account`). Admin password set, admin reset links, and admin session revoke require every membership to be in the acting admin's company.
- **PR 26** — database tenant isolation and an append-only audit log. Merged to `main` as `b69e02c`. Production health on 12 Dec 2026 reported commit `b69e02c29c27`, `db: up`. Signed-out app routes redirect to sign-in. Under `calsite_app`, the existing contractor admin's company reads 1 project, 0 incidents, 1 meeting, and 2 inspections. The browser sign-in was not repeated: the production password was not available, and it was not reset.

- **PR 27** — kiosk and signature writes run as `calsite_app`. Merged to `main` as `d0e3e9f`. Production health on 12 Dec 2026 reported commit `d0e3e9f2e720`, `db: up`. Signed-out routes still redirect to sign-in. The same company still reads 1 project, 0 incidents, 1 meeting, and 2 inspections under `calsite_app`.

## In development

This pull request: admin authenticator (TOTP).

- A company admin who has not turned it on is sent to `/app/mfa` before other app pages. The existing session stays. They enter a setup key into an authenticator app and confirm a 6-digit code. Recovery codes are shown once.
- After it is on, a new sign-in needs that code or a recovery code. Workers are not asked.
- Another company cannot read the secret. Sign-in still uses the table owner, because there is no session yet.
- No SMS vendor.

## Outstanding issues

- Password reset, login throttles, and Stripe webhooks use the table-owner connection.
- Organization access is still one company-wide summary share, not a per-category grant. The database now refuses an agency role from selecting contractor incidents directly.
- Files are plaintext bytea, 8 MB. Object storage fails closed.
- Legacy non-safety routes stay hidden. Their server actions still exist.
- Local test database role is a superuser, so it can still set `row_security` after `SET ROLE`. Production `calsite_owner` is not a superuser. `calsite_app` does not have `BYPASSRLS`.

## Security findings

| Id | Severity | Status |
| --- | --- | --- |
| S1 Cross-company password | Critical | Fixed in PR 25. Tested in `tests/cross-company-account.test.ts`. |
| S2 No database tenant isolation | High | Fixed for company queries in PR 26 and for kiosk and signature writes in PR 27. Owner-role bypass remains for sign-in and webhooks. |
| S3 No admin MFA | High | Fixed in this pull request for company admins. Tested in `tests/mfa.test.ts`. |
| S4 Audit events are mutable | Medium | Fixed in this pull request. Update and delete raise `audit_events are append-only`. |
| S5 Plaintext file bytes, 8 MB cap | Medium | Open. Adapter planned. No new storage vendor. |
| S6 Check-then-update by id only | Low | Open. Writes still run under the tenant role, so a mismatched organization id fails the policy. |
| S7 Signature verify returns 200 for an unknown id | Low | Open. |
| S8 Legacy actions stay callable while pages are hidden | Medium | Open. |

## Database changes

Backup branch before the authenticator migration: `backup-2026-12-12-admin-totp`, id `br-blue-base-bflqwy4q`, parent `br-proud-heart-bfif2lz1`. No compute endpoint. Not deleted.

Earlier backups, not deleted: `backup-2026-12-12-kiosk-app-role` `br-flat-leaf-bfm7eqkp`, and `backup-2026-12-12-rls-audit` `br-fragrant-dust-bf7plb8m`.

Migrations in this pull request:

- `20261213080000_admin_totp`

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

Local on this branch: 22 files, 142 tests passed. Lint and typecheck passed before the suite. `tests/mfa.test.ts` covers the code, the recovery code, and another company being unable to read the secret.

## Remaining work

Per-category share grants, contractor and organization navigation, field app, passport, evidence PDFs, AI adapter, notifications, security documentation, and the marketing site. Phases 2 through 8 in `06-phased-plan.md`. Paid vendors stay behind env adapters.
