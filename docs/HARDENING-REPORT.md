# Launch hardening report (December 10, 2026)

Scope: PR #12 code (password reset, GPS, bid desk, v0.3.0). Rebrand, agency portal and billing are on a separate branch and were not reviewed here.

## Results at a glance

| Check | Before | After |
|---|---|---|
| Unit/integration tests | 79 pass | 85 pass (6 new) |
| End-to-end tests | none | 7 pass (Playwright, desktop + mobile) |
| `npm audit` advisories | 16 (1 critical, 6 high, 9 moderate) | 0 |
| Lint / typecheck | clean | clean |
| Schema vs. migrations drift | 1 index name mismatch | none (checked in CI) |
| Shared first-load JS | 103 KB | 103 KB (page chunks 0.2 to 1.2 KB) |

## Bugs fixed

1. **Sign-in showed the wrong lockout message.** `errors.rate_limited` was defined twice in `src/lib/i18n.ts`; the kiosk copy ("Too many attempts from this phone") overrode the sign-in copy. Five more duplicate keys were removed (`dash.actions`, `dash.incidents`, `dash.training`, `fields.expiresOn`, `fields.topic`). A test now fails on any duplicate key.
2. **Schema drift.** Postgres truncated a 64+ character unique index name from migration `20261124234500_crew_sign_guards`, so every future `migrate diff` carried a rename. Fixed in the new migration with `ALTER INDEX IF EXISTS`.
3. **Test suite rewrote a tracked file** (`tmp/sample-tailgate-esigned.pdf`) on every run. It now writes to the OS temp folder and `tmp/` is ignored.
4. **Vitest would pick up Playwright specs.** Test discovery is now limited to `tests/**/*.test.ts`.

## Security findings and fixes (OWASP Top 10 lens)

| # | Area | Finding | Fix |
|---|---|---|---|
| S1 | A06 Vulnerable components | 16 advisories, incl. critical `cross-spawn`, high `zod` memory exhaustion, `next` (3 moderate), PostCSS bundled in Next | Next 15.5.29, Zod 4.6.7 (code migrated), npm overrides for Next's PostCSS, `effect`, `deepmerge-ts`. 0 advisories. |
| S2 | A07 Auth failures | Login limit was per email only; one IP could spray a password across unlimited accounts. Sign-up and forgot-password had no per-client limit. | New `rate_limit_events` table (stores a SHA-256 of the address, never the raw IP). Sign-in: 30 failures / 15 min per IP. Sign-up: 5 / hour. Password reset: 10 / hour. Enforced inside the Auth.js `authorize` step too, so direct POSTs to the callback route are covered. |
| S3 | A07 / A04 | Kiosk PIN limiter keyed on the first `X-Forwarded-For` entry, which the caller controls. Rotating that header bypassed it. | Client IP now comes from Netlify's `x-nf-client-connection-ip` first (`src/lib/client-ip.ts`). |
| S4 | A04 Insecure design | Uploaded document type came from the browser. A renamed HTML or script file passed as PDF or text. | Magic-byte check per allowed type (`contentMatchesType` in `src/lib/files.ts`). |
| S5 | A05 Misconfiguration | No HSTS or COOP header from the app. | `Strict-Transport-Security: max-age=31536000; includeSubDomains` (no preload) and `Cross-Origin-Opener-Policy: same-origin`. |
| S6 | Housekeeping | Login and kiosk attempt tables grew without bound. | Opportunistic pruning of rows older than 24 hours. |

Reviewed and found sound (no change): tenant isolation (every service query checked scopes by `organizationId`; regulatory catalog is intentionally global), session revocation via `sessionVersion`, password reset (hashed single-use tokens, Host-header-safe links, no account enumeration), CSP with per-request nonce and `strict-dynamic`, file download headers (`attachment`, `nosniff`, sanitized names), log redaction of emails and secrets, server-action CSRF protection (Next.js origin check), Claude bid assistant (API key server-side only, output schema-validated and clipped).

