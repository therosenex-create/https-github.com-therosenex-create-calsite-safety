# FieldBrim

FieldBrim – Construction Safety. Connected.

FieldBrim (`fieldbrim.com`) is a multi-tenant workspace for California contractors to keep jobsite safety records and a source-linked requirement register. It is operational software, not a legal opinion, a Cal/OSHA filing service, or a compliance score. Internal technical identifiers such as the `calsite` database and the Netlify site slug `calsite-safety` stay unchanged. Until DNS cutover, the live host is still `https://calsite-safety.netlify.app`.

Guidance in the product is labeled as guidance. A license number stored in the app is not treated as a valid license. Requirements stay `potentially applicable` or `pending qualified review` until someone at the company records a reason.

## Stack

| Piece | Choice |
| --- | --- |
| App | Next.js 16 App Router, React, TypeScript |
| UI | Tailwind CSS, mobile-first, English and Spanish |
| Database | PostgreSQL with Prisma migrations |
| Auth | Auth.js (NextAuth v5) email and password. Passwords are bcrypt hashes. Sessions are JWTs (12 hours). Authorization reads the membership row on each request |
| Validation | Zod on every mutation |
| Tests | Vitest against a real Postgres database. GitHub CI also runs Playwright |

Auth.js is self-hosted. There is no Clerk account and no OAuth provider in this release. Server Actions rely on Next.js same-origin checks. Cookies are `SameSite=Lax`. Document downloads are authenticated and scoped to the company.

## Staging slices on draft pull request #56

These slices are on the staging branch only. They are not a production publish.

- Slice 1: isolation regression pack, owner-client allowlist, and a shorter worker phone path
- Slice 2: worker acknowledgment of training, the company IIPP, and the code of safe practices, plus a protected reminder job that is not scheduled
- Slice 3: jobsite check-in and check-out
- Slice 4: California as the first configured regulatory pack, and project time zones
- Slice 5: all 50 states plus the District of Columbia in the pack selector, with only California configured, and IANA time-zone validation
- Slice 6: manager check-in view, missed check-out flag, and attendance CSV export
- Slice 7: field sync status, camera or library photo choice, and a decision that check-in and photos need a connection

## What works

- Sign up, sign in, sign out, company workspace, roles: admin, safety manager, worker
- Projects and jobsites, including city, county, and an explicit jurisdiction confirmation
- Employees, project crew, and redacted contact details for workers
- Tailgate meetings with attendance checkboxes and a printable record
- Training records. Blank expiration means no expiration was entered
- Inspections, field prompts, findings, and corrective actions
- Incident reports. Workers see only their own. Investigation notes are limited to admins and safety managers
- Project file library (PDF, JPEG, PNG, WEBP, plain text). The default store is Postgres, 8 MB per file, isolated by company. `DOCUMENT_STORAGE=object` fails closed until bucket variables exist, and this build does not upload to a bucket yet.
- IIPP element workspace mapped to the headings in the DIR convenience copy of 8 CCR §3203
- Regulatory source registry and requirement catalog for the sections reviewed on November 2, 2026
- Company or project applicability determinations, evidence links, and a manual review flag that does not download a page
- Audit log for admins
- Demonstration company seed
- Public privacy policy at `/privacy` and terms at `/terms`. A signed-in person can delete that sign-in from Settings. A person who cannot sign in can use the form on `/privacy` or email info@fieldbrim.com. Company safety records stay. The only admin cannot delete the sign-in while other people remain. The only member of a workspace with a live Stripe subscription types DELETE WORKSPACE, which stops renewal and cancels that subscription at the end of the paid period, then closes the workspace

## What this release does not do

