# 04 — Roles and permissions

## Current matrix

`MembershipRole` is `ADMIN`, `SAFETY_MANAGER`, or `WORKER`. `OrgKind` is `CONTRACTOR` or `AGENCY`. A permission that is marked for one kind is denied on the other (`src/lib/authz.ts`).

| Permission | Admin | Safety manager | Worker | Contractor | Agency |
| --- | --- | --- | --- | --- | --- |
| read | yes | yes | yes | both | both |
| write_operations | yes | yes | no | yes | no |
| report_incident | yes | yes | yes | yes | no |
| acknowledge_meeting | yes | yes | yes | yes | no |
| manage_org, manage_members, manage_billing, manage_sharing | yes | no | no | sharing is contractor-only; the others are both kinds | |
| flag_source, respond_solicitations | yes | safety manager for solicitations only | no | yes | no |
| manage_solicitations | yes | yes | no | no | yes |
| view_monitoring | yes | yes | yes | no | yes |

`write_operations`, `flag_source`, `respond_solicitations`, and `manage_solicitations` also require a writable plan when `BILLING_ENFORCED=true`. Incident reporting, meeting acknowledgment, share revoke, and billing repair stay available on a lapsed plan. Billing enforcement defaults off, so every workspace currently has all features of its kind (`src/lib/billing/entitlements.ts`).

Extra rules outside the matrix:

- Workers list only their own incidents and do not receive investigation notes.
- Workers see coworker email and phone as null (`toEmployeeView`).
- `/app/audit` returns 404 unless the role is `ADMIN`.
- Agency users are redirected off contractor record routes. Contractor users are redirected off `/app/contractors`.
- Kiosk signing uses the project token and a per-worker PIN, not a membership session.
- There is no platform-admin role. Whoever has the database URL is outside the matrix.

`routeAllowed` is a prefix check. It is not the authorization boundary. Services are.

## Current share model

`ComplianceShare` is one row per agency and contractor. The agency can request it only if that contractor has a solicitation response with that agency. The contractor admin accepts, declines, or revokes. While `ACTIVE`, `computeSummary` returns counts, IIPP status, license number, DIR number, EMR, and incident counts by type. It does not return names, narratives, or files. This pass confirmed that. There is no grant for a single project or a single document. There is no "org reviewer can see training records but not incidents."

The agency UI that creates solicitations is hidden while the legacy flag is off. The share tables and `/app/contractors` still work.

## Proposed roles

Keep the three current values working. Add values only in the additive migration in `02-database.md`. Until that migration, map the Owner's names onto today's roles so Phase 2 does not invent a parallel login.

| Proposed role | Kind | Until the enum grows | After |
| --- | --- | --- | --- |
| Contractor admin | Contractor | `ADMIN` | `ADMIN` |
| Safety manager | Contractor | `SAFETY_MANAGER` | unchanged |
| Superintendent | Contractor | `SAFETY_MANAGER` (can write operations, cannot manage billing or members) | `SUPERINTENDENT`: write on assigned projects, no billing, no member admin |
| Field worker | Contractor | `WORKER` | `FIELD`: incidents, tailgate ack, assigned checklists. No directory contacts, no other people's incidents |
| Sub | Contractor | employee `WorkerType`, not a login | `SUB_USER`: one project, own orientation and sign-in, no company settings |
| Org admin | Agency | `ADMIN` | `ADMIN` on an agency |
| Org reviewer | Agency | `SAFETY_MANAGER` (can view monitoring, cannot manage members) | `ORG_REVIEWER`: read grants only |
| Platform admin | Rosenex | does not exist | A separate staff table, not a membership in a customer org. Out of Phase 2 |

Field workers and subs must not consume a paid seat. See `07-pricing-packaging.md`.

## Proposed permission matrix

Rows are the actions that matter for the two portals. "Own" means the caller's user id. "Assigned" means a project assignment. "Grant" means an active `share_grants` row.

| Action | Contractor admin | Safety manager | Superintendent | Field | Sub | Org admin | Org reviewer |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Company settings, billing, members | yes | no | no | no | no | yes, agency | no |
| All company projects | yes | yes | assigned | assigned | one project | grant only | grant only |
| Employees and subs directory | yes | yes | read assigned | no | no | no | no |
| Tailgate create | yes | yes | yes | yes | no | no | no |
| Tailgate sign | yes | yes | yes | own PIN | own PIN | no | no |
| Training records | write | write | read | own | own | grant | grant |
| Inspections and findings | write | write | write assigned | assigned checklists | no | grant | grant |
| Incidents | write all | write all | write assigned | own | own | grant | grant |
| Corrective actions | write | write | write assigned | update assigned | no | grant | grant |
| Documents | write | write | write assigned | add photo on assigned | no | grant | grant |
| IIPP publish | yes | yes | no | no | no | no | no |
| Share grants | yes | no | no | no | no | request | no |
| Revoke any grant | yes | no | no | no | no | stop own request | no |
| AI draft accept | yes | yes | yes, assigned | no | no | no | no |
| Audit read | yes | no | no | no | no | yes | no |

Org roles never receive `write_operations` on contractor tables. A grant is a read of a named scope. Revoke is immediate and does not delete the contractor's rows.

## Grant model

Keep `compliance_shares` as the relationship header (who asked, who accepted, when it was revoked). Add `share_grants` under it.

Scopes, all off until the contractor checks them:

- `SUMMARY` — today's counts. This is the only scope copied onto existing ACTIVE shares.
- `TRAINING_STATUS` — topic, date, expiration. Not the certificate file unless `DOCUMENTS` is also on.
- `INSPECTION_STATUS` — date, category, open finding counts. Not the narrative unless a later scope says so.
- `CORRECTIVE_STATUS` — open/closed and due date.
- `MEETING_STATUS` — date and topic, not the discussion text.
- `DOCUMENTS` — specific document ids or a project id, never the whole library by default.
- `INCIDENTS` — type, date, status. Narrative is a separate checkbox, default off.
- `PROJECT` — limits every scope above to one project.

The agency never gets a query path that selects contractor tables without a grant join. RLS in the later migration should encode the same predicate, not only the UI.

Passport access is not a share grant. It is a project token with its own revoke, and it shows only what the contractor marked passport-visible.

## What stays denied

- Automatic access because an org "has the job."
- A compliance score. The app already refuses one.
- Treating a stored license number or EMR as verified. Both stay self-reported.
- AI output becoming an official record without a person accepting the draft.