Remaining risks to accept or schedule:
- Throttles live in the app database. Add a Netlify/edge rate limit or WAF for volumetric abuse.
- Cellular carriers put many phones behind one IP. Sign-in counts failures only, so a crew sharing a hotspot is unlikely to hit 30 failures in 15 minutes, but watch the `throttled` log event after launch.
- `style-src 'unsafe-inline'` remains in the CSP (documented in `security-headers.ts`).

## IP, licenses and brand ("patent" check)

This is an engineering inventory, not legal advice.

- **Dependency licenses (runtime, 115 packages):** MIT 74, Apache-2.0 19, ISC 11, BSD 4, 0BSD 2, plus `caniuse-lite` (CC-BY-4.0, attribution), `pako` (MIT AND Zlib), and `@img/sharp-libvips` (LGPL-3.0-or-later, used dynamically by Next's image optimizer; LGPL is fine for dynamic linking in a hosted service). No GPL/AGPL. Vendored `src/lib/vendor/qrcodegen.ts` is MIT (Project Nayuki) with its notice intact.
- **No competitor names or copied assets.** A search of `src`, `docs`, `tests` and `README` found no PlanetBids, BidNet, Procore, SafetyCulture, Avetta, ISNetworld or similar names. Bid workflow screens are original layouts.
- **Regulatory content** is summarized with citations and links; no Title 8 text is reproduced wholesale.
- **Repository has no LICENSE file.** For a proprietary SaaS that means all rights reserved by default. Recommend adding a short proprietary notice and a `THIRD_PARTY_NOTICES` file before distributing the PWA.
- **Product name:** the app's user-facing name is FieldBrim (`fieldbrim.com`). The previous user-facing name was CalSite. "Site Safety" was not adopted. It is a descriptive phrase in a crowded field (for example "Site Safe NZ", "SiteDocs", "SiteConnect"), and a registered U.S. mark uses those words for construction consulting. Have a trademark attorney clear FieldBrim in classes 9, 35, and 42 before an App Store or Play listing or a filing. This note is not a clearance opinion. Internal identifiers such as the `calsite` database, Netlify site slug `calsite-safety`, and bundle id `co.rosenex.calsite` stay unchanged.
- **Patents:** nothing in the code implements a known patented method that I can identify, but a freedom-to-operate opinion needs a patent attorney. Patenting this app's own workflows is unlikely to be worth the cost; trade secret plus trademark is the usual route for a product like this.

## Control checks added

- **CI (`.github/workflows/ci.yml`):** lint, typecheck, migrations applied, schema drift check (`prisma migrate diff --exit-code`), unit/integration tests, production build, Playwright e2e. Separate audit job fails on high or critical runtime advisories. Concurrency cancels stale runs; token is read-only.
- **Recommended branch protection for `main`** (repo Settings, Branches): require a PR, require the `checks` and `audit` jobs to pass, require branches be up to date, block force pushes and deletion, require 1 approval once a second reviewer exists.
- **Audit trail:** existing `audit_events` cover create/update/archive/download/reset actions; new `throttled` server log event for lockouts.
- `npm run check` runs lint + typecheck + tests locally.

## Performance

- Production bundle is lean: 103 KB shared JS, each route adds 0.2 to 1.2 KB. Nearly all pages are server-rendered.
- Index review: every tenant table with `organizationId` has an organization-first index except bid child tables, which are always fetched by `bidId` (indexed). No missing indexes found.
- Lighthouse was not run against the live site (the build container cannot reach netlify.app). Run it from a browser after this deploys.

## How to verify

```bash
npm ci && npx prisma migrate deploy
npm run check          # lint, typecheck, 85 tests
npm run build && npm run test:e2e   # 7 Playwright tests
npm audit              # 0 vulnerabilities
```

Deploy note: run `npx prisma migrate deploy` before promoting; migration `20261210080000_rate_limit_events` adds one table and renames one index.
