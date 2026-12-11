# Site Safety platform: agencies, contractors, and subscriptions

## Two sides, one tenant model

Every organization is either a **contractor** or a **public agency** (`organizations.kind`). Roles stay ADMIN, SAFETY_MANAGER, WORKER on both sides; `src/lib/authz.ts` denies each side's operations to the other, and `src/lib/route-policy.ts` keeps each side on its own screens.

| Agency | Contractor |
| --- | --- |
| Post solicitations (draft → publish), addenda, close, cancel | Browse open solicitations, join plan holders |
| Bids sealed until the due time, then ranked low to high with responsiveness flags (DIR, CSLB, IIPP, EMR, addenda) | Import a solicitation into the bid desk (addenda copied) |
| Award one bidder; others become Not awarded | Submit or withdraw a total before the due time; must acknowledge every addendum |
| Monitor contractors who consent | Accept, decline, or revoke agency access at any time |

The public page `/bids` lists open solicitations without sign-in.

### Monitoring is consent-based

An agency can only ask contractors that took part in one of its solicitations (award sends the request automatically). While a share is ACTIVE the agency sees a computed summary: counts and statuses only (workers, tailgates, training, inspections, open findings by severity, overdue actions, incidents by type, IIPP, CSLB/DIR numbers, EMR). No names, narratives, or files. There is no overall score; attention items are listed one by one. Each view is written to both organizations' audit logs (repeat views by the same person within an hour count once).

## Plans (approved 2026-12-10)

| Plan | Monthly | Annual | Key limits |
| --- | --- | --- | --- |
| Contractor Starter | $59 | $590 | 15 workers, 3 active projects; no bid desk or Crew Sign |
| Contractor Pro | $179 | $1,790 | 75 workers; bid desk, assistant, Crew Sign |
| Contractor Enterprise | $449 | $4,490 | Unlimited; audit export |
| Agency Standard | $399 | $3,990 | 15 open solicitations, 25 monitored contractors |
| Agency Enterprise | $1,199 | $11,990 | Unlimited |

All new workspaces start a 14-day trial. The migration gives every existing company a 30-day Contractor Pro trial. Display prices live in `src/lib/billing/plans.ts`; the charged amount is the Stripe Price. Change both together.

## Turning billing on (test mode)

1. In Stripe test mode create a Product per plan with a monthly and a yearly Price. `STRIPE_SECRET_KEY=sk_test_... npm run stripe:test-setup` does this (it refuses live keys and is safe to rerun) and prints the `STRIPE_PRICE_<PLAN>_<MONTH|YEAR>` lines to set as env vars (see `.env.example`). Netlify applies changed env vars only on the next deploy.
2. Set `STRIPE_SECRET_KEY=sk_test_...`. Live keys are refused unless `STRIPE_ALLOW_LIVE=true`.
3. Add a webhook endpoint `https://<site>/api/billing/webhook` for `checkout.session.completed`, `customer.subscription.*`, `invoice.paid`, `invoice.payment_failed`, and set `STRIPE_WEBHOOK_SECRET`.
4. Enable the Stripe customer portal (plan switching between your Prices, cancellation, card updates).
5. Set `BILLING_ENFORCED=true` when ready. Until then every workspace keeps every feature of its side.
6. Run `npx prisma migrate deploy`.

Local testing: `stripe listen --forward-to localhost:3000/api/billing/webhook`.

### Safety rules in the billing code

- Webhooks are signature-verified on the raw body (5-minute tolerance) and recorded in `billing_events` by event id, so replays are no-ops. Out-of-order events are skipped by `last_event_at`.
- Checkout first asks Stripe whether the customer already has a live subscription and opens the portal instead. If two checkouts still complete at once, the webhook keeps the bound subscription and logs `billing_duplicate_live_subscription`; cancel or refund the extra one in Stripe (the app never cancels billing on its own).
- A Stripe customer is bound to a workspace only by the id the app stored at checkout; metadata alone never moves a subscription between workspaces. A price from the other side's plans is ignored.
- A lapsed plan makes the workspace **read-only**. Nothing is deleted. Incident reporting, meeting acknowledgment, sharing control, and admin/billing pages stay open.
- No card data touches the app; Checkout and the portal are Stripe-hosted.