- Live CSLB, DIR, weather, or geocoding lookups
- Agency filings, certified payroll, prevailing-wage calculations, or e-signatures that claim to be sworn
- A numeric compliance score
- City, county, fire, water, school, or Caltrans ordinances. Contacts and notes stay empty until someone types them, and a city name does not load a rule
- Most of Title 8. Partial summaries include the sections named in Phases 2 and 3. Sections 1724, 5144, 1716.2, 1671.1, and 1671.2 are still unread. Excavation appendix tables were not copied
- Automated regulatory crawling. Change detection compares catalog text only when called in code and is not scheduled
- Billing enforcement. Billing code and Stripe checkout exist, and `BILLING_ENFORCED` defaults off, so a lapsed plan does not make the workspace read-only
- Live object-storage uploads and invitation email. `getMailer()` records that nothing was sent
- Password-reset email unless `EMAIL_PROVIDER=resend` is configured. Admin reset links work without email
- A distributed login rate limiter. Failed sign-ins are counted in Postgres for 15 minutes
- Wage rates, certified-payroll submission, and apprentice ratios. The public-works screen stores pointers and drafts only

## Crew Sign

Crew Sign is the per-worker signature flow for a tailgate and for owner adoption of a written program.

- An admin opens a worker's page, chooses **Enroll for Crew Sign**, and hands the phone to that worker. The worker reads the versioned consent in English or Spanish, ticks **I agree**, draws a signature, types their own printed name, and sets a 4 to 6 digit PIN. The PIN is stored as a bcrypt hash. The enrollment records a signature event and a consent PDF. A paper sheet is always offered. An admin can revoke enrollment.
- Each project can have one active kiosk link. The link is a 32-byte random token. The database stores only the SHA-256 of the token. Rotating or disabling the link makes the old URL stop working. The QR poster is generated when you still have the token. It is not saved.
- On the kiosk, each person taps their own name, reads the tailgate, ticks the attestation, draws a signature, and enters their own PIN. The meeting date is the server's Pacific date and cannot be edited. Five wrong PINs lock that person for 15 minutes. A visitor or subcontractor can sign with a drawn signature and a typed name. That signature is marked `drawn_unenrolled` and flagged. The foreman signs and then finishes the tailgate, which locks it and stores a PDF.
- Someone who was absent can sign later, only as themselves. The stored time is the time they sign, and the PDF says they signed late.
- Editing a finished tailgate opens revision 2 and writes a void row for each prior signature. The old events stay in the table. Postgres rejects `UPDATE` and `DELETE` on `signature_events`.
- An admin can sign a training acknowledgment, JHA, inspection, code-of-safe-practices acceptance, or program adoption from **Awaiting your signature**. Each signature is its own event. The admin uses the account password plus a drawn signature.
- The signed PDF includes the roster images and an audit certificate for each event: signer, role, method, Pacific time, UTC, IP, a short user-agent, the device cookie, consent version, and the record and event hashes. The footer carries the record id, revision, and content SHA-256. `signed_record_pdfs.exported_at` is left null for a filing agent to set. The view `v_signed_export` lists the file name, project, date, and hash.
- File names look like `ELM_TG_TAILGATE_2026-11-24_ESIGNED_r1.pdf`.
- No email or SMS is sent.

The demonstration seed adds a project code and three demo workers. It does not enroll them and it does not store signatures.

## Phase 3 additions

- Public-works records with a dated registration note, an optional company file, a determination id, and an apprenticeship note. Certified payroll rows are drafts with `submittedToAgency` forced false. No dollar rates.
- Partial Title 8 entries for §1731, §1510, §1529, and excavation appendices A–C. Appendix tables were not copied.
- The DIR registration webpage's fee sentence is stored as an excerpt. It is not treated as a statute, and typing a number still does not verify registration.
- Company heat and wildfire-smoke plans tied to the existing catalog codes. The smoke plan asks how the company will check the AQI. The app does not.
- Page CSP is set in middleware with a per-request script nonce and `strict-dynamic`. Styles still allow inline CSS.

The app runs on Next.js 16. `npm audit` in CI checks production dependencies. Prisma stays on the 6.x line this app is tested against.

## Phase 4 additions

- Company agency contacts for city, county, fire, water, school district, and a Caltrans district note. They start empty. Saving a city name does not create an ordinance.
- Permit records can store applied, issued, expiration, and closed dates plus a company file. Issued, company-reported approval, and closed statuses require a note or a file. Nothing is e-filed.
- Local notes for amendments, fire approvals, environmental obligations, and right-of-way pointers. They stay pending review until a reason is recorded, and they do not enter the shared catalog.
- Public-works closeout items stay incomplete until a dated note or file is saved. A typed name is stored only after the user confirms it is not a signature. Payroll drafts remain unsubmitted.

