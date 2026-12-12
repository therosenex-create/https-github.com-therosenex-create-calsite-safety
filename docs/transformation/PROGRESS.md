# CalSite transformation progress

Updated when a pull request is opened. Status is what was tested, not an estimate.

## Completed and tested

- **Phase 1 docs** — this pull request. Inventory, schema, security findings, roles, design tokens, phased plan, and pricing. No application behavior.
- **PR 25** — cross-company account takeover blocked. Merged to `main` as `dc70cfb`. An invite for an email that already belongs to another company is refused (`shared_account`). Admin password set, admin reset links, and admin session revoke require every membership to be in the acting admin's company. Production health on 12 Dec 2026 reported commit `dc70cfb5403a`, `db: up`.

## In development

Phase 2 security: database tenant isolation, append-only `audit_events`, and admin TOTP. Not started in this pull request.

## Outstanding issues

- No row-level security. The application database role can read every tenant if a query omits `organizationId`.
- `audit_events` can be updated or deleted.
- No admin MFA.
- Organization access is one company-wide summary share, not a per-category grant.
- Files are plaintext bytea, 8 MB. Object storage fails closed.
- Legacy non-safety routes stay hidden. Their server actions still exist.
- Solicitations UI is hidden with that flag, so an agency cannot start a share from a solicitation screen.

## Security findings

| Id | Severity | Status |
| --- | --- | --- |
| S1 Cross-company password | Critical | Fixed in PR 25. Tested in `tests/cross-company-account.test.ts`. |
| S2 No database tenant isolation | High | Open. |
| S3 No admin MFA | High | Open. |
| S4 Audit events are mutable | Medium | Open. |
| S5 Plaintext file bytes, 8 MB cap | Medium | Open. Adapter planned. No new storage vendor. |
| S6 Check-then-update by id only | Low | Open. |
| S7 Signature verify returns 200 for an unknown id | Low | Open. |
| S8 Legacy actions stay callable while pages are hidden | Medium | Open. |

## Database changes

None in this pull request. PR 25 had no migration.

## Test results

PR 25, local and CI: 20 files, 138 tests passed. Lint and typecheck passed. This docs pull request does not change those tests.

## Remaining work

Phases 2 through 8 in `06-phased-plan.md`, with database isolation, append-only audit, and admin TOTP moved to the front of Phase 2. Marketing copy waits until the feature is live. Paid vendors stay behind env adapters until the Owner accepts the cost.
