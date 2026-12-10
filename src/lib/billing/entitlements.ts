import type { OrgKind, PlanKey, Subscription, SubscriptionStatus } from "@prisma/client";
import { PLANS, defaultPlanFor, type Feature, type Limits } from "./plans";

type Env = Record<string, string | undefined>;

export type AccessReason = "unenforced" | "trial" | "active" | "past_due" | "trial_expired" | "lapsed" | "no_subscription";

export type Access = {
  plan: PlanKey;
  status: SubscriptionStatus | null;
  reason: AccessReason;
  /** False means read-only: records stay readable and exportable, new work is blocked. */
  writable: boolean;
  features: ReadonlySet<Feature>;
  limits: Limits;
  trialEndsAt: Date | null;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
};

const UNLIMITED: Limits = { maxWorkers: null, maxActiveProjects: null, maxMonitoredContractors: null, maxOpenSolicitations: null };

export function billingEnforced(env: Env = process.env) {
  return env.BILLING_ENFORCED === "true";
}

type SubLike = Pick<Subscription, "plan" | "status" | "trialEndsAt" | "currentPeriodEnd" | "cancelAtPeriodEnd">;

/**
 * Turns a subscription row into what the organization may do right now.
 * Billing never deletes or hides records. A lapsed plan only makes the
 * workspace read-only; incident reporting stays open (see authz.ts).
 */
export function accessFor(sub: SubLike | null, kind: OrgKind, options: { now?: Date; enforced?: boolean } = {}): Access {
  const now = options.now ?? new Date();
  const enforced = options.enforced ?? billingEnforced();
  const planKey = sub && PLANS[sub.plan].kind === kind ? sub.plan : defaultPlanFor(kind);
  const plan = PLANS[planKey];
  const base = {
    plan: planKey,
    status: sub?.status ?? null,
    trialEndsAt: sub?.trialEndsAt ?? null,
    currentPeriodEnd: sub?.currentPeriodEnd ?? null,
    cancelAtPeriodEnd: sub?.cancelAtPeriodEnd ?? false,
  };
  if (!enforced) {
    // Before Stripe is configured every workspace keeps every feature of its side.
    const all = new Set<Feature>(
      kind === "AGENCY"
        ? ["solicitations", "monitoring", "audit_export"]
        : ["safety_records", "crew_sign", "bid_desk", "bid_assistant", "opportunities", "compliance_sharing", "audit_export"],
    );
    return { ...base, reason: "unenforced", writable: true, features: all, limits: UNLIMITED };
  }
  const full = { ...base, features: new Set(plan.features), limits: plan.limits };
  const readOnly = { ...base, writable: false, features: new Set<Feature>(), limits: plan.limits };
  if (!sub) return { ...readOnly, reason: "no_subscription" };
  switch (sub.status) {
    case "TRIALING":
      if (sub.trialEndsAt && sub.trialEndsAt.getTime() > now.getTime()) return { ...full, reason: "trial", writable: true };
      return { ...readOnly, reason: "trial_expired" };
    case "ACTIVE":
      return { ...full, reason: "active", writable: true };
    case "PAST_DUE":
      // Stripe is retrying the card. Keep working; the banner asks an admin to fix billing.
      return { ...full, reason: "past_due", writable: true };
    default:
      return { ...readOnly, reason: "lapsed" };
  }
}

export function withinLimit(limit: number | null, current: number) {
  return limit === null || current < limit;
}