## Phase 5 additions

- Each project page lists open corrective actions, open incidents, training records whose stored expiration date is within 30 days, permit statuses, incomplete public-works closeout items, and applicability rows still pending review. The lists are counts and links. There is no compliance score and no pass or fail mark.
- Evidence packets are company or project records with a title, a purpose note, and ordered links to meetings, inspections, incidents, permits, files, and public-works notes. The print view lists what is included and which kinds are still missing. A packet is an organizational record, not a filing or a certification.
- Print views for a tailgate meeting, an inspection with findings and corrective actions, an incident, a closeout checklist, and an evidence packet. Each footer says whether the company is a demonstration account or an operational one, and that the page is not a Cal/OSHA filing. Workers still cannot open another worker's incident.
- Catalog search filters by citation or keyword, jurisdiction tag, review status, and this company's applicability note. The guidance line only repeats the stored citation, review status, and limitations.

Apply `prisma/migrations` for Phase 5 after pull, then `npm run db:seed`. The seed adds one demonstration packet on the kitchen remodel that points at the existing tailgate meeting.

## Phase 6 additions

- Project contract documents can point at a company file already stored, or a new PDF or text file in the same 8 MB store. Types are RFP/RFQ, prime contract, subcontract, addendum, specifications excerpt, or other. Workers can read the list. Only admins and safety managers can add documents or drafts.
- A contract requirement starts as a draft. A person types the clause reference and the quote. It can point at a catalog requirement or stay as free text. Accepting it requires a reason of at least 20 characters. Acceptance creates an open project task and either a project applicability of "contractually required" or a local note that stays pending qualified review. The shared catalog text is not changed. The task keeps the source file, the quote, and who accepted it.
- Adding an addendum to a project that already has an accepted contract requirement shows a review-impact note. A person can record a dated note. That note does not rewrite the accepted quote.

Apply the Phase 6 migration, then `npm run db:seed`. The seed adds one demonstration subcontract file and one unverified draft on the kitchen remodel. It does not accept the draft.

## Phase 7 additions

- `GET /api/health` checks Postgres with `SELECT 1` and returns `ok`, `db`, and a version token when the host set one. It does not return connection strings.
- Failed sign-ins and unexpected action errors write a JSON line to stderr. Emails are shortened. Passwords are not logged. `SENTRY_DSN` is not read.
- The operations runbook is `docs/OPERATIONS.md`: backup, restore, migrate order, seed refusal, `AUTH_SECRET` rotation, and a pilot checklist.

No new migration.

## Implementation status

The later build commands numbered local permits as Master Build phase 5, contracts as phase 6, reporting as phase 7, and hardening as phase 8. Phases 1–3 in this repo are the earlier slices. There was no separate fourth product module between public works and local permits.

| Master Build | In this repo | Status |
| --- | --- | --- |
| 1. Core records, auth, bilingual UI | Phase 1 | Shipped |
| 2. Catalog, qualified review, session controls | Phase 2 | Shipped. Title 8 coverage is still partial |
| 3. Public works, heat, smoke, storage and mail stubs | Phase 3 | Shipped as company records. Mail and object storage fail closed |
| 4. No separate slice | License checks and IIPP shipped in phases 1–2 | Folded in |
| 5. Local permits and agency registry | Phase 4 | Shipped. No live city lookup |
| 6. Contract documents and human review | Phase 6 | Shipped. A person types the quote |
| 7. Dashboard, packets, exports, catalog search | Phase 5 | Shipped. No compliance score |
| 8. Production hardening | Phase 7 | Shipped as health, tests, and the runbook. A live host still needs the Owner's database and `AUTH_SECRET` |

Still deferred: live agency APIs, invitation email, object-storage uploads, billing enforcement, crawlers, wage submission, and the Prisma 7 upgrade. Next.js 16 and Playwright in CI are already in this repository. Production publish still needs Owner approval.

