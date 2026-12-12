# 02 — Database

Source of truth for this audit: `prisma/schema.prisma` and the 14 migration directories. The local audit database `calsite_audit` had all 14 applied. Production Neon project `late-sun-45003052` was not connected and was not migrated.

## Engine

PostgreSQL via Prisma 6.19.3. The app role used locally was the table owner. Row-level security is off on every public table (`relrowsecurity = false`, `relforcerowsecurity = false`, `pg_policy` count 0). The schema comment says tenant rows carry `organizationId`. That is an application convention, not a database policy.

One custom trigger exists: `signature_events_no_update_delete` on `signature_events`, created in `prisma/migrations/20261124230000_crew_sign/migration.sql`. It rejects `UPDATE` and `DELETE`. View `v_signed_export` is created in the same migration.

## Migrations

| Directory | What it adds |
| --- | --- |
| `20261102161749_init` | Core orgs, users, memberships, projects, employees, meetings, training, inspections, findings, corrective actions, incidents, documents, regulatory catalog, audit, tasks |
| `20261102163827_phase2_reviews_permits_sessions` | Reviews, permits, session version |
| `20261102165845_phase3_public_works_plans` | Public works, heat, smoke |
| `20261102170842_phase4_permits_closeout` | City sources, local rules, closeout |
| `20261102171739_phase5_reporting_packets` | Evidence packets |
| `20261102173325_phase6_contract_documents` | Contract documents and drafts |
| `20261102214955_iipp_vault_tailgates` | IIPP revisions and tailgate fields |
| `20261124230000_crew_sign` | Signatures, kiosk, consent, immutability trigger, export view |
| `20261124234500_crew_sign_guards` | Further signature guards |
| `20261125013718_password_reset_geolocation` | Reset tokens, incident geo fields |
| `20261203093755_bid_desk` | Bids, EMR columns on organizations |
| `20261210080000_rate_limit_events` | Rate-limit rows |
| `20261210090000_platform_agency_billing` | `OrgKind`, plans, subscriptions, solicitations, `ComplianceShare` |
| `20261212060000_account_closure_deletion_requests` | `organizations.closed_at`, `deletion_requests` |

`netlify.toml` runs `npx prisma migrate deploy` as the production build command. A migration that lands on `main` is applied to the production database during that build. Deploy previews use the plain build and do not migrate.

## Tenant columns

Almost every company record has `organization_id` with `ON DELETE RESTRICT` back to `organizations`. Exceptions that are still tenant data, with a different shape:

| Table | Tenant key | Notes |
| --- | --- | --- |
| `organizations` | `id` | `kind` is `CONTRACTOR` or `AGENCY`. `closed_at` closes the workspace |
| `users` | none | Global login. One password hash, one `session_version` |
| `memberships` | `organization_id` | Unique `(user_id, organization_id)`. Role is `ADMIN`, `SAFETY_MANAGER`, or `WORKER` |
| `iipp_elements` | none | Child of `iipp_programs`, which is unique per organization. Procedures live here |
| `compliance_shares` | `agency_org_id`, `contractor_org_id` | Unique pair. Status `PENDING`, `ACTIVE`, `DECLINED`, `REVOKED` |
| `solicitation_responses` | `contractor_org_id` plus the solicitation's `organization_id` | |
| `kiosk_attempts` | none | Throttle rows for a kiosk |
| `login_attempts` | none | Keyed by email |
| `password_reset_tokens` | `user_id` | Global to the person |
| `billing_events` | `organization_id` nullable | Stripe idempotency ledger |
| `deletion_requests` | none | Public form. IP stored as SHA-256 |
| `rate_limit_events` | none | Key is a hash of the client address |

Shared reference data, not tenant data: `agencies`, `jurisdictions`, `regulatory_sources`, `regulatory_versions`, `regulatory_requirements`, `regulatory_changes`, `requirement_triggers`, `requirement_exceptions`, `requirement_evidence_types`, `requirement_applicability_rules`.

Company tables that do have `organization_id` include projects, employees, project assignments, meetings, attendance, acknowledgments, training, inspections, findings, corrective actions, incidents, documents, IIPP program/revisions/submittals, requirements, evidence links, tasks, license checks, reviews, permits, city sources, local rules, closeout, heat, smoke, public works, payroll drafts, packets and packet items, contracts, consent texts, signer credentials, kiosk links, signature events and voids, signed PDFs, paper originals, sign requests, bids and bid children, solicitations and addenda, subscriptions, and audit events.

`safety_documents.content_bytes` holds the file. There is no encryption column. `storage_provider` is `DATABASE` or `OBJECT`. Object keys are unused because upload fails closed.

