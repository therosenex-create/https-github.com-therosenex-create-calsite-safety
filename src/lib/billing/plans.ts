import type { BillingInterval, OrgKind, PlanKey } from "@prisma/client";

type Env = Record<string, string | undefined>;

// Plan catalog. Display prices are business assumptions approved on 2026-12-10;
// the amount actually charged is whatever the Stripe Price (env var) says.
// Change both together.

export type Feature =
  | "safety_records"
  | "crew_sign"
  | "bid_desk"
  | "bid_assistant"
  | "opportunities"
  | "compliance_sharing"
  | "solicitations"
  | "monitoring"
  | "audit_export";

export type Limits = {
  /** Active employees on the roster. null = unlimited. */
  maxWorkers: number | null;
  /** Projects in PLANNED/ACTIVE/ON_HOLD. null = unlimited. */
  maxActiveProjects: number | null;
  /** Contractors with an ACTIVE compliance share (agency plans). null = unlimited. */
  maxMonitoredContractors: number | null;
  /** Open (published, not closed) solicitations at once (agency plans). null = unlimited. */
  maxOpenSolicitations: number | null;
};

export type Plan = {
  key: PlanKey;
  kind: OrgKind;
  name: string;
  tagline: string;
  monthlyCents: number;
  annualCents: number;
  features: readonly Feature[];
  limits: Limits;
  highlights: readonly string[];
};

export const TRIAL_DAYS = 14;

const contractorBase: Feature[] = ["safety_records", "opportunities", "compliance_sharing"];

export const PLANS: Record<PlanKey, Plan> = {
  CONTRACTOR_STARTER: {
    key: "CONTRACTOR_STARTER",
    kind: "CONTRACTOR",
    name: "Starter",
    tagline: "Small crews getting their safety records in order",
    monthlyCents: 5900,
    annualCents: 59000,
    features: contractorBase,
    limits: { maxWorkers: 15, maxActiveProjects: 3, maxMonitoredContractors: 0, maxOpenSolicitations: 0 },
    highlights: [
      "Up to 15 workers and 3 active projects",
      "Tailgates, IIPP, training, inspections, incidents",
      "Browse agency solicitations and join plan holder lists",
      "Share a compliance summary with agencies",
    ],
  },
  CONTRACTOR_PRO: {
    key: "CONTRACTOR_PRO",
    kind: "CONTRACTOR",
    name: "Pro",
    tagline: "Public works contractors bidding every month",
    monthlyCents: 17900,
    annualCents: 179000,
    features: [...contractorBase, "crew_sign", "bid_desk", "bid_assistant"],
    limits: { maxWorkers: 75, maxActiveProjects: null, maxMonitoredContractors: 0, maxOpenSolicitations: 0 },
    highlights: [
      "Up to 75 workers, unlimited projects",
      "Bid desk with line-item bid sheets and price guide",
      "Bid assistant and prequalification packet",
      "Crew Sign PIN e-signatures with signed PDFs",
    ],
  },
  CONTRACTOR_ENTERPRISE: {
    key: "CONTRACTOR_ENTERPRISE",
    kind: "CONTRACTOR",
    name: "Enterprise",
    tagline: "Multi-crew primes and self-performing GCs",
    monthlyCents: 44900,
    annualCents: 449000,
    features: [...contractorBase, "crew_sign", "bid_desk", "bid_assistant", "audit_export"],
    limits: { maxWorkers: null, maxActiveProjects: null, maxMonitoredContractors: 0, maxOpenSolicitations: 0 },
    highlights: ["Unlimited workers and projects", "Everything in Pro", "Audit log export", "Priority support"],
  },
  AGENCY_STANDARD: {
    key: "AGENCY_STANDARD",
    kind: "AGENCY",
    name: "Agency Standard",
    tagline: "Cities, school districts, and special districts",
    monthlyCents: 39900,
    annualCents: 399000,
    features: ["solicitations", "monitoring"],
    limits: { maxWorkers: 0, maxActiveProjects: 0, maxMonitoredContractors: 25, maxOpenSolicitations: 15 },
    highlights: [
      "Post solicitations, addenda, and awards",
      "Plan holder and bid response tracking",
      "Monitor up to 25 contractors' safety compliance",
      "Agency audit trail",
    ],
  },
  AGENCY_ENTERPRISE: {
    key: "AGENCY_ENTERPRISE",
    kind: "AGENCY",
    name: "Agency Enterprise",
    tagline: "Counties, large districts, and state programs",
    monthlyCents: 119900,
    annualCents: 1199000,
    features: ["solicitations", "monitoring", "audit_export"],
    limits: { maxWorkers: 0, maxActiveProjects: 0, maxMonitoredContractors: null, maxOpenSolicitations: null },
    highlights: ["Unlimited solicitations", "Unlimited contractor monitoring", "Audit log export", "Priority support"],
  },
};

export const PLAN_KEYS = Object.keys(PLANS) as PlanKey[];

export function plansFor(kind: OrgKind): Plan[] {
  return PLAN_KEYS.map((key) => PLANS[key]).filter((plan) => plan.kind === kind);
}

export function defaultPlanFor(kind: OrgKind): PlanKey {
  return kind === "AGENCY" ? "AGENCY_STANDARD" : "CONTRACTOR_STARTER";
}

export function isPlanKey(value: unknown): value is PlanKey {
  return typeof value === "string" && (PLAN_KEYS as string[]).includes(value);
}

/** Env var that holds the Stripe Price id, e.g. STRIPE_PRICE_CONTRACTOR_PRO_MONTH. */
export function priceEnvName(plan: PlanKey, interval: BillingInterval) {
  return `STRIPE_PRICE_${plan}_${interval}`;
}

export function priceIdFor(plan: PlanKey, interval: BillingInterval, env: Env = process.env): string | null {
  const value = env[priceEnvName(plan, interval)]?.trim();
  return value && value.startsWith("price_") ? value : null;
}

/** Reverse lookup used by the webhook: which plan/interval does a Stripe price id belong to? */
export function planForPriceId(priceId: string, env: Env = process.env): { plan: PlanKey; interval: BillingInterval } | null {
  for (const plan of PLAN_KEYS) {
    for (const interval of ["MONTH", "YEAR"] as const) {
      if (priceIdFor(plan, interval, env) === priceId) return { plan, interval };
    }
  }
  return null;
}

export function formatPlanPrice(cents: number) {
  return `$${(cents / 100).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}
