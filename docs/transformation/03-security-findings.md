# 03 — Security findings

Local only. Two synthetic contractors (Alpha Concrete, Beta Fencing) and one synthetic agency (City of Audit Public Works) on Postgres database `calsite_audit`. No production credentials were used. The probe script was not committed.

Sign-in is Auth.js Credentials (`src/auth.ts`). Passwords are bcrypt. Sessions are JWTs, max age 12 hours (`src/auth.config.ts`). Each request rebuilds the actor from `memberships` (`src/lib/session.ts`). The preferred org is the `calsite_org` cookie, otherwise the oldest open membership. `sessionVersion` on the user must match the token or the session is rejected.

Authorization is `assertCan` in `src/lib/authz.ts`. Route kind is also checked in `src/app/app/layout.tsx` via `routeAllowed`. Services scope company records with `organizationId`. That scoping held for the record ids below. It does not hold for the user row.

## Cross-tenant results

Alpha held a project `ALPHA-ONLY-MARKET-STREET`, employee `ALPHAONLY PERSON`, tailgate `ALPHA-ONLY-TAILGATE`, an inspection, an incident whose description was `ALPHA-ONLY-REBAR-NARRATIVE`, and a text file `ALPHA-ONLY-FILE-BYTES`.

| Probe | Actor | Result |
| --- | --- | --- |
| `getProject`, `updateProject`, `archiveProject` on Alpha's project | Beta | `not_found`. Name stayed `ALPHA-ONLY-MARKET-STREET`. Status was not archived |
| `updateEmployee` on Alpha's employee | Beta | `not_found`. First name stayed `ALPHAONLY` |
| `getMeeting`, `getInspection`, `getIncident`, `updateIncident` | Beta | `not_found`. Incident text unchanged |
| `getDocument`, `readDocumentFile` | Beta | `not_found` |
| `listProjects`, `listIncidents`, `listEmployees` | Beta | Beta's own project only. Incident count 0. Employee count 0 |
| Same getters and `readDocumentFile` | Agency, before any share | `not_found` |
| `getContractorSummary` | Agency, share pending | `not_found` |
| `getContractorSummary` after Alpha accepted | Agency | Allowed. `openIncidents=1`, injury count 1. JSON had no narrative, no employee name, no file title |
| `getIncident`, `readDocumentFile` after the share | Agency | `not_found` |
| `getIncident` for the admin's incident | Alpha worker | `not_found` |
| HTTP `GET` Alpha project, incident, employee, meeting, document, and `/api/documents/{id}` | Beta session | 404. No Alpha marker in the body |
| HTTP `GET /app/projects/{alpha}` and `/app/incidents/{alpha}` | Agency session | 307 to `/app` |
| HTTP `GET /app/contractors/{alpha}` | Agency session | 200, H1 "Alpha Concrete", narrative absent |
| HTTP `GET /app/contractors/{beta}` | Agency session | 404 |
| HTTP `GET /api/documents/{alpha}` | Anonymous, Beta, Agency | 401, 404, 404. Only Alpha's session returned the file bytes |
| Unscoped `incidentReport.findMany()` as the app database role | database | Returned Alpha's narrative. `pg_policy` count was 0 |

The record layer did not leak. Two account-layer probes did.

## Findings

### S1 — Critical — Admin of company B can set a password that opens company A

**Evidence.** `inviteMember` (`src/lib/services/accounts.ts` lines 144–156) looks up `users` by email. If the person exists and is not already in the caller's org, it creates a membership and does not change the password. `adminSetPassword` (lines 192–204) then updates `users.password_hash` and increments `session_version` for any user who has a membership in the caller's org. `createAdminResetLink` (`src/lib/services/password-reset.ts` lines 69–79) mints a reset token for that same user id. `resetPasswordWithToken` (lines 94–112) sets the global password.

The probe invited Alpha's worker into Beta, then set a new password from Beta. `authenticate` succeeded with the new password and failed with the old one. The worker's memberships, oldest first, were Alpha then Beta. `getActor` uses the oldest membership when the cookie is absent (`src/lib/session.ts` lines 25–27).