## Phase 2 additions

- Company qualified-review notes for the partially read Title 8 entries. The note does not edit the catalog and is not a certification.
- Manual CSLB and DIR checks can attach a company file. The timestamp is the server clock. No status means FieldBrim verified the number.
- Permit records and city-source notes start empty. A city name does not load an ordinance.
- Password changes and "End sessions" increment a session version so older JWTs stop at the next request.
- A content-security policy sets `frame-ancestors 'none'` and `object-src 'none'`. Phase 3 replaced the script policy with a per-request nonce.

The in-app Guidance page and the regulatory catalog list these gaps in the product, not only here.

## Local setup

Requirements: Node.js 22, PostgreSQL 16.

```bash
cp .env.example .env
# Edit AUTH_SECRET. Keep DEMO_PASSWORD only for the local demo.
docker compose up -d   # or use a Postgres you already run
npm install
npx prisma migrate deploy
npm run db:seed
npm run dev
```

Create the test database once if it does not exist:

```bash
createdb calsite_test
# or: psql -c "CREATE DATABASE calsite_test OWNER calsite;"
```

`docker compose` creates the `calsite` database and user. Create `calsite_test` the same way before `npm test`. The app database and the test database are separate so tests do not wipe the demo company.

### Environment

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | App Postgres connection |
| `TEST_DATABASE_URL` | Postgres used by Vitest. Defaults to `calsite_test` on localhost |
| `AUTH_SECRET` | Auth.js session secret. Required. Use a long random value |
| `DEMO_PASSWORD` | Password for the three seeded demo users. Required only to seed |
| `DEMO_LOGIN_HINT` | Set to `true` to show the demo hint on the sign-in page |
| `ALLOW_DEMO_SEED` | Must be `true` to run the seed when `NODE_ENV=production`. Do not do that with real records |

Demo emails after seeding:

- `demo.admin@calsite.example`
- `demo.safety@calsite.example`
- `demo.worker@calsite.example`

The password is whatever you set as `DEMO_PASSWORD`. The example value is `change-me-demo-only-10`. The seeded company is marked as demonstration data.

### Scripts

```bash
npm run dev          # next dev
npm test             # vitest, migrates TEST_DATABASE_URL first
npm run typecheck
npm run lint
npm run build
npm run db:deploy    # prisma migrate deploy
npm run db:seed
```

## Deploy

The app is a Next.js server app. Netlify detects Next.js from this repo (`netlify.toml` sets Node 22 and `npm run build`). Any Node host works the same way.

