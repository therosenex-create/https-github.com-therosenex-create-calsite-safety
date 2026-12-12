# 01 — Feature inventory

Audited commit: `a3cef2bbb546`. Local app: Next.js 16.5.1 dev server at `http://127.0.0.1:3000`, database `calsite_audit` on Postgres 16, synthetic companies only. `LEGACY_NON_SAFETY_FEATURES` was unset, which the code treats as off.

A second dev server with the flag on could not be started. Next.js locks one `next dev` process per directory, and the first server was left running. Flag-on rendering was not observed. Unit tests in `tests/phase0-scope.test.ts` passed and assert that those paths are hidden only when the flag is off.

Server actions were not replayed as raw Next.js action posts. Each action in `src/server/actions.ts` is a thin wrapper around a service in `src/lib/services/`. Cross-tenant mutations were called on those services. The HTTP pass then loaded the pages and REST routes with real session cookies.

Status words:

- **working** — this pass got the expected response for the current feature.
- **partial** — the screen or service responded, and a gap in that same feature was confirmed.
- **broken** — 500, or a write that changed another company's row. None in this pass.
- **hidden-legacy** — 404 while the legacy flag was off. Code and tables remain.

## Owner module map

| Owner module | Now | Status | Where |
| --- | --- | --- | --- |
| Contractor workspace | Sign-up creates an org, admin membership, trial subscription, and IIPP shell | working | `/sign-up`, `registerCompany` |
| Dashboard (tasks, missing docs, renewals, activity) | Counts for projects, jurisdiction gaps, open actions, imminent findings, incidents, tasks, IIPP state, tailgate cadence. Not a full activity feed | partial | `/app` |
| Company profile | Name, address, CSLB and DIR numbers, EMR on Settings. EMR editor is on Settings, not the bid desk | partial | `/app/settings` |
| Employee directory | List, detail, archive. Workers see redacted phone and email | working | `/app/employees` |
| Sub directory | `WorkerType` includes `SUBCONTRACTOR` and `SUB_1099` on the employee row. No separate sub company directory | partial | `Employee` model |
| Multiple projects | Create, edit, archive, crew assignment | working | `/app/projects` |
| Project safety docs | Files can be tied to a project. No required-document checklist per project | partial | `/app/documents`, project page |
| IIPP | Element vault mapped to 8 CCR §3203 headings, revisions, submittals, print view | working | `/app/iipp` |
| Tailgates and attendance | Tailgate list, meeting record, checkbox attendance, kiosk signatures | working | `/app/tailgates`, `/app/meetings`, `/k/[token]` |
| Training and certs | Records with optional expiration. Project page lists expirations inside 30 days. No reminder sender | partial | `/app/training` |
| Inspections | Records, category checklists, findings | working | `/app/inspections` |
| Hazards | Tailgate `hazards` text and inspection findings. No hazard register | partial | meeting form, findings |
| Incidents | Create and update. Workers see only their own. Investigation notes hidden from workers | working | `/app/incidents` |
| Corrective actions | Tied to findings, evidence note required to complete, opens a task | working | inspection detail |
| Document storage | PDF, JPEG, PNG, WEBP, text. 8 MB in Postgres. Object storage throws `storage_unconfigured` | partial | `/app/documents`, `GET /api/documents/[id]` |
| Expiration alerts | 30-day training list on the project dashboard only | partial | `getProjectDashboard` |
| Reports and PDF exports | Print views for meeting, inspection, incident, IIPP, packet. No report builder | partial | `*/print` |
| Audit history | Latest 100 events, admin only | partial | `/app/audit` |
| Org registration and invitations | Agency sign-up works. Solicitation UI is hidden, so the usual path into a share is not on screen | partial | `/sign-up?type=agency`, `/app/contractors` |
| Org multi-project admin | Agency is redirected away from `/app/projects` | missing | `route-policy.ts` |
| Explicit share permissions | One share per agency/contractor pair. Contractor must accept. Not per document or per project | partial | `/app/sharing`, `/app/contractors` |
| Org status views | After accept: counts, license, DIR, EMR, incident counts by type. Not rows | partial | `/app/contractors/[id]` |
| Training, inspections, meetings, corrective actions, expiring docs for an org | Counts only, and only while the share is active | partial | `computeSummary` |
| Incidents for an org | Type counts for 365 days. Narrative and file denied in this pass | partial | same |
| Org reporting and export | Dashboard cards. No export file | partial | `/app` for an agency |
| Field daily checklists | Inspection checklist, online | partial | inspection form |
| Field tailgate, attendance, e-sign | Kiosk flow. Invalid token returned 404. Happy path is covered by passing `tests/crew-sign.test.ts`, not by a browser walkthrough in this pass | partial | `/k/[token]` |
| Field photos | JPEG upload as a document. No camera capture | missing | — |
| Field QR access | Kiosk QR for a project token. Not a safety passport | partial | project page, `rotateKiosk` |
| English and Spanish | Locale cookie toggles EN/ES on the shell | working | `setLocaleAction` |
| Offline capture and sync | Service worker caches static files and `offline.html` only. Page copy says records are not saved on the phone | missing | `public/sw.js`, `/install` |
| AI safety assistant | Not present. Bid assistant calls Claude when `ANTHROPIC_API_KEY` is set, and that UI is hidden-legacy | missing | `src/lib/bid-assist.ts` |
| Evidence-package PDF with index | Evidence packet is a titled list and an HTML print view. Footer says it is not a filing | partial | `/app/packets` |
| Project safety passport | Not present | missing | — |
| California safety library | Eight in-app guides (how to use, IIPP, tailgates, heat, falls, excavation, incidents, licenses). Catalog is partial Title 8 and is empty until seed | partial | `/app/guidance`, `/app/regulatory` |
| Notification engine | Mailer can send reset and invite mail through Resend when configured. No deduped alert rules. Default mailer records that nothing was sent | missing | `src/lib/mailer.ts` |

