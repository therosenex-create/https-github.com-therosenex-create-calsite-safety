# CalSite transformation progress

Updated when a pull request is opened. Status is what was tested, not an estimate.

## Completed and tested

- **Phase 1 docs** — merged in PR 24. Inventory, schema, security findings, roles, design tokens, phased plan, and pricing.
- **PR 25** — cross-company account takeover blocked. Merged to `main` as `dc70cfb`. An invite for an email that already belongs to another company is refused (`shared_account`). Admin password set, admin reset links, and admin session revoke require every membership to be in the acting admin's company.
- **PR 26** — database tenant isolation and an append-only audit log. Merged to `main` as `b69e02c`. Production health on 12 Dec 2026 reported commit `b69e02c29c27`, `db: up`. Signed-out app routes redirect to sign-in. Under `calsite_app`, the existing contractor admin's company reads 1 project, 0 incidents, 1 meeting, and 2 inspections. The browser sign-in was not repeated: the production password was not available, and it was not reset.

## In development

This pull request: kiosk and signature writes run as `calsite_app`.

- A presented kiosk token can read only that active link, and can read or insert attempt rows for that token.
- Signed-in signature and kiosk administration uses the company tenant, the same role as the rest of the company data.
- Admin TOTP is not in this pull request.

## Outstanding issues

- Password reset, login throttles, and Stripe webhooks use the table-owner connection.
- No admin MFA yet.
- Organization access is still one company-wide summary share, not a per-category grant. The database now refuses an agency role from selecting contractor incidents directly.
- Files are plaintext bytea, 8 MB. Object storage fails closed.
- Legacy non-safety routes stay hidden. Their server actions still exist.
- Local test database role is a superuser, so it can still set `row_security` after `SET ROLE`. Production `calsite_owner` is not a superuser. `calsite_app` does not have `BYPASSRLS`.

## Security findings

| Id | Severity | Status |
| --- | --- | --- |
| S1 Cross-company password | Critical | Fixed in PR 25. Tested in `tests/cross-company-account.test.ts`. |
| S2 No database tenant isolation | High | Fixed for company queries in PR 26, and for kiosk and signature writes in this pull request. Owner-role bypass remains for sign-in and webhooks. |
| S3 No admin MFA | High | Open. |
| S4 Audit events are mutable | Medium | Fixed in this pull request. Update and delete raise `audit_events are append-only`. |
| S5 Plaintext file bytes, 8 MB cap | Medium | Open. Adapter planned. No new storage vendor. |
| S6 Check-then-update by id only | Low | Open. Writes still run under the tenant role, so a mismatched organization id fails the policy. |
| S7 Signature verify returns 200 for an unknown id | Low | Open. |
| S8 Legacy actions stay callable while pages are hidden | Medium | Open. |

## Database changes

Backup branch before the kiosk migration: `backup-2026-12-12-kiosk-app-role`, id `br-flat-leaf-bfm7eqkp`, parent `br-proud-heart-bfif2lz1` (production `main`). No compute endpoint. Not deleted.

Earlier backup for PR 26: `backup-2026-12-12-rls-audit`, id `br-fragrant-dust-bf7plb8m`. Not deleted.

Migrations in this pull request:

- `20261213070000_kiosk_token_rls`

PR 26 migrations already on production:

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

Local on this branch: 21 files, 140 tests passed. Lint and typecheck passed. The new test shows another company cannot read a kiosk link, its signature events, or its attempt rows, while the presented token can.

## Remaining work

Admin TOTP, per-category share grants, contractor and organization navigation, field app, passport, evidence PDFs, AI adapter, notifications, security documentation, and the marketing site. Phases 2 through 8 in `06-phased-plan.md`. Paid vendors stay behind env adapters.
