# CalSite transformation — Phase 1 executive summary

Historical audit. The user-facing product name is now FieldBrim (`fieldbrim.com`). This file keeps the name used at the time of the audit.

Commit audited: `a3cef2bbb546` (PR 23 merged). This pass changed no application behavior, did not migrate production, and did not touch Netlify or Stripe. Evidence is from the repo at that commit, the existing Vitest suite, and a local Postgres 16 database loaded only with synthetic companies.

## What is already true

CalSite is a multi-tenant Next.js app with two organization kinds, `CONTRACTOR` and `AGENCY`. Contractors already keep projects, people, tailgates, training, inspections, findings, corrective actions, incidents, files, an IIPP vault, evidence packets, and an admin audit list. Agencies already see a consent-based summary through `ComplianceShare`. They do not receive contractor rows automatically. The Phase 0 flag `LEGACY_NON_SAFETY_FEATURES` defaults off and, in this run, returned 404 for bids, opportunities, solicitations, public works, contracts, licensing, permits, jurisdictions, and local rules.

The product is not yet the two-portal system in the Owner's order. Navigation is a short primary bar plus a "more" list. Roles are only admin, safety manager, and worker. There is no field shell, no offline capture, no notification engine, no per-record share grant, no project safety passport, and no AI safety assistant. Bid-desk AI exists in code and is behind the legacy flag.

## Top 10 findings

1. **Critical — a password set by one company opened another company's workspace.** Inviting an email that already has a user attaches that user. `adminSetPassword` and the admin reset link then change that user's single global password. Signing in with the new password landed on the oldest membership, which was the first company. The HTTP session rendered that company's project. Details and the fix are in [03-security-findings.md](03-security-findings.md).
2. **High — tenant isolation is application code only.** All 73 public tables have row-level security off. The only immutability trigger is on `signature_events`. An unscoped query with the app's database role returned the other company's incident text. Record routes and file downloads did not.
3. **High — there is no MFA.** Sign-in is email and password. Sessions are 12-hour JWTs.
4. **Record-level reads and writes between companies were blocked.** A second contractor and an agency, using the other company's ids, got `not_found` from services and 404 or a redirect from HTTP. After the contractor accepted a share, the agency page showed the company name and counts, not the incident narrative or the file bytes.
5. **Workers do not see another worker's incident.** Service call returned `not_found`. The taken-over worker's HTTP session got 404 on the admin's incident and still saw the company project list.
6. **Agency solicitations are hidden in the default product.** `/app/solicitations` returned 404 with the legacy flag off, including for an agency admin. Contractor monitoring at `/app/contractors` still rendered.
7. **Files sit in Postgres, capped at 8 MB.** `DOCUMENT_STORAGE=object` fails closed and does not upload. Photo-heavy field capture needs a storage decision.
8. **The audit log is not append-only.** Admins can read the latest 100 events and the UI says they cannot edit them. The database allows `UPDATE` and `DELETE` on `audit_events`. `signature_events` is the table that actually rejects both.
9. **Plan limits still count workers.** Starter caps at 15 workers and Pro at 75. That conflicts with affordable field access. Prices in code already match the five published monthly amounts. Stripe was not changed.
10. **Production deploys apply migrations.** `netlify.toml` runs `prisma migrate deploy` on the production build. A later migration PR merges into a production schema change. This phase added none.

## Quality checks (this machine, 12 Dec 2026)

| Check | Result |
| --- | --- |
| `npm test` (Vitest) | 19 files, 135 tests, passed, 88.0s. Database `calsite_test` on local Postgres 16. All 14 migrations applied there. |
| `npm run lint` | Exit 0. No findings printed. |
| `npm run typecheck` | Exit 0. |
| Playwright `test:e2e` | Not run. |
| Cross-tenant probe | Run on local `calsite_audit` with synthetic data only. Not committed. |

No route in the HTTP crawl returned 500.

## Counts from this pass

| Runtime status | What was counted | Count |
| --- | --- | --- |
| Working | Crawl responses with the expected status: 200 for a page the caller may open, 401 when signed out, 404 for another company's id or a hidden route, 307 when the portal does not allow the path, 405 for GET on the webhook | 95 of 95. Status mix: 61×200, 24×404, 5×307, 4×401, 1×405. None were HTTP 500 |
| Partial | Screens that returned 200 and are still incomplete for the reason noted | Billing page (a separate unsigned webhook POST returned 503 `not_configured`), regulatory catalog empty because this database was not seeded, evidence packets are HTML lists, offline page stores no records |
| Broken | HTTP 500, or a cross-tenant write that changed the other company's row | 0 |
| Hidden-legacy | Distinct paths that returned 404 while `LEGACY_NON_SAFETY_FEATURES` was unset | 10 paths (`/bids` and the nine `/app` prefixes in `src/lib/feature-flags.ts`). 17 page files sit under those prefixes. Flag-on rendering was not run |

Owner-module coverage (exists in a usable form / only partly / absent) is in [01-feature-inventory.md](01-feature-inventory.md). Most contractor records exist. The organization portal, field app, passport, AI assistant, notification engine, and safety library are partial or absent.

## Recommended first Phase 2 PR

**Close the cross-company password path before any dashboard work.**

Scope: if an email already belongs to a user, `inviteMember` returns `email_taken` and does not add a membership. `adminSetPassword`, `createAdminResetLink`, and `revokeSessions` refuse when that user has a membership in any organization other than the caller's. Single-company admin reset keeps working. Add regression tests for the two probes that succeeded here. No migration, no Stripe change, no nav change.

Why this PR first: the record layer already scopes by `organizationId`. The account layer does not. Building the new contractor dashboard on top of a global password leaves every later phase exposed.

The next PR after that is the contractor information architecture: the Owner's nav, a work-queue dashboard, and no new modules. Milestones are in [06-phased-plan.md](06-phased-plan.md).

## Owner decisions before build

Paid or hard-to-reverse choices, with sourced costs where a current public price was found, are listed in [06-phased-plan.md](06-phased-plan.md) and [07-pricing-packaging.md](07-pricing-packaging.md). Short version: do not buy SMS or a sync vendor yet; use Resend's free tier until volume requires the $20 plan; put safety-assistant drafts on Claude Haiku 5.5 with a spend cap; store photos in Cloudflare R2 when field photos start; add admin TOTP inside the current Auth.js login rather than a new identity vendor; create new Stripe Price ids for the organization plans and do not edit existing subscriptions.
