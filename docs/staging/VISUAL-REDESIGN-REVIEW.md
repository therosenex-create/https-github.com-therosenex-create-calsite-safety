# FieldBrim visual redesign — staging review

Staging only. Branch `cursor/fieldbrim-visual-redesign-0268`. Draft pull request #58. Production was not published.

## CI for head `fd5fc94aab566892b89af3044862fe1fb12dfc55`

GitHub Actions run: https://github.com/therosenex-create/https-github.com-therosenex-create-calsite-safety/actions/runs/52203637975

| Check | Result |
| --- | --- |
| Dependency audit (production deps) | Passed |
| Lint, typecheck, unit/integration tests, build | Failed |
| Netlify deploy preview for `calsite-safety` | Ready at https://deploy-preview-58--calsite-safety.netlify.app |

The required job failed in **Unit and integration tests**. Lint, typecheck, migrations, and schema drift passed. Build and end-to-end smoke tests were skipped after that failure.

Failure:

```
tests/owner-client-allowlist.test.ts
owner-client company-data inventory
fails when a new owner-client query appears outside the allowlist
src/server/actions.ts was a new owner-client file
```

Cause: the sign-in landing helper queried `prisma.user` from `src/server/actions.ts`. That file is not on the production owner-client allowlist.

Fix on this branch: the same lookup now lives in `src/lib/services/accounts.ts`, which already owns that query. The allowlist was not widened.

## What changed in this review pass

- Replaced public marketing screenshots with captures of the redesigned product. The images omit the demonstration banner, Sign out, and the signed-in name. The homepage still labels the gallery as demonstration data.
- Added English and Spanish marketing captures for the feature pages.
- Spanish review used the existing EN/ES cookie switch. No `/es` routes were added.
- Removed feature-page copy that claimed Spanish pages lived at `/es` addresses.
- Administration page title now matches the department name.
- MFA: kept the duplicate-create race fix in `startTotp`. Restored the existing admin enrollment landing at `/app/mfa` because a client redirect from `/app` rendered a blank page. Who can sign in is unchanged. Workers and safety managers are still not asked for an authenticator. Enrollment is still required only for company admins who have not turned it on, which production already enforced in the app layout.

## Commands and results

Local production build on this staging branch, after the fixes above:

| Command | Result |
| --- | --- |
| `npm run lint` | Passed |
| `npm run typecheck` | Passed |
| `npm test` | 43 files, 188 tests passed |
| `npm run build` | Passed |
| `npm run test:e2e` | 35 passed |

## Pages reviewed

Public, English and Spanish:

- `/`
- `/features`
- `/features/tailgates`
- `/features/iipp`
- `/pricing`
- `/contact`
- `/help`
- `/sign-in`

Authenticated, Spanish:

- `/app` executive dashboard
- `/app/field-reports`
- `/app/safety`
- `/app/reports`
- `/app/employees`
- `/app/settings`
- Employee Today screen at phone width

Shared redesign styles applied. Reviewed headings were translated. No horizontal overflow was found on the reviewed pages.

## Remaining gaps

- Browser tab titles on several public pages remain English. Visible page copy follows the language switch.
- Stored demonstration record titles, such as meeting and training names, stay in the language they were entered.
- Some older department pages still use their previous page title under the new shell. The shell, navigation, and new department pages use the redesign.
- A Netlify deploy preview for this latest commit will appear after the branch is pushed. Production was not published.
- Netlify site `stellular-meerkat-c8f2ae` was not changed. Its preview checks on the earlier commit were canceled by the platform.

## Production

- Not merged to `main`
- No `[publish]` commit
- No production deploy
- Netlify Forms were not enabled
- PR #55 was not merged
- Domains, authentication providers, production databases, and billing were not changed
