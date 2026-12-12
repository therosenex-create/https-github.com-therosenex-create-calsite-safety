# CalSite transformation progress

Updated when a pull request is opened. Status is what was tested, not an estimate.

## Completed and tested

- **Phase 1 docs** — this pull request. Inventory, schema, security findings, roles, design tokens, phased plan, and pricing. No application behavior.
- **PR 25** — cross-company account takeover blocked. Merged to `main` as `dc70cfb`. An invite for an email that already belongs to another company is refused (`shared_account`). Admin password set, admin reset links, and admin session revoke require every membership to be in the acting admin's company. Production health on 12 Dec 2026 reported commit `dc70cfb5403a`, `db: up`.

## In development

This pull request: database tenant isolation and an append-only audit log.

- Company service queries run as the `calsite_app` role with `app.organization_id` set for that transaction. Row-level security hides other companies' rows.
- Another contractor cannot read a bid amount or note. Plan-holder names and the public count come from `plan_holder_names` and `plan_holder_count`. Tested in `tests/platform.test.ts`.
- The table-owner role used by migrations, sign-in, throttles, and webhooks still bypasses row-level security. Production's `calsite_owner` has `BYPASSRLS`, so the role switch is what enforces isolation.
- `audit_events` reject `UPDATE` and `DELETE`.
- A summary of a contractor is allowed only after `assert_active_share` confirms an active ComplianceShare. The summary is still counts, not narratives.
- Admin TOTP is not in this pull request.

## Outstanding issues

- Kiosk and signature writes still use the table-owner connection. The kiosk token is the credential. Moving those writes onto `calsite_app` is remaining work.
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
| S2 No database tenant isolation | High | Fixed in this pull request for company service queries. Tested in `tests/tenant-rls.test.ts`. Owner-role bypass remains for sign-in, kiosk, and webhooks. |
| S3 No admin MFA | High | Open. |
| S4 Audit events are mutable | Medium | Fixed in this pull request. Update and delete raise `audit_events are append-only`. |
| S5 Plaintext file bytes, 8 MB cap | Medium | Open. Adapter planned. No new storage vendor. |
| S6 Check-then-update by id only | Low | Open. Writes still run under the tenant role, so a mismatched organization id fails the policy. |
| S7 Signature verify returns 200 for an unknown id | Low | Open. |
| S8 Legacy actions stay callable while pages are hidden | Medium | Open. |

## Database changes

Backup branch before this migration: `backup-2026-12-12-rls-audit`, id `br-fragrant-dust-bf7plb8m`, parent `br-proud-heart-bfif2lz1` (production `main`). No compute endpoint. Not deleted.

Migrations:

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

Local on this branch: 21 files, 139 tests passed. Lint and typecheck passed after renaming the tenant helper to `bindTenant`.

## Remaining work

Admin TOTP, per-category share grants, contractor and organization navigation, field app, passport, evidence PDFs, AI adapter, notifications, security documentation, and the marketing site. Phases 2 through 8 in `06-phased-plan.md`. Paid vendors stay behind env adapters.
