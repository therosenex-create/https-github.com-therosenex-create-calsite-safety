# FieldBrim release candidate — staging review

Branch `cursor/fieldbrim-visual-redesign-0268`. Pull request #58. This commit is not a `[publish]` commit. Production was not published.

## What this release candidate adds

- Public browser titles and descriptions follow the EN/ES cookie. No `/es` routes were added.
- Workforce and document pages use the department names from the new shell.
- Public demo and inquiry forms from the website work, restyled to the redesign. Submissions post to the Netlify Forms skeleton in `public/__forms.html`.
- A Netlify scheduled function calls `POST /api/jobs/reminders` once a day at 14:00 UTC. If `REMINDER_JOB_SECRET` or the site URL is missing, the function logs a skip and does not call the app.
- Free, reversible production headers and files: marketing cache headers, deploy-preview `noindex`, and `/.well-known/security.txt`.

## Commands and results

Local production build on this branch:

| Command | Result |
| --- | --- |
| `npm run lint` | Passed |
| `npm run typecheck` | Passed |
| `npm test` | 44 files, 191 tests passed |
| `npm run build` | Passed |
| `npm run test:e2e` | 38 passed |

## Form delivery

Local and CI submits cannot reach Netlify Forms. Those submits show the fallback message and do not claim delivery. After the Owner turns on form detection, redeploys, and adds a notification to `info@fieldbrim.com`, a real submit is required to confirm email delivery.

## Out of scope on this branch

- No `[publish]` commit and no merge to `main`
- Billing enforcement and Stripe live keys were not enabled
- No database migration
- Netlify site `stellular-meerkat-c8f2ae` was not changed
- Form detection was not switched on from this branch