1. Provision Postgres (Neon, RDS, [Netlify Database](https://docs.netlify.com/build/data-and-storage/netlify-database/), or another provider).
2. Set `DATABASE_URL` and `AUTH_SECRET` in the host. Leave `DEMO_LOGIN_HINT` unset.
3. Build with `npm run build`.
4. From a trusted machine, run `npx prisma migrate deploy` against that database before sending real traffic.
5. Do not run `npm run db:seed` on a production database.

Backup, restore, health checks, and session rotation are in [docs/OPERATIONS.md](docs/OPERATIONS.md). This repository does not deploy a production site by itself. A production publish still needs Owner approval. Staging slices 1 through 7 are on draft pull request #56 and are not a production publish.

Files live in Postgres, so more than one server instance can read them. There is no local upload disk. Larger plan sets should move to object storage later. Netlify Blobs is a fit for files, not for these relational records.

## Regulatory updates

Catalog rows are seed data in `prisma/catalog.ts`, reviewed against DIR HTML convenience copies on November 2, 2026. DIR says those copies are not warranted current. To update a requirement: edit the catalog, keep the official URL, set `reviewStatus`, say what was not read, and do not add a penalty, fee, or deadline that was not in the source. Re-run the seed. Flagging a source in the app creates a review row and does not fetch the page.

Qualified safety, legal, labor, or engineering review is still required before anyone relies on a requirement, an IIPP, a fall-protection plan, or a public-works determination.

## Security notes

- Passwords are hashed with bcrypt. The hash is never returned to the client.
- Company pages use `tenantPrisma`, which sets `calsite_app` and `app.organization_id`. Row-level security is enabled on tenant tables. `FORCE ROW LEVEL SECURITY` is not enabled. The table-owner client bypasses row-level security and is used for sign-in, billing, catalog reads, consent-gated monitoring, account administration, throttles, and password reset. The isolation pack checks every RLS table for cross-company select and update.
- Every tenant query filters on `organizationId`. A missing row and another company's row both return not found.
- Workers cannot create projects, inspections, or roster attendance. They can report an incident and acknowledge their own meeting when their employee email matches.
- Closing a corrective action or an incident requires an evidence or investigation note.
- Audit events are append-only in the application. There is no edit API. The database owner can still change those rows, so this is not a tamper-proof ledger.
- Signature events are append-only in Postgres. The trigger `signature_events_no_update_delete` rejects updates and deletes. A correction is a new void row. Verify recomputes the hash chain.
- The app is on Next.js 16.5.1 and Zod 4. Prisma stays on 6.x. CI runs the production dependency audit.
- Page CSP is set in middleware with a per-request script nonce and `strict-dynamic`. That script policy does not include `'unsafe-inline'`. Styles still allow inline CSS.
- Accessibility checked here: skip link, header, navigation, main, labels on sign-in and sign-up, and a visible focus outline. This is not a WCAG certification.

Details and the pilot checklist are in [docs/OPERATIONS.md](docs/OPERATIONS.md).

## Install on a phone

Open `/install` in Safari on iPhone or Chrome on Android. That page has the home-screen steps, an Android install button, and a printable address with a QR code. The service worker caches static files and an offline notice only. It does not cache sign-in, `/api`, or safety records.

The January store plan is [docs/STORE-PUBLISHING.md](docs/STORE-PUBLISHING.md). Capacitor is not in this repo yet.

## 0.2.0 additions

- Forgot password. `/forgot-password` sends a one-time link (60 minutes) when email is configured, and never says whether an email has an account. Three requests per account per hour. Admins can create a one-time link (24 hours) for any member from Settings when email is not set up. Only a SHA-256 hash of each token is stored. Setting a new password ends every session for that user and burns all open links. Configure `EMAIL_PROVIDER=resend`, `RESEND_API_KEY`, `EMAIL_FROM`, and `APP_URL` to send email.
- Optional GPS point on incidents and inspections. "Use my location" asks the phone once and saves latitude, longitude, and accuracy with the record; print views show it. Nothing is tracked in the background. `Permissions-Policy` now allows `geolocation=(self)`; camera and microphone stay blocked.
- Sign-up shows the password rule once.
- `GET /api/health` returns `version`, `commit`, and `builtAt`, inlined at build time.

Apply the `20261125013718_password_reset_geolocation` migration (`npm run db:deploy`) before deploying 0.2.0.

## Bid desk (v0.3.0)

`/app/bids` tracks public-works bids (school districts, cities, Caltrans-style maintenance contracts) from notice to award:

- Bid tracker with due date, pre-bid/job walk, engineer's estimate, bid security, DIR and license requirements.
- Addenda log with acknowledgment, and a bid-day readiness check.
- Line-item bid sheet (item, unit, quantity, unit price, amount; base, allowance, alternate) with step-by-step totals, an internal or on-form contingency, and variance from the engineer's estimate. Printable working copy at `/app/bids/[id]/print`.
- Price guide of 2025–2026 California prevailing-wage planning ranges for crack seal, slurry, patching, overlay, striping, and related items (`src/lib/bid-price-guide.ts`). Planning figures only.
- Bid assistant: paste bid documents to get key dates, licenses, bonds, quantities, safety and labor compliance flags with Title 8 / Labor Code starting references, and drafted priced items. A built-in rules engine always runs; set `ANTHROPIC_API_KEY` to add Claude's reading. Results are drafts.
- Prequalification packet at `/app/bids/prequal` built from the safety record (CSLB, DIR, EMR, IIPP revision, training, incidents, open findings).
- An awarded bid becomes a planned project marked potentially public works.

Run `npx prisma migrate deploy` before deploying (migration `20261203093755_bid_desk`).
