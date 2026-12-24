# CalSite transformation progress

Updated when a pull request is opened. Status is what was tested, not an estimate.

## Staging branch, draft pull request #56

This section describes `cursor/fieldbrim-staging-slice-1007`. It is not a production publish. Production publish still needs Owner approval.

- The app is on Next.js 16. GitHub CI runs lint, typecheck, Vitest, the production build, and Playwright.
- Billing code is present. `BILLING_ENFORCED` defaults off, so billing is not enforced.
- Company queries use `tenantPrisma` under `calsite_app`. Tenant tables have row-level security. `FORCE ROW LEVEL SECURITY` is not enabled. The table-owner client bypasses row-level security for sign-in, billing, catalog, and related owner paths. The isolation pack covers every RLS table.
- Slice 1 added that isolation pack, the owner-client allowlist, and the worker phone path.
- Slice 2 added worker acknowledgments and a protected reminder job. No host scheduler was enabled.
- Slice 3 added jobsite check-in and check-out.
- Slice 4 made California the first configured regulatory pack and used the project time zone.
- Slice 5 listed every state plus the District of Columbia. Only California is configured. Project time zones must be real IANA names.
- Slice 6 added the manager check-in view, the missed check-out flag, and the attendance CSV export.
- Slice 7 added field sync status. Check-in and inspection photos still need a connection. Photos are not queued.
- Staging migrations on this branch were applied only to local databases. They were not applied to production.


## Completed and tested

- **Phase 1 docs** — merged in PR 24. Inventory, schema, security findings, roles, design tokens, phased plan, and pricing.
- **PR 25** — cross-company account takeover blocked. Merged to `main` as `dc70cfb`. An invite for an email that already belongs to another company is refused (`shared_account`). Admin password set, admin reset links, and admin session revoke require every membership to be in the acting admin's company.
- **PR 26** — database tenant isolation and an append-only audit log. Merged to `main` as `b69e02c`. Production health on 12 Dec 2026 reported commit `b69e02c29c27`, `db: up`. Signed-out app routes redirect to sign-in. Under `calsite_app`, the existing contractor admin's company reads 1 project, 0 incidents, 1 meeting, and 2 inspections. The browser sign-in was not repeated: the production password was not available, and it was not reset.

- **PR 27** — kiosk and signature writes run as `calsite_app`. Merged to `main` as `d0e3e9f`. Production health on 12 Dec 2026 reported commit `d0e3e9f2e720`, `db: up`. Signed-out routes still redirect to sign-in. The same company still reads 1 project, 0 incidents, 1 meeting, and 2 inspections under `calsite_app`.

- **PR 28** — admin authenticator. Merged to `main` as `2510887`. Production health on 12 Dec 2026 reported commit `25108873996d`, `db: up`. Company admins who have not enrolled are sent to `/app/mfa`. Workers are not asked. The existing company has no authenticator row yet.

- **PR 29** — revocable category share grants. Merged to `main` as `b2a5fc7`. Production health on 12 Dec 2026 reported commit `b2a5fc717485`, `db: up`. Accepting a share starts with summary counts. Incident rows and narratives stay hidden until those categories are granted.

- **PR 30** — worker field navigation. Merged to `main` as `79620ec`. GitHub CI on that commit succeeded. Production deploy `6b1dcb9de6dbbe4ba240e21a` was created for it and skipped. It is not live.

- **PR 31** — inspection checklists and photos. Merged to `main` as `4e6fd76`. A worker can save checklist answers and attach a JPEG, PNG, or WEBP photo. The photo is a company document linked to that inspection. Photos over 8 MB are refused. Another company cannot download the file. GitHub CI on `4e6fd76` passed. Production deploy `6b1dd36496e673393b2743ac` was skipped. Health still reports `b2a5fc717485` and `db: up`.

Production publishing is not a GitHub Actions step. Netlify's Git integration creates the production deploy, and the Free plan charges 15 credits for each one (300 credits a month, hard limit). Deploy previews cost nothing and are still building. After the 22:11 UTC publish of `b2a5fc7` (deploy `6b1dc62c0f957b741e627a91`), further production deploys were skipped with "Skipped due to account credit usage exceeded": `79620ec` (`6b1dcb9de6dbbe4ba240e21a`), `4e6fd76` (`6b1dd36496e673393b2743ac`), an upload of that commit (`6b1dd82be7c5ae7a67b49c43` and `6b1ddab2a3252421016fb61f`), and `040fc1f` (`6b1ddae654f7e62dbb045ca4`). A skipped deploy does not replace the live site. GitHub's Netlify check stays queued because no completed status is posted. No paid plan was added. Health still reports `b2a5fc717485` and `db: up`.

The same repo is linked to a second site, `stellular-meerkat-c8f2ae`. It still serves the 8 Dec 2026 copy (`40e6f172`, deploy `6b17c307efa6db6b1be1b716`). It is not deleted. Builds skip when `SITE_NAME` is that site. Its production deploy of `040fc1f` was also skipped for credits before that skip script ran.

- **PR 32** — kiosk signing copy, and the duplicate-site build skip. Merged to `main` as `040fc1f`. The project page and the printed poster say the code is for signing today's tailgate, not a read-only job view or a safety passport. Not live, for the same credit skip.

