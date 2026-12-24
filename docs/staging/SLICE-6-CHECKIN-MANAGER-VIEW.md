# Slice 6 — Manager check-in view

Staging only. Draft pull request #56. Not for production publish.

## What changed

- Managers see who is currently checked in, grouped by project, with a live headcount for each project. The list stays inside the manager's own company.
- Workers still see only their own arrivals.
- An open check-in is flagged as a missed check-out when it stayed open past the end of the project's local day, or when it has been open for 16 hours or more. The record is not closed automatically. No email is sent.
- The existing reminder evaluation records the same flag in the in-app reminder list when a manager opens reminders or when the protected reminder job runs. No host scheduler was added.
- Managers can download a CSV of company arrivals for one project and date range. The file includes worker name, project, check-in, check-out, and whether location was recorded. It does not include coordinates. Values that start with `=`, `+`, `-`, or `@` are escaped.
- Times use the project timezone.
- English and Spanish copy was added.
- No migration was required.

## Tests

- `npm run lint`, `npm run typecheck`, `npm test` (183 tests), and `npm run build` passed.
- Playwright: 34 of 35 cases passed on the full run. One iPhone MFA enrollment timeout passed when re-run alone.

## Outstanding

- Missed check-out flags do not close the arrival. A worker or a later process still has to check out.
- The reminder job still has no host scheduler. Production scheduling needs Owner approval.
