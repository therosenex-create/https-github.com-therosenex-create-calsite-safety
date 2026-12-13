# Batched production publish

This is the one publish that takes `main` live. It is waiting on a Neon backup branch. Do not publish until that branch exists. Do not delete any Neon branch to make room.

Checked on 13 Dec 2026, before this checklist was written:

- Live health commit: `354c29e77336`. Database up. Version `0.3.0`.
- Latest production migration: `20261213110000_field_sync`.
- `admin_totp` row count: 0. The only admin is not enrolled, so this publish does not lock that sign-in.
- `main` is ahead of that commit. Production builds only when the commit message contains `[publish]`. A skipped production deploy leaves the previous site in place.

Re-check health and the latest `_prisma_migrations` row on the day of the publish. If either has moved, stop and update this file before continuing.

## 1. Backup first

Neon project `late-sun-45003052`, database `calsite`, parent branch `br-proud-heart-bfif2lz1`.

Create one backup branch from that parent. A branch with no compute is enough. Record its id here:

- Backup branch id: ________
- Created at: ________

If the create fails because the project is at its branch limit, stop. Do not delete `br-fragrant-dust-bf7plb8m`, `br-flat-leaf-bfm7eqkp`, `br-blue-base-bflqwy4q`, `br-small-king-bf81gol9`, `br-old-hall-bf90wv4p`, `br-spring-lake-bfqd2th5`, `br-jolly-butterfly-bfffel0w`, or `br-flat-resonance-bf7n1vj8`.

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
- [ ] `/` shows “CALSite – Construction Safety. Connected.” and says a recommendation is not a company record.
- [ ] `/pricing` still shows Starter $59, Pro $179, Enterprise $449, Organization Standard $399, and Organization Enterprise $1,199.
- [ ] `/privacy` loads without a sign-in and names info@rosenex.co.
- [ ] `/bids` returns 404.
- [ ] Sign-in still loads. Do not reset the password to prove it.

If the deploy fails after migrations have started, fix forward. Do not restore the previous Netlify deploy over a database that already moved.