- **PR 37** — field photo resize and a signed-in project code. Merged to `main` as `2057c1e`. A photo is resized on the phone to 1600 pixels and saved as JPEG at quality 0.7. `/go/{project}` asks a signed-out person to sign in. Not live until a production publish runs.

- **PR 34** — offline field queue. Checklist answers, an incident draft, and attendance wait on the phone for that company only, then send once. Photos are not queued. App pages are still not cached.

- **PR 35** — organization navigation. Dashboard, Contractors, Audit history, and Organization settings. Solicitations stay behind the legacy switch.

## In development

This pull request: Phase 8 marketing.

- The home heading is “CALSite – Construction Safety. Connected.” The page says there is no compliance score, no agency filing, and a recommendation is not a company record.
- Pricing shows the same limits. Plan prices and Stripe price ids are unchanged. “Priority support” is no longer listed.
- Store listing text, privacy details, and the batched publish checklist are drafts in `docs/release/`. No store account, no D-U-N-S request, and no production migration.

Phase 7 QA already on main:

- The audit download treats a leading `=`, `+`, `-`, `@`, or tab as text, and a carriage return stays inside one cell.
- The operations runbook records the admin authenticator break-glass: delete only that person's `admin_totp` row after a backup. No password reset and no hidden bypass.
- Row-level security and admin TOTP already shipped. That pull request added no migration.

The weekly summary already on main:

- One counts-only summary per company per week. It does not include incident text.
- A second pass the same week does not add a row or send another email. The next week does.
- Email goes only to an admin of this company, through the existing mailer.

The reminder list in the parent branch:

- Training with a date inside 30 days, a file with an expiration date inside 30 days, and an open corrective action past its due date show on the company reminder list.
- A file with no expiration date does not. Another company's records do not.
- A second pass the same day does not add another row and does not send a second email. Email goes only to an admin of this company.
- The existing mailer is used. When email is not configured, no new mail service is called.

Migration `20261213160000_reminders` is not applied on production. Production stays on `354c29e77336` until a backup branch can be created.

The recommendation work in the parent branch:

- A recommendation is saved as pending review. It is written in the app from the words the person typed. No outside model is called.

## Publishing one batch at a time

On. A production build of calsite-safety runs only when the commit message contains `[publish]`. The offline queue merge `9a13d127` was skipped on purpose. This commit publishes it. Other merges to `main` are skipped and do not spend 15 credits. Pull-request previews still build. `stellular-meerkat-c8f2ae` still skips every build and is not deleted. Stop builds stays off.

The Netlify production branch is still `main`. This environment has no Netlify login, so the site setting was not changed. To publish a batch, merge or push one commit whose message contains `[publish]`. That build still runs `npx prisma migrate deploy` before `npm run build`.

Backup before the photo migration publish: `backup-2026-12-12-before-photo-publish`, id `br-jolly-butterfly-bfffel0w`, parent `br-proud-heart-bfif2lz1`. No compute. Not deleted.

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

Backup branch before the field-sync migration: `backup-2026-12-12-field-sync`, id `br-spring-lake-bfqd2th5`, parent `br-proud-heart-bfif2lz1`. No compute endpoint. Not deleted.

Backup branch before the reviewer migration: `backup-2026-12-12-org-reviewer`, id `br-flat-resonance-bf7n1vj8`, parent `br-proud-heart-bfif2lz1`. No compute endpoint. Not deleted.

Migration in this pull request:

- `20261213160000_reminders` — reminder rows and a nullable file expiration date. Existing files stay undated. Not applied on production.

The recommendation migration is on the parent branch and is also not applied on production:

- `20261213150000_ai_drafts` — recommendations waiting for a person. No existing rows are rewritten. Not applied on production.

Already on `main` and not applied on production:

- `20261213140000_evidence_packet_pdfs` — stores the generated packet PDF. No existing rows are rewritten.

The passport migration is already on the parent branch and is also not applied on production:

- `20261213130000_project_passports` — `project_passports` and `project_passport_items`. No existing rows are rewritten. Not applied on production.

The reviewer migration is already on `main` and is also not applied on production:

- `20261213120000_org_reviewer` — adds enum value `ORG_REVIEWER`. Existing memberships are unchanged.

The field-sync migration is in the parent pull request:

- `20261213110000_field_sync` — `field_sync_receipts`, company-scoped, so a replay does not write a second record.

Production row counts on 12 Dec 2026, before the field-sync migration is applied: organizations 1, users 1, memberships 1, projects 1, project_assignments 2, employees 2, inspections 2, safety_documents 5, safety_meetings 1, incident_reports 0, audit_events 14, subscriptions 1, iipp_programs 1, iipp_elements 9, login_attempts 2, admin_totp 0, _prisma_migrations 25. `field_sync_receipts` is not on production. Backup before that migration, already created and not deleted: `backup-2026-12-12-field-sync`, id `br-spring-lake-bfqd2th5`.

The inspection-photo migration is in the parent pull request:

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

The reminder test checks one row for a second pass the same day, that another company is left out, and that the email goes only to this company's admin.

## Remaining work

The single production publish in `docs/release/BATCHED-PUBLISH.md`. It waits on a Neon backup branch. Do not delete branches. Paid vendors stay behind env adapters. `LEGACY_NON_SAFETY_FEATURES` stays off.