Trade topics named in the order (fencing, concrete, earthwork, road, drainage, painting, equipment, traffic control, excavation) are not a library. Excavation and heat have short guides. The rest are absent.

## Public pages

| Path | HTTP | Status | Notes |
| --- | --- | --- | --- |
| `/` | 200 | working | H1: "AI-powered Construction Safety Compliance and Reporting Platform". Shell banner states guidance is not legal advice and not an agency determination. |
| `/sign-in` | 200 | working | Email and password. |
| `/sign-up` | 200 | working | Contractor or agency. |
| `/pricing` | 200 | working | Five plans. Amounts match `PLANS` in `src/lib/billing/plans.ts`. |
| `/privacy` | 200 | working | Contact `info@rosenex.co`. |
| `/terms` | 200 | working | |
| `/forgot-password` | 200 | working | Sends mail only when Resend and a site URL are set. |
| `/reset-password` | 200 | working | Token form. A bad or missing token is handled in the action. |
| `/install` | 200 | working | Says records are not stored for offline use. |
| `/offline.html` | 200 | working | Static offline notice. |
| `/manifest.webmanifest` | 200 | working | |
| `/bids` | 404 | hidden-legacy | Public bid list. |
| `/legacy-hidden` | 404 | working | Rewrite target calls `notFound()`. |

## Signed-in contractor pages

Signed in as the admin of synthetic company Alpha. Alpha's project title was `ALPHA-ONLY-MARKET-STREET`.