HTTP: signing in as that worker with Beta's new password returned a session. `GET /app` and `GET /app/projects/{alpha}` were 200 and the project H1 was `ALPHA-ONLY-MARKET-STREET`. The same worker still received 404 for the admin's incident, so worker-level incident hiding held. The company project list did not.

A second probe used Beta's admin reset link on another Alpha worker and then `resetPasswordWithToken`. Sign-in with the new password succeeded. The old password was rejected.

**Fix.** If the email already belongs to a user, do not create a membership from `inviteMember`. Return `email_taken`, which sign-up already does. Refuse `adminSetPassword`, `createAdminResetLink`, and `revokeSessions` when the target user has a membership outside the caller's organization. A later invite table can let the person accept while they are signed in, without the inviter ever setting the password. Do not ship multi-company membership until that accept step exists.

### S2 — High — No database tenant enforcement

**Evidence.** On `calsite_audit`, 73 public tables, including `incident_reports` and `safety_documents`, have `relrowsecurity = false`. Policy count 0. The only immutability trigger is `signature_events_no_update_delete`. An unscoped Prisma `findMany` on incidents returned Alpha's description using the same database role the app uses.

HTTP and service calls from Beta and the agency did not return that row. The gap is defense in depth: any missed `organizationId` filter, or anyone with the database URL, reads every tenant. The Owner's release bar requires enforcement in the database as well as the app.

**Fix.** Phase 7, after the app sets a transaction-local tenant id on every query. `ENABLE` and `FORCE ROW LEVEL SECURITY` on tenant tables. Catalog tables stay world-readable. Rehearse on a Neon branch. A wrong policy will fail closed.

### S3 — High — No admin MFA

**Evidence.** Repository search for MFA, TOTP, and WebAuthn found no matches. The only factor is the password. Session lifetime is 12 hours.

**Fix.** TOTP for `ADMIN` inside the current Auth.js credentials flow, plus hashed recovery codes. Do not move login to a new vendor for this. Required before any production release of the new portals. Cost is library-only if SMS is not used. See the approval list in `06-phased-plan.md`.

### S4 — Medium — Audit events can be updated

**Evidence.** `/app/audit` tells admins they cannot edit past events. `listAudit` (`src/lib/services/regulatory.ts` lines 450–457) is admin-only and returns 100 rows. There is no trigger on `audit_events`. `tests/platform.test.ts` updates `audit_events.created_at` in a test, which succeeds. `signature_events` is the table that rejects updates.

**Fix.** Add the same style of trigger used for signature events. Do not offer an edit UI.

### S5 — Medium — Files are plaintext bytea, 8 MB, and object storage does not upload

**Evidence.** `createDocument` writes `content_bytes` (`src/lib/services/work.ts` around the document create). `src/lib/storage.ts` lines 41–54: the object store throws `storage_unconfigured` even when the four `OBJECT_STORAGE_*` variables are present. Download is authenticated and org-scoped; that part held in the HTTP pass (Alpha 200 with bytes, everyone else 401 or 404).

The app does not set `sslmode`. This local URL had no TLS. Production TLS depends on the host URL. This pass did not read the Neon connection string.

**Fix.** Keep database blobs for small files until the Owner picks a bucket. Force `sslmode=require` on production `DATABASE_URL` if it is not already. Application-level encryption of bytea is optional once the bucket exists and the disk is encrypted; do not claim at-rest encryption for file bytes today beyond whatever the database host provides. This audit did not verify the host.

### S6 — Low — Check-then-update is not a single predicate

**Evidence.** `archiveProject` and similar functions call `requireProject` (filter `id` plus `organizationId`) and then `update({ where: { id } })`. In this pass the check returned `not_found` for Beta, and the row did not change. A concurrent move of `organization_id` is not possible today because nothing updates that column. The pattern is still weaker than `updateMany({ where: { id, organizationId } })`.

