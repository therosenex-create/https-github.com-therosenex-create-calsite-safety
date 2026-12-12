# 06 — Phased plan (Phases 2–8)

Phase 1 is this document set. No application code changes with it.

Each milestone is one PR. Acceptance tests are what must be true before merge. Dependencies are other milestones, not calendar time. Risk is what the PR can break.

Production note for every milestone that adds a migration: `netlify.toml` runs `prisma migrate deploy` on the production build. Merging is a production schema change. Take a Neon branch of `late-sun-45003052` first. This phase did not.

## Phase 2 — Contractor portal

### PR 2.0 — Stop cross-company passwords

Scope: `inviteMember` returns `email_taken` when the email already has a user. `adminSetPassword`, `createAdminResetLink`, and `revokeSessions` refuse when that user has any membership outside the caller’s organization. Tests reproduce the two probes from `03-security-findings.md` and expect them to fail. Single-company invite, password change, and admin reset still work.

Acceptance: Beta cannot change a password that then loads Alpha’s `/app/projects`. Existing Vitest suite stays green. No migration.

Depends on: nothing.

Risk: a person who was intentionally in two companies can no longer be invited that way. The code allows it today. No customer flow in the UI explains multi-company membership. Document the deferral in the PR.

This is the recommended first PR. See the executive summary.

### PR 2.1 — Contractor navigation and work queue

Scope: role-based nav from `05-design-system.md` for contractor admin, safety manager, and worker, using today’s three roles. Dashboard shows open tasks, missing jurisdiction confirmations, training expirations inside 30 days, open corrective actions, and recent audit lines for admins. No new tables. Legacy routes stay hidden. Disclaimer stays.

Acceptance: worker does not see Settings billing, member admin, or another worker’s incident. Admin sees the new destinations and the old record pages still open. Mobile width stacks the queue. `npm test`, lint, and typecheck pass.

Depends on: 2.0.

Risk: nav regressions. Route policy tests must still redirect agencies.

### PR 2.2 — Employees, subs, and project crew

Scope: employee list labels `SUBCONTRACTOR` and `SUB_1099` as subs. Project page is the crew list. No new sub-company entity.

Acceptance: a sub worker type is visible to admin and safety manager and the contact fields stay redacted for workers.

Depends on: 2.1.

Risk: low. Presentation only.

### PR 2.3 — Safety programs, training, inspections, incidents, documents

Scope: group existing pages under the new nav (IIPP, tailgates, training, inspections, incidents, corrective actions, documents). Corrective actions get a company-wide list that queries the existing table. No duplicate models.

Acceptance: creating an inspection, finding, and corrective action still works. The new list shows that action. Document download still 404s for another company.

Depends on: 2.1.

Risk: low if the pages are moved rather than rewritten.

### PR 2.4 — Reports from existing print views

Scope: one Reports page that links to packet print, meeting print, inspection print, incident print, and IIPP print. Copy states these are company records, not a compliance determination.

Acceptance: each link opens the existing print view. No new PDF engine.

Depends on: 2.3.

Risk: low.

## Phase 3 — Field and mobile

### PR 3.0 — Field shell

Scope: workers and a simplified superintendent view get the bottom nav (Today, Tailgate, Inspect, Incident). English and Spanish on that shell. Online only.

Acceptance: a worker can create a tailgate attendance ack and an incident from a 390px viewport. Admin nav is unchanged.

Depends on: 2.1.

Risk: two navs drifting. One nav function, two lists.

### PR 3.1 — Checklists, photos as documents

Scope: today’s inspection checklist full-width. Photo upload reuses `createDocument` (JPEG/PNG/WEBP) and attaches the file to the inspection. Still the 8 MB Postgres cap.

Acceptance: a photo attached to an inspection downloads only for that company.

Depends on: 3.0. Does not require object storage.

Risk: large photos fail the 8 MB cap. The UI must say so.

### PR 3.2 — QR kiosk, unchanged security

Scope: project page copy calls the existing kiosk QR the field entrance. Do not add a second token type in this PR. Passport is Phase 5.

Acceptance: rotating the link invalidates the old token (existing crew-sign tests).

Depends on: 3.0.

Risk: confusing the kiosk with the later passport. Copy must say it is for signing, not for read-only oversight.

### PR 3.3 — Offline capture (only after a storage decision)

Scope: a local queue for tailgate attendance, checklist answers, and incident drafts, synced when online. Photos wait for the bucket decision below. Conflict rule: server time wins for the meeting date, as crew sign already does.

Acceptance: airplane mode stores a draft and does not show another company’s data. Replay is idempotent.

Depends on: Owner decision on sync approach. Default recommendation is a small IndexedDB queue in this repo, not a new vendor. A hosted sync product is an approval item.

Risk: the service worker today refuses to cache records (`public/sw.js`). This PR must not start caching HTML for `/app`.