| Path | HTTP | Status | Owner module |
| --- | --- | --- | --- |
| `/app` | 200 | partial | Dashboard. H1 "Work queue". Shows Alpha's project marker. |
| `/app/projects` | 200 | working | Projects |
| `/app/projects/{alpha}` | 200 | working | H1 was the Alpha project name |
| `/app/projects/{beta}` | 404 | working | Other company denied |
| `/app/employees` | 200 | working | People |
| `/app/employees/{alpha employee}` | 200 | working | Detail form. Beta's session got 404 for this id |
| `/app/employees/{id}/enroll` | 200 | working | Crew Sign enrollment screen opened. Enrollment was not submitted in the browser |
| `/app/tailgates` | 200 | working | Tailgates |
| `/app/meetings` | 200 | working | Same records. Omitted from the nav on purpose (`navigation.ts`) |
| `/app/meetings/{alpha}` | 200 | working | H1 `ALPHA-ONLY-TAILGATE` |
| `/app/meetings/{id}/print` | 200 | working | Print view |
| `/app/training` | 200 | partial | List rendered. No training row was created in the fixture, and no reminder exists |
| `/app/inspections` | 200 | working | |
| `/app/inspections/{alpha}` | 200 | working | H1 "Housekeeping" |
| `/app/inspections/{id}/print` | 200 | working | |
| `/app/incidents` | 200 | working | |
| `/app/incidents/{alpha}` | 200 | working | Body contained the Alpha narrative for the Alpha admin |
| `/app/incidents/{id}/print` | 200 | working | |
| `/app/documents` | 200 | partial | List works. Storage is Postgres, 8 MB |
| `/app/documents/{alpha}` | 200 | working | H1 `ALPHA-ONLY-FILE` |
| `/app/iipp` | 200 | working | Vault |
| `/app/iipp/print` | 200 | working | |
| `/app/packets` | 200 | partial | Empty list rendered. A packet is not an indexed evidence PDF |
| `/app/heat` | 200 | partial | Company heat plan screen. No weather lookup |
| `/app/smoke` | 200 | partial | Company smoke plan. App does not read AQI |
| `/app/regulatory` | 200 | partial | Page rendered. Catalog tables were empty because this database was not seeded |
| `/app/regulatory/reviews` | 200 | partial | Review queue screen. No catalog rows |
| `/app/guidance` | 200 | partial | Eight static guides, not the trade library |
| `/app/sign` | 200 | working | "Awaiting your signature" queue. Empty in this fixture |
| `/app/sign/verify` | 200 | working | Chain verify screen |
| `/app/sharing` | 200 | working | Contractor side of ComplianceShare |
| `/app/billing` | 200 | partial | Plan screen rendered. Stripe was not configured. Webhook POST returned 503 `not_configured` |
| `/app/settings` | 200 | working | Includes the EMR editor |
| `/app/audit` | 200 | partial | Admin log, latest 100 |
| `/app/contractors` | 307 to `/app` | working | Agency route. Contractors are redirected |
| `/app/solicitations` | 404 | hidden-legacy | |
| `/app/bids` | 404 | hidden-legacy | |
| `/app/opportunities` | 404 | hidden-legacy | |
| `/app/public-works` | 404 | hidden-legacy | |
| `/app/contracts` | 404 | hidden-legacy | |
| `/app/licensing` | 404 | hidden-legacy | |
| `/app/permits` | 404 | hidden-legacy | |
| `/app/jurisdictions` | 404 | hidden-legacy | |
| `/app/local-rules` | 404 | hidden-legacy | |

Page files that exist and were not opened, because the fixture had no row or the flag hid the parent:

- `/app/training/[id]`
- `/app/packets/[id]` and `/app/packets/[id]/print`
- `/app/regulatory/requirements/[id]` and `/app/regulatory/sources/[id]`
- `/app/guidance/[slug]`
- `/app/bids/[id]`, `/app/bids/[id]/print`, `/app/bids/prequal` (hidden-legacy; parent `/app/bids` was 404)
- `/app/opportunities/[id]`, `/app/solicitations/[id]`, `/app/public-works/print`, `/app/contracts/[id]` (same)

Those detail pages are not marked working.

## Agency session

Signed in as "City of Audit Public Works". Alpha had accepted a share. Beta had no share.

