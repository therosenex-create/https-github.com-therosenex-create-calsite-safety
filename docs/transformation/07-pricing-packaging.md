# 07 — Pricing and packaging

Prices below are the ones already in `src/lib/billing/plans.ts`. They match the Owner's baseline. Annual amounts in code are ten times the monthly amount (two months not billed). This phase does not change Stripe.

Billing enforcement is off unless `BILLING_ENFORCED=true`. While it is off, every workspace has the features of its kind. Trials are 14 days (`TRIAL_DAYS`). New companies get `CONTRACTOR_STARTER` or `AGENCY_STANDARD` in `TRIALING`.

Existing subscriptions are not to be edited. New Price ids, if the Owner creates them, are for new checkouts only.

## Proposed limits

Seat means a membership with role admin or safety manager (and, later, superintendent or org reviewer). Field worker means `WORKER` today and `FIELD` or `SUB_USER` later. Kiosk PIN holders are employees, not seats.

| | Contractor Starter $59 | Contractor Pro $179 | Contractor Enterprise $449 | Organization Standard $399 | Organization Enterprise $1,199 |
| --- | --- | --- | --- | --- | --- |
| Interval | month, or $590/year | month, or $1,790/year | month, or $4,490/year | month, or $3,990/year | month, or $11,990/year |
| Staff seats | 2 | 10 | unlimited | 5 | unlimited |
| Field workers and kiosk crew | unlimited | unlimited | unlimited | none | none |
| Active projects | 3 | unlimited | unlimited | oversight via grants, not owned projects | unlimited grants |
| Safety records, IIPP, tailgates, inspections, incidents, corrective actions, documents | yes | yes | yes | read only through a grant | read only through a grant |
| Crew Sign e-signatures | no, checkbox attendance only | yes | yes | no | no |
| Share a summary with an org | yes | yes | yes | receive | receive |
| Monitored contractors | — | — | — | 25 | unlimited |
| Evidence PDF export | print views | print views | print views plus audit export | summary on screen | summary plus audit export |
| AI drafts | no | yes, inside the cap | yes, inside the cap | no | optional later, not in the first AI PR |
| Support | email | email | onboarding call, still not a new product SKU | email | onboarding call |

What changed versus the code today:

- `maxWorkers` is 15 on Starter and 75 on Pro. That is a per-worker barrier. The proposal removes it for field roles and caps staff seats instead.
- Crew Sign stays on Pro and Enterprise, which is the current `crew_sign` feature flag. Field workers on Starter can still attend and be checked off. They are not blocked from the app.
- Agency `maxWorkers` and `maxActiveProjects` are already 0. Keep that. Agencies do not host crews.
- Bid desk and bid assistant stay off the default nav (legacy flag) and off these cards. They are not part of the safety packaging. Turning the flag on must not silently include them in Starter.

## Commercial logic

- Trial: 14 days, card not required until checkout. Already true when billing is enforced and Stripe is configured. This pass did not complete a checkout.
- Upgrade and downgrade: Stripe customer portal, already wired as `billingPortalAction`. Downgrade takes effect at period end. If the new plan's project cap is lower than current active projects, the app already blocks reactivation. It should also block creating staff seats above the cap. It should not block existing field workers.
- Annual: keep the 10× price already in `PLANS`. Do not invent a second discount.
- Enterprise onboarding: a service the Owner schedules. It is not a sixth Stripe product in this proposal. If it becomes a one-time invoice, that is a new Price and needs a separate yes.
- Billing history: `billing_events` and the portal. No new ledger.
- Failed payment: current code leaves incident reporting and share revoke available. Keep that.
- Field access: no per-worker Stripe item, no meter. A sub who only signs the kiosk has no membership. A sub who needs a login is a `WORKER` and still not a seat.
- Organization never includes contractor write access, at any price.
- AI is not priced per draft in v1. It sits inside Pro and Enterprise with a platform-wide monthly cap so one company cannot run the bill up. If the cap is hit, drafts stop and records do not.

## What not to do

- Do not change the amount on a live Stripe price that an existing subscription uses.
- Do not add a "per worker" line to match the old `maxWorkers` numbers.
- Do not describe a plan as "compliant" or "Cal/OSHA ready."
- Do not turn on `BILLING_ENFORCED` in the same PR as the seat-cap change. Enforce only after the Owner has created Price ids and confirmed who is already subscribed.

## Stripe products

Code already expects these environment variables (`.env.example`):

- `STRIPE_PRICE_CONTRACTOR_STARTER_MONTH` and `_YEAR`
- `STRIPE_PRICE_CONTRACTOR_PRO_MONTH` and `_YEAR`
- `STRIPE_PRICE_CONTRACTOR_ENTERPRISE_MONTH` and `_YEAR`
- `STRIPE_PRICE_AGENCY_STANDARD_MONTH` and `_YEAR`
- `STRIPE_PRICE_AGENCY_ENTERPRISE_MONTH` and `_YEAR`

Organization prices are the "new" products relative to a contractor-only catalog. If those Price ids already exist in Stripe, leave them. If they do not, create new ones. This audit did not call Stripe, so it does not claim they exist or that they do not.

Display names in the app should say Organization Standard and Organization Enterprise, which `PLANS` already does.
