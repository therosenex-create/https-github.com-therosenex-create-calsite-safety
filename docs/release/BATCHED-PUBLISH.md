# Batched production publish

This is the one publish that takes `main` live. It is waiting on a Neon backup branch. Do not publish until that branch exists. Do not delete any Neon branch to make room. Production publish still needs Owner approval.

Draft pull request #56 and staging slices 1 through 7 are not this publish. Do not put `[publish]` on those staging commits. The app on that branch is Next.js 16, CI runs Playwright, billing code is present and not enforced, and tenant isolation still has the owner-client bypass with `FORCE ROW LEVEL SECURITY` off.

Checked on 13 Dec 2026, before this checklist was written:

- Live health commit: `354c29e77336`. Database up. Version `0.3.0`.
- Latest production migration: `20261213110000_field_sync`.
- `admin_totp` row count: 0. The only admin is not enrolled, so this publish does not lock that sign-in.
- `main` is ahead of that commit. Production builds only when the commit message contains `[publish]`. A skipped production deploy leaves the previous site in place.

Re-check health and the latest `_prisma_migrations` row on the day of the publish. If either has moved, stop and update this file before continuing.

## 1. Backup first

Neon project `late-sun-45003052`, database `calsite`, parent branch `br-proud-heart-bfif2lz1` (name `main`, default, primary, created 2026-11-02T20:47:48Z). That branch serves production. It is not a deletion candidate.

Owner approval on 13 Dec 2026, single use, covers exactly one branch: remove the oldest backup to make room.

Oldest backup, identified from `created_at` before any deletion:

- Id: `br-purple-hat-bf9gg72e`
- Name: `backup-2026-12-11`
- Created: `2026-12-12T06:00:01Z`
- Parent: `br-proud-heart-bfif2lz1`
- Default: no. Primary: no. Compute time: 0. It does not serve traffic.

Every other backup is newer. No other branch is deleted.

Create one backup branch from the production parent, with no compute, after that one deletion. Record its id here:

- Backup branch id: `br-twilight-lake-bfh7d5mx`
- Name: `backup-2026-12-13-before-phase4-8-publish`
- Created at: `2026-12-13T19:45:21Z`
- State when checked: `ready`. Parent: `br-proud-heart-bfif2lz1`. No compute.

Production row counts taken before this publish, exact `COUNT(*)`. Every other public table was 0, including `admin_totp`.

| Table | Rows |
| --- | --- |
| `_prisma_migrations` | 27 |
| `audit_events` | 14 |
| `employees` | 2 |
| `iipp_elements` | 9 |
| `iipp_programs` | 1 |
| `inspections` | 2 |
| `login_attempts` | 2 |
| `memberships` | 1 |
| `organizations` | 1 |
| `project_assignments` | 2 |
| `projects` | 1 |
| `safety_documents` | 5 |
| `safety_meetings` | 1 |
| `subscriptions` | 1 |
| `users` | 1 |

## 2. What this publish will migrate

`npx prisma migrate deploy` runs as the production build command. These files are on `main` and are not on production. They apply in this order:

1. `20261213120000_org_reviewer` — adds `ORG_REVIEWER` to `MembershipRole`. Existing memberships stay as they are.
2. `20261213130000_project_passports` — passport tables. Only a token hash is stored.
3. `20261213140000_evidence_packet_pdfs` — packet PDF bytes, separate from signed PDFs.
4. `20261213150000_ai_drafts` — recommendations waiting for a person. Accepting one is what copies it into a record.
5. `20261213160000_reminders` — reminder tables, and a nullable `expires_on` on existing files. Undated files do not start expiring.

No later pull request adds a migration. This publish does not rewrite customer rows.

## 3. The publish commit

One commit on `main`, and the commit message contains `[publish]`. That is the only switch. Do not change the Netlify production branch, do not call the Netlify API, and do not restore an older deploy.

Suggested message:

```
Publish the safety records on main. [publish]
```

## 4. Leave these alone

- Do not set `ALLOW_DEMO_SEED`. The demonstration seed stays on a local or other non-production database. `NODE_ENV=production` refuses the seed unless that flag is set.
- Do not change Stripe prices, price ids, or an existing subscription.
- Do not turn on `LEGACY_NON_SAFETY_FEATURES`.
- Do not add Resend, object storage, SMS, or a paid model key as part of this publish.
- Do not reset the production password or email the account holder.
- Do not enroll in Apple or Google, request a D-U-N-S number, or submit a store build. Draft text is in `STORE-LISTING-DRAFT.md`.

## 5. After the deploy is ready

- [ ] `GET /api/health` returns `ok: true`, `db: up`, and the new commit. A canceled deploy with “no content change” means this publish did not run.
- [ ] The latest finished migration is `20261213160000_reminders`.
- [ ] `admin_totp` is still 0, unless the admin enrolled on purpose.
- [ ] `/` shows “FieldBrim – Construction Safety. Connected.” and says a recommendation is not a company record.
- [ ] `/pricing` still shows Starter $59, Pro $179, Enterprise $449, Organization Standard $399, and Organization Enterprise $1,199.
- [ ] `/privacy` loads without a sign-in and names info@fieldbrim.com.
- [ ] `/bids` returns 404.
- [ ] Sign-in still loads. Do not reset the password to prove it.

If the deploy fails after migrations have started, fix forward. Do not restore the previous Netlify deploy over a database that already moved.