| Path | HTTP | What came back |
| --- | --- | --- |
| `/app` | 200 | H1 "Organization overview". No Alpha narrative |
| `/app/contractors` | 200 | Contractor list |
| `/app/contractors/{alpha}` | 200 | H1 "Alpha Concrete". Body did not contain `ALPHA-ONLY-REBAR-NARRATIVE` or the file bytes |
| `/app/contractors/{beta}` | 404 | No share, no hint |
| `/app/solicitations` | 404 | Hidden-legacy, so the agency cannot open solicitation admin in the default UI |
| `/app/audit` | 200 | Agency's own log |
| `/app/settings` | 200 | |
| `/app/billing` | 200 | Organization Standard trial screen |
| `/app/guidance` | 200 | |
| `/app/projects` and `/app/projects/{alpha}` | 307 to `/app` | Route policy |
| `/app/incidents/{alpha}` | 307 to `/app` | Route policy |
| `/app/sharing` | 307 to `/app` | Sharing screen is contractor-only |
| `/app/bids` | 404 | Hidden-legacy |
| `GET /api/documents/{alpha}` | 404 | File bytes were not returned |

The summary service, called directly, returned `openIncidents=1` and an injury count of 1, and the JSON did not contain the narrative, the employee name, or the file title. That matches the page.

## APIs

| Route | Unauthenticated | Alpha (owner) | Beta | Agency | Status |
| --- | --- | --- | --- | --- | --- |
| `GET /api/health` | 200 `db: up` | 200 | — | — | working |
| `GET /api/documents/[id]` | 401 | 200 and the response body contained `ALPHA-ONLY-FILE-BYTES` | 404 | 404 | working |
| `GET /api/sign/pdf/[id]` | 401 | not called with a real signed-pdf id | — | — | partial |
| `GET /api/sign/verify/[recordId]` | 401 | not called with a real chain id | 200 for a fake id. Handler scopes to the caller's org. Body was not stored | — | partial |
| `GET /api/sign/poster/[token]` | 401 | not called | — | — | partial |
| `GET /api/billing/webhook` | 405 | — | — | — | working |
| `POST /api/billing/webhook` with no signature | 503 `not_configured` | — | — | — | partial |

`GET /api/sign/verify/anything` as Beta returned HTTP 200. The handler queries the caller's organization only. The crawl did not store the JSON body. The route requires a session and rejects workers with 403. It does not 404 an unknown id. That is finding S7, low severity, and it is not by itself a cross-tenant read.

`POST /api/auth/[...nextauth]` is Auth.js. All four sign-ins in this pass returned 302 and a session cookie. The taken-over worker's cookie then loaded Alpha's project list. That result is finding S1.

Kiosk `GET /k/not-a-real-token` returned 404. Child routes `/k/[token]/paper`, `/visitor`, and `/w/[employeeId]` were not opened. `tests/crew-sign.test.ts` passed inside the 135-test run. This pass did not click through a live kiosk.

## Server actions

110 exported actions. Isolation for the safety mutations was tested through the services they call. None of these were submitted as browser form posts in this pass, except sign-in, which uses `signInAction`.

### `src/server/actions.ts` (82)

Account and session: `setLocaleAction`, `signOutAction`, `switchOrgAction`, `signInAction`, `signUpAction`, `forgotPasswordAction`, `resetPasswordAction`, `adminResetLinkAction`, `updateOrgAction`, `licenseCheckAction`, `inviteAction`, `roleAction`, `passwordAction`, `deleteAccountAction`, `deletionRequestAction`, `revokeSelfAction`, `revokeMemberAction`, `adminPasswordAction`, `emrStatisticAction`.

`inviteAction`, `adminPasswordAction`, and `adminResetLinkAction` are the critical path. See finding S1. `emrStatisticAction` is working and is the Settings EMR editor. The prequal page that also edits EMR is hidden with bids.

Records: `createProjectAction`, `updateProjectAction`, `archiveProjectAction`, `assignCrewAction`, `removeCrewAction`, `createEmployeeAction`, `updateEmployeeAction`, `archiveEmployeeAction`, `createTailgateAction`, `createMeetingAction`, `updateMeetingAction`, `archiveMeetingAction`, `attendanceAction`, `acknowledgeAction`, `createTrainingAction`, `updateTrainingAction`, `archiveTrainingAction`, `createInspectionAction`, `updateInspectionAction`, `archiveInspectionAction`, `checklistAction`, `findingAction`, `findingStatusAction`, `correctiveActionCreate`, `correctiveActionUpdate`, `createIncidentAction`, `updateIncidentAction`, `createDocumentAction`, `archiveDocumentAction`.

