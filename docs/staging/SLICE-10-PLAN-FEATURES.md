# Slice 10 — Plan features and compliance sharing

Staging only. Draft pull request #56. Not for production publish.

## Finding

The plan definitions clearly say which plans include compliance sharing.

`src/lib/billing/plans.ts`:

```ts
const contractorBase: Feature[] = ["safety_records", "opportunities", "compliance_sharing"];
```

Starter, Pro, and Enterprise all use `contractorBase`. Starter also highlights `"Share a safety summary with an organization you choose"`. Agency Standard and Agency Enterprise list `monitoring`, not `compliance_sharing`.

`docs/transformation/07-pricing-packaging.md` says the same thing: share a summary is yes for Contractor Starter, Pro, and Enterprise, and receive for both organization plans.

`src/lib/billing/entitlements.ts` gives every contractor `compliance_sharing` while `BILLING_ENFORCED` is off. When enforcement is on, access uses the plan feature list. `BILLING_ENFORCED` still defaults off.

Before this slice, contractor sharing in `src/lib/services/monitoring.ts` checked `manage_sharing` and did not call `assertFeature` for `compliance_sharing`. Agency monitoring already calls `assertFeature(actor, "monitoring")`.

## What changed

- Accepting a share and changing share scopes now require `compliance_sharing` when the workspace is writable.
- A lapsed workspace can still revoke. Existing billing rules keep sharing control open on a lapsed plan.
- `BILLING_ENFORCED` was not turned on. Prices, Stripe settings, and plan feature lists were not changed.
- Bid desk stays behind `LEGACY_NON_SAFETY_FEATURES`.
- No migration.

With billing enforcement off, current contractor access does not change, because every contractor workspace already receives `compliance_sharing`.

## Outstanding

- Billing enforcement stays off until the Owner turns it on.
- Production publish still needs Owner approval.
