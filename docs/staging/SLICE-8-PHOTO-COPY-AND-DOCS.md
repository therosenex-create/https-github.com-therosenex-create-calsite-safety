# Slice 8 — Photo screen copy and documentation truth

Staging only. Draft pull request #56. Not for production publish.

## What changed

- The inspection photo screen keeps one statement that photos need a connection, in English and Spanish.
- Camera and library choices are FieldBrim controls. The visible text is translated. The existing file inputs, `capture="environment"`, accepted types, 8 MB limit, retry, and upload path stay in place.
- `Permissions-Policy` still sets `camera=()`. `getUserMedia` was not added. Photos are not queued.
- README, PROGRESS, the launch readiness checklist, the batched publish note, and the pilot checklist now match the current app: Next.js 16, CI Playwright, billing code present but not enforced, tenant isolation with the owner-client bypass and no `FORCE ROW LEVEL SECURITY`, staging slices 1 through 7, and production publish still needing Owner approval.
- No migration was required.

## Outstanding

- Check-in still needs a connection.
- Photos still need a connection.
- Reminder text has no translation path.
- The reminder job still has no host scheduler.
- Production publish still needs Owner approval.