Cross-tenant `updateProject`, `archiveProject`, `updateEmployee`, and `updateIncident` returned `not_found`. Alpha's name, incident text, and employee first name were unchanged afterward.

IIPP and catalog: `updateIippAction`, `publishIippAction`, `verifyIippAction`, `createIippSubmittalAction`, `setIippSubmittalStatusAction`, `assignRequirementAction`, `linkEvidenceAction`, `flagSourceAction`, `reviewAction`.

Legacy-hidden screens still have actions. They are reachable only if the flag is on or if a client posts the action while signed in. The flag hides routes. It does not delete the action. These stayed callable at the service layer in existing tests: `permitAction`, `heatPlanAction`, `smokePlanAction`, `publicWorksAction`, `payrollAction`, `citySourceAction`, `localRuleAction`, `closeoutAction`, `contractDocumentAction`, `contractDraftAction`, `contractAcceptAction`, `contractTaskAction`, `contractImpactAction`, `bidCreateAction`, `bidSettingsAction`, `bidAddendumAction`, `bidAcknowledgeAction`, `bidItemAction`, `bidItemDeleteAction`, `bidAssistAction`, `bidDraftItemsAction`, `bidConvertAction`, `prequalProfileAction`.

Packets: `packetAction`, `packetItemAction`.

### `src/server/kiosk-actions.ts` (5)

`kioskStartAction`, `kioskSignAction`, `kioskVisitorAction`, `kioskFinishAction`, `kioskPaperAction`. Token is the credential. Covered by the passing crew-sign tests. Not posted over HTTP here.

### `src/server/platform-actions.ts` (16)

`checkoutAction`, `billingPortalAction` — partial. Page loads. No Stripe key in this environment, so checkout was not completed.

`solicitationCreateAction`, `solicitationPublishAction`, `solicitationCloseAction`, `solicitationCancelAction`, `solicitationAddendumAction`, `solicitationAwardAction`, `opportunityJoinAction`, `opportunitySubmitAction`, `opportunityWithdrawAction`, `opportunityImportAction` — hidden-legacy in the UI. The service path was used in this pass to create one synthetic solicitation so the share could be tested. Award and sealed-bid behavior is covered by the passing `tests/platform.test.ts`.

`monitoringRequestAction`, `monitoringStopAction`, `shareRespondAction`, `shareRevokeAction` — working at the service layer. UI for the contractor share list returned 200. The agency solicitation screen that usually starts the request returned 404.

### `src/server/sign-actions.ts` (7)

`enrollSignerAction`, `revokeSignerAction`, `rotateKioskAction`, `disableKioskAction`, `createSignRequestAction`, `ownerSignAction`, `reviseTailgateAction`. Enrollment page returned 200. The signature itself was not drawn in the browser. Crew-sign tests passed.

## Navigation versus the Owner's nav

Contractor primary nav today: Dashboard, Projects, Tailgates, IIPP. Everything else is under "more", and Meetings is removed from that list even though `/app/meetings` works.

Owner's contractor nav (Dashboard, Projects, Employees & Crews, Safety Programs, Tailgate Meetings, Training, Inspections, Incidents, Corrective Actions, Documents, AI Safety Assistant, Reports, Company Settings) is not built. Corrective actions have no top-level route. AI and Reports do not exist as destinations.

Agency primary nav today, with the flag off: Dashboard, Contractors, Audit. Solicitations is filtered out. The Owner's organization nav (Organization Dashboard, Contractors, Projects, Safety Oversight, Document Review, Inspections, Corrective Actions, Incident Oversight, Reports & Analytics, Audit History, Organization Settings) is not built.

There is no separate field-user nav. Workers use the same shell with write actions removed.

## What not to rebuild

Keep, and extend: auth session, org kinds, the safety record services, ComplianceShare's accept/revoke rule, crew sign and its signature trigger, print views, the disclaimer banner, the EMR field on Settings, and the legacy flag. Do not add a second projects module, a second incident module, or a second file table.