## Phase 4 — Organization portal

### PR 4.0 — Org nav on top of ComplianceShare

Scope: agency nav: Organization Dashboard, Contractors, Audit History, Organization Settings. Solicitation admin stays behind the legacy flag. Dashboard is the current agency dashboard.

Acceptance: agency still cannot open `/app/projects/{contractor project}` or download a contractor file. Summary still omits narratives.

Depends on: 2.0.

Risk: low.

### PR 4.1 — Share grants

Scope: migration for `share_grants` as in `02-database.md`. Existing ACTIVE shares receive `SUMMARY` only. Contractor Settings (or Sharing page) shows checkboxes. Agency pages read only granted scopes.

Acceptance: with only `SUMMARY`, the agency HTML still has no incident narrative. With `INCIDENTS` off, incident ids 404. Revoke hides the summary on the next request.

Depends on: 4.0 and Owner approval of the grant list in `04-roles-permissions.md`.

Risk: widening access. Default must be summary-only. Test both companies from Phase 1’s probe.

### PR 4.2 — Org reviewer role

Scope: enum value and the read-only column of the matrix.

Acceptance: reviewer cannot invite, cannot checkout, cannot request a new grant.

Depends on: 4.1.

Risk: enum migration on production. Neon branch first.

## Phase 5 — Passport and audit center

### PR 5.0 — Project safety passport

Scope: new token table, separate from the kiosk. QR opens a read-only page of items the contractor marked visible. Unauthorized tokens 404. Revoke works.

Acceptance: a token for project A does not show project B or another company. Kiosk signing still uses the old link.

Depends on: 4.1 so “authorized” has a meaning for orgs. Contractors can use passports for their own jobs before orgs can.

Risk: token leakage. Store only the hash, same as kiosk links.

### PR 5.1 — Evidence package PDF

Scope: generate a PDF with a cover, an index, dates, and the linked records’ printouts. Footer states it is not proof of legal compliance. Use the existing packet rows. `pdf-lib` is already a dependency.

Acceptance: the file contains the index and the disclaimer. Another company cannot download it.

Depends on: 2.4.

Risk: large PDFs and the 8 MB cap if the PDF is stored as a document. Store the export in `signed_record_pdfs`-style bytes or the chosen bucket.

### PR 5.2 — Audit trigger

Scope: immutability trigger on `audit_events`. Export for enterprise admins from the existing list, as a download, not a new log.

Acceptance: `UPDATE` and `DELETE` on `audit_events` fail. Insert still works.

Depends on: Owner approval to migrate production.

Risk: any test or script that updates audit rows will fail. `tests/platform.test.ts` currently updates `created_at` and must be changed in this PR.

## Phase 6 — AI and notifications

### PR 6.0 — Drafts that are not records

Scope: `ai_drafts` table. Actions: toolbox talk draft, checklist draft, IIPP suggestion, inspection summary, corrective-action draft, incident draft. Output is saved as `PENDING_REVIEW`. Accept copies into the real table and writes an audit event. Reject deletes nothing official.

Acceptance: a draft never appears on the incident list. Accept does. The prompt includes the product disclaimer. No employee medical detail is sent unless the Owner has agreed a field list.

Depends on: Owner approval of the model and the monthly cap.

Risk: cost and bad text treated as official. The accept button is the control, not the prompt.

### PR 6.1 — Missing documents and reminders

Scope: rules for expiring training, expiring documents, and overdue corrective actions. In-app list first. Email through the existing Resend mailer second. Dedup key as in `02-database.md`.

Acceptance: two evaluations in the same window create one delivery row.

Depends on: 6.0 is not required. Email sending requires the Resend approval.

Risk: mail to the wrong company. Recipient must be a membership of the same `organization_id`.

### PR 6.2 — Weekly summary

Scope: one in-app summary per company per week. Optional email to admins.

Depends on: 6.1.

Risk: low if it is counts only, same shape as the agency summary.

## Phase 7 — Security, QA, commercial readiness

### PR 7.0 — RLS on a branch

Scope: policies from `02-database.md`, rehearsed on a Neon branch with a copy of structure and synthetic data. Not production until the branch passes the Phase 1 probe: Beta cannot read Alpha, agency without a grant cannot, agency with `SUMMARY` cannot read file bytes.

Acceptance: the app sets the tenant setting and the suite passes with a non-owner database role.

Depends on: 2.0, 4.1, and a backup branch.

Risk: highest of the plan. A bad policy is an outage. Ship behind a rehearsed branch, and do not combine it with unrelated UI.

### PR 7.1 — Admin TOTP

Scope: MFA for `ADMIN`. Recovery codes hashed. No new identity vendor.

Acceptance: admin password alone is not enough after enrollment. Worker sign-in unchanged in this PR.

Depends on: Owner approval of TOTP rather than SMS.