## Gaps for two portals

The current model can represent one contractor company and one agency company. It cannot represent the Owner's portals without new tables. Do not split or rename the existing safety tables.

| Need | Gap |
| --- | --- |
| Project belongs to a contractor and is visible to an org only by grant | `projects.organization_id` is the contractor. There is no project-level grant. A share is company-wide |
| Org has its own projects (oversight jobs) | An agency has no project rows. Route policy blocks `/app/projects` |
| Per-category share (docs, training, inspections, incidents) | `compliance_shares` is one status for the whole company, and the summary is counts |
| Subcontractor company | A sub is a worker type on an employee, not an organization |
| Roles: superintendent, field worker, sub login, org reviewer, platform admin | `MembershipRole` has three values. Field worker is `WORKER`. There is no platform staff table |
| Project safety passport | Kiosk link is one token per project, hashed. It is not an authorized read-only passport |
| Corrective action assigned to a user | `responsible_name` is text |
| Notification rules and dedup | No table |
| AI drafts awaiting human accept | No table. Official records are written directly by services |
| Evidence package as a frozen PDF with an index | `evidence_packets` is a title plus ordered links |
| Safety library entries with citations and limitations | Guides are TypeScript. The regulatory catalog is the closer model and is only partly filled |
| File bytes outside the database | `content_bytes` bytea |
| Password that cannot cross companies | `users.password_hash` is global. This is finding S1 |
| Database-enforced tenant scope | No RLS, no `FORCE ROW LEVEL SECURITY` |

## Additive migration plan

Rules: no drops, no retypes of existing columns, no backfill that rewrites customer rows in place, a Neon branch taken before each production migrate, and the production build migrates on deploy so each migration ships only when the Owner has accepted that deploy.

Proposed order. Each step is its own migration directory and its own PR.

1. **Identity guard, no schema change.** Application-only. Stop attaching an existing user and stop resetting a password that unlocks another company. This is the first Phase 2 PR. It does not need a migration.
2. **Pending invite.** New table `organization_invites` (`id`, `organization_id`, `email`, `role`, `token_hash`, `expires_at`, `accepted_at`). Existing `memberships` stay. Accepting an invite while signed in creates the membership and does not change `password_hash`.
3. **Role extension.** Add enum values `SUPERINTENDENT`, `FIELD`, `SUB_USER`, `ORG_REVIEWER`. Do not remove `WORKER`. Map `WORKER` to field worker in the app. Adding an enum value in Postgres is additive.
4. **Share grants.** New table `share_grants` (`id`, `compliance_share_id`, `scope` enum such as `SUMMARY`, `TRAINING_STATUS`, `INSPECTION_STATUS`, `DOCUMENTS`, `INCIDENTS`, `project_id` nullable). Default for existing ACTIVE shares: `SUMMARY` only, which matches what the summary already returns. Do not widen existing shares.
5. **Org projects.** New nullable `projects.oversight_organization_id` left null for every current row. Contractor `organization_id` stays the owner. A later policy can allow an agency to read a project only when a grant names it.
6. **Passport.** New table `project_passports` (`project_id`, `token_hash`, `revoked_at`) distinct from `kiosk_links`, so field signing and read-only passport access can be revoked separately.
7. **Notifications.** New tables `notification_rules` and `notification_deliveries` with a unique key on `(organization_id, rule, entity_id, channel, window_start)` for dedup.
8. **AI drafts.** New table `ai_drafts` (`organization_id`, `kind`, `body`, `status` default `PENDING_REVIEW`, `accepted_record_id` nullable). Accepting a draft is the only path that writes an official meeting, inspection, or incident.
9. **RLS, after the app sets the tenant.** Enable RLS and `FORCE ROW LEVEL SECURITY` on tenant tables. Policies compare `organization_id` (or `agency_org_id` / `contractor_org_id` / program ownership for `iipp_elements`) to a transaction setting the app sets on every request. The table owner must not bypass RLS (`FORCE`). Catalog tables stay readable by every tenant. Ship this only after a branch restore has been rehearsed, because a wrong policy fails closed and takes the site down.
10. **Audit immutability.** A trigger on `audit_events` matching the signature-event trigger. No backfill.

Do not drop bid, contract, permit, or solicitation tables while the legacy flag exists. Hiding them is already the Phase 0 behavior.

## Backup before each step

`docs/OPERATIONS.md` already says to dump with `pg_dump` and to use the provider's snapshots. For Neon, take a branch of `late-sun-45003052` and run the migration on the branch first. This audit did not create that branch and did not inspect the project's plan or backup settings. Files live in `safety_documents`, so a database dump is the file backup until object storage exists.