**Fix.** Use the organization id in the write predicate when those functions are next touched. Not a separate emergency PR.

### S7 — Low — Verify route returns 200 for an id the company does not have

**Evidence.** Beta's session `GET /api/sign/verify/anything` returned HTTP 200. Anonymous calls returned 401. The handler (`src/app/api/sign/verify/[recordId]/route.ts`) loads `verifyOrganization(actor.organizationId, recordId)` (`src/lib/services/crew-sign.ts` lines 1088–1105), so the query is the caller's organization, not Alpha's. The crawl log stored the status code and not the JSON body, so this pass does not quote the payload. A miss still answers 200 instead of 404, unlike `GET /api/documents/[id]`.

**Fix.** Return 404 when that organization has no signed record for the id.

### S8 — Medium — Legacy actions stay registered while the UI is hidden

**Evidence.** The flag rewrites pages to `/legacy-hidden`, which 404s. The server actions for bids, permits, contracts, and solicitations are still exported. A signed-in client that knows the action id can still call them. Existing tests show those services enforce org scope and role. This is not a cross-tenant leak. It is hidden functionality that still runs.

**Fix.** Keep the flag. In the action wrappers for legacy modules, return not-found when the flag is off, matching the page. Do not delete the code in Phase 2.

### S9 — Info — Production build migrates the database

**Evidence.** `netlify.toml` lines 22–23 set the production command to `npx prisma migrate deploy && npm run build`. This phase did not deploy.

**Fix.** Treat every migration PR as a production schema change. Branch the Neon project first. The Owner accepts the deploy.

## Controls that held

- Bcrypt passwords. Failed sign-in is rate-limited in Postgres (`login_attempts`, `rate_limit_events`).
- Cookie sessions. Auth.js origin checks apply to server actions. This pass did not bypass them.
- Workers cannot read another worker's incident or investigation notes (service result and HTTP 404).
- Agency route policy redirects contractor record URLs.
- Share default is deny. Summary after accept is counts plus license number, DIR number, and EMR. Those fields are intentional in `SummaryGrid`. They are still more than "counts only" and should be called out when grants are designed. They are not incident narratives.
- Document download is org-scoped.
- Kiosk tokens are stored as SHA-256. A bad token 404s.
- Security headers: CSP with nonce, `frame-ancestors 'none'`, HSTS, `X-Frame-Options: DENY`, `nosniff` (`src/lib/security-headers.ts` and `src/proxy.ts`). Styles still allow `unsafe-inline`.
- Webhook without `STRIPE_WEBHOOK_SECRET` returned 503 and did not write a billing row. The missing-signature 400 branch was not executed here because the secret was unset.
- Account deletion of a sign-in does not delete company safety records (covered by passing `tests/account-deletion.test.ts`). There is no retention schedule in code.
- No MFA, no documented restore drill against production in this pass, no secret values committed in `.env.example`. `.env` is gitignored. This pass did not scan the Neon dashboard or Netlify env list.

## Release bar from the Owner, scored now

| Control | Now |
| --- | --- |
| Company data isolation | App layer held for records. Failed for global passwords (S1). Database layer absent (S2) |
| RBAC | Three roles, enforced in services. Not the future matrix |
| Project and org permissions at the database | Absent |
| Secure document storage | Authenticated and scoped. Plaintext bytea, 8 MB |
| Encryption in transit | Code does not force TLS to Postgres. Browser HSTS is set |
| Encryption at rest | Not verified on Neon. Not applied by the app to file bytes |
| Admin MFA | Absent |
| Audit trails | Present, not immutable (S4) |
| Backup and DR | Runbook only. Production not inspected |
| Retention and deletion | Sign-in deletion and a public request form. Company records remain. No schedule |
| Employee privacy | Workers see redacted contact fields. Investigation notes hidden from workers |
| Accessibility | Skip link, labels, focus outline. Not a WCAG audit. `docs/OPERATIONS.md` says the same |