Risk: locking out the only admin. Recovery codes and a break-glass procedure in `docs/OPERATIONS.md` ship in the same PR.

### PR 7.2 — QA pass

Scope: repeat the Phase 1 HTTP probe against a branch database, plus field viewport, Spanish, and print disclaimer. Fix what fails. No new features.

Depends on: the PRs that are in scope for release.

Risk: schedule slips if S1 has regressed. S1 is a release blocker.

## Phase 8 — Marketing site and demos

### PR 8.0 — Lightweight marketing pages

Scope: replace the current home and pricing copy with the Owner’s line “CALSite – Construction Safety. Connected.” Keep the disclaimer. Do not move app routes. Demos use the existing demonstration seed on a non-production database only.

Acceptance: `/app` behavior unchanged. Home page states what the product does not do (no compliance score, no agency filing, AI drafts are not records).

Depends on: a release the Owner is willing to describe. Not before Phase 7.

Risk: marketing claims ahead of the product. Copy has to match the modules that are actually on.

## Owner approval items

These are not started in Phase 1. Costs are public list prices found on 12 Dec 2026. They move. The recommendation is the option that does not add a vendor until the PR that needs it.

| Item | Why it needs a yes | Sourced cost | Recommendation |
| --- | --- | --- | --- |
| Resend email | Code already calls Resend when `EMAIL_PROVIDER=resend`. Sending invite and reset mail needs an API key and a verified domain | Free: 3,000 emails/month, 100/day. Pro: $20/month for 50,000, overage $0.90 per 1,000. Source: Resend pricing and quota docs | Turn on the free tier for password reset when the Owner is ready. Move to Pro only after the daily cap is hit |
| Cloudflare R2 for photos | Postgres cap is 8 MB and object upload does not work | Standard storage $0.015 per GB-month through the current public rate; Cloudflare’s R2 pricing page says new pay-as-you-go subscriptions on or after 1 Jan 2027 pay $0.0185. 10 GB-month free. Class A $4.50 per million, Class B $0.36 per million. Egress free. Source: developers.cloudflare.com/r2/pricing | Defer until PR 3.3 or the first photo-heavy release. Until then, keep database blobs |
| SMS | Not in the codebase. Field reminders could use it | Twilio US SMS $0.0083 per segment plus carrier fees (about $0.0035 to $0.005 on the major US carriers) plus about $1.15/month for a long code, and 10DLC registration. Source: Twilio US SMS pricing, current as of November 2026 | Do not add SMS. Use in-app and email |
| Offline sync vendor | Hosted sync is a new service and a long-lived architecture choice | No current price was verified in this pass. None is invented here | IndexedDB queue in PR 3.3. Revisit a vendor only if that queue fails QA |
| AI API | Drafts call out to a model. Bid assist already targets Claude Opus when a key is set | Claude Haiku 5.5: $0.10 per million input tokens and $0.50 per million output tokens for prompts up to 100k. Claude Sonnet 5.5: $2 and $10. Source: platform.claude.com pricing, 12 Dec 2026. A rough Haiku draft (2k input, 1k output) is about $0.0007. One thousand such drafts are under $1 before retries | Haiku 5.5 for drafts, a monthly cap in configuration, human accept before a record exists. Do not use Opus for the safety assistant |
| Admin MFA method | Changes sign-in | TOTP in-app: no vendor fee. SMS MFA would add the Twilio prices above | TOTP in PR 7.1 |
| New Stripe prices for organization plans | Live prices charge real cards. Existing subscriptions must not be edited | Amounts already in code: Organization Standard $399/month ($3,990/year), Organization Enterprise $1,199/month ($11,990/year). Contractor prices stay $59, $179, $449 | Create new Price ids in Stripe test mode, then new live Price ids. Do not change the price on an existing subscription. This pass did not run `scripts/stripe-test-setup.ts` and did not call Stripe |
| Field-worker limits | Current Starter plan allows 15 workers and Pro 75. The order says field access stays affordable | $0 if the cap is lifted in application entitlements and the Stripe price is unchanged | Unlimited `WORKER` memberships on paid contractor plans. Cap admin and safety-manager seats instead. See `07-pricing-packaging.md`. This gives current subscribers more access and does not reprice them |
| RLS and audit trigger | Production migrate-on-deploy | Neon branch: no new vendor. This pass did not look up the project’s Neon invoice | Branch, rehearse, then production |
| Multi-company users | S1’s fix removes silent multi-org attach | Engineering only | Defer. Pending invite is PR-sized later, not part of 2.0 |
| Where the marketing site lives | A second Netlify site is a new project | Hosting is the existing Netlify site if routes stay in this app | Same app, Phase 8, separate pages. Not a new stack |

Irreversible or hard to unwind: RLS policies, enum values (Postgres can add them cheaply and cannot drop them cheaply), Stripe live prices, and any copy that tells a customer an export is a compliance proof. The plan avoids that last one on purpose.
