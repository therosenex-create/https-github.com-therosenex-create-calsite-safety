# FieldBrim launch readiness

Status as of 2026-12-24. The app is on Next.js 16. GitHub CI runs Playwright. Billing code is present and `BILLING_ENFORCED` defaults off. Tenant tables use row-level security. The table-owner client still bypasses that security, and `FORCE ROW LEVEL SECURITY` is not enabled. Staging slices 1 through 7 are on draft pull request #56. Production publish still needs Owner approval. Owner checks each box before the matching phase goes live. This checklist does not authorize a production publish.

## Phase 1: California production launch

### Deploy
- [ ] Merge the 0.3.0 PR into `main` after CI passes (75 tests, typecheck, lint, `next build` pass locally against Postgres 16).
- [ ] Back up the production database (see [OPERATIONS.md](OPERATIONS.md)).
- [ ] From a trusted machine, run `npx prisma migrate deploy` against production. Apply any of these not yet on production (the live site last ran PWA #10, before Crew Sign): `20261124230000_crew_sign`, `20261124234500_crew_sign_guards`, `20261125013718_password_reset_geolocation`, `20261203093755_bid_desk`.
- [ ] Confirm Netlify env vars: `DATABASE_URL`, `AUTH_SECRET` (32+ random bytes), `APP_URL` and `AUTH_URL`, `EMAIL_PROVIDER=resend`, `RESEND_API_KEY`, `EMAIL_FROM` on a verified domain. Optional: `ANTHROPIC_API_KEY` for the bid assistant (rules engine works without it).
- [ ] Deploy, then check `/api/health` reports version `0.3.0` and database `ok`.
- [ ] Move from `calsite-safety.netlify.app` to `fieldbrim.com` with HTTPS; update `EMAIL_FROM` and the PWA install URL. The Netlify site slug stays `calsite-safety` until a later host change.
- [ ] Never run the demo seed on production (`ALLOW_DEMO_SEED` stays unset).

### Security
- [ ] Rotate `AUTH_SECRET` from any value used in testing; store secrets only in Netlify env, never in the repo.
- [ ] Turn on GitHub branch protection for `main`: require CI and one review; enable Dependabot and secret scanning.
- [ ] Add an edge rate limit (Netlify or Cloudflare) in front of `/sign-in`, `/forgot-password`, and the kiosk sign route. The built-in limiter is per-database only.
- [ ] Database: daily automated backups, point-in-time recovery, restore drill once per quarter.
- [ ] Error monitoring and uptime alert on `/api/health`.
- [ ] Privacy policy and terms published (GPS points, signatures, and worker PINs are personal information under CCPA/CPRA).
- [ ] Third-party penetration test before onboarding the first paying customer with more than 50 workers.

### California Cal/OSHA content
- [ ] Each IIPP template and checklist cites its source (8 CCR 3203 IIPP, 8 CCR 1509 construction IIPP and Code of Safe Practices, 8 CCR 1510 tailgate meetings every 10 working days, 8 CCR 3395 heat illness, 8 CCR 342 serious injury reporting within 8 hours, 8 CCR 14300 Log 300/300A/301).
- [ ] A qualified safety professional (CSP or CHST) reviews the requirement register before launch; record reviewer and date in the register.
- [ ] Re-check every cited section against the current Title 8 text on dir.ca.gov; set an annual review date in-app.
- [ ] App language keeps the disclaimer that FieldBrim is a recordkeeping tool and the employer remains responsible for compliance.
- [ ] Spanish (ES) text reviewed by a native speaker for the tailgate and signature attestations.

### Go-to-market (CA)
- [ ] Pilot with 2 to 3 contractors on public works jobs (school district asphalt maintenance, municipal parking lot rehab, Caltrans encroachment work).
- [ ] Onboarding guide and a 10-minute training video for superintendents and foremen.
- [ ] Pricing and billing (per company or per active worker) wired before pilot ends. Billing code is already in the app. Enforcement stays off until the Owner turns `BILLING_ENFORCED` on.

## Phase 2: Multi-state expansion

- [ ] Make the requirement register state-aware: `Project.state` already defaults to `CA`; add a `state` field on every requirement, template, and checklist, and filter by project state. Staging already has a jurisdiction pack selector for all 50 states plus the District of Columbia. Only California is configured. Other states stay not configured and do not copy California citations.
- [ ] Federal OSHA baseline (29 CFR 1926) as the default rule set for federal-OSHA states.
- [ ] Add State Plan states next, each with its own reviewed rule pack: Washington (WAC 296-155), Oregon (OAR 437 Div 3), Arizona, Nevada, Utah, then Michigan, Minnesota, Virginia, North Carolina.
- [ ] Prevailing wage and certified payroll differ by state (CA DIR vs. federal Davis-Bacon); keep bid desk price guides per state and dated.
- [ ] Time zones per project (`working-days.ts` and tailgate due dates currently assume Pacific time). Staging stores a project time zone, defaults an empty value to Pacific, and rejects a name that is not a real IANA time zone. Arrival and acknowledgment times use that project time zone.
- [ ] Data residency, SOC 2 Type I readiness, and state privacy law review (CCPA plus Colorado, Virginia, Texas, and others).
- [ ] Scale: move uploaded files from Postgres to object storage, add read replicas, and a shared rate limiter across regions.
