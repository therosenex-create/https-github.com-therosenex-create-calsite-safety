import { Prisma, type BillingInterval, type PlanKey, type Subscription, type SubscriptionStatus } from "@prisma/client";
import type Stripe from "stripe";
import type { Actor } from "../actor";
import { assertCan } from "../authz";
import { withinLimit } from "../billing/entitlements";
import { PLANS, isPlanKey, planForPriceId, priceIdFor } from "../billing/plans";
import type { BillingGateway } from "../billing/stripe";
import { prisma } from "../db";
import { AppError } from "../errors";
import { logServerEvent } from "../log";
import { audit } from "./common";

const DAY = 24 * 60 * 60 * 1000;

async function requireSubscription(organizationId: string): Promise<Subscription> {
  const sub = await prisma.subscription.findUnique({ where: { organizationId } });
  if (!sub) throw new AppError("not_found");
  return sub;
}

export async function getBillingOverview(actor: Actor) {
  assertCan(actor, "manage_billing");
  const [subscription, events] = await Promise.all([
    prisma.subscription.findUnique({ where: { organizationId: actor.organizationId } }),
    prisma.billingEvent.findMany({
      where: { organizationId: actor.organizationId },
      orderBy: { receivedAt: "desc" },
      take: 10,
    }),
  ]);
  return { subscription, events };
}

function readPlanChoice(input: { plan?: unknown; interval?: unknown }, actor: Actor): { plan: PlanKey; interval: BillingInterval } {
  if (!isPlanKey(input.plan)) throw new AppError("invalid", "plan");
  if (PLANS[input.plan].kind !== actor.orgKind) throw new AppError("invalid", "plan");
  const interval: BillingInterval = input.interval === "YEAR" ? "YEAR" : "MONTH";
  return { plan: input.plan, interval };
}

async function ensureCustomer(actor: Actor, sub: Subscription, gateway: BillingGateway) {
  if (sub.stripeCustomerId) return sub.stripeCustomerId;
  const customer = await gateway.customers.create({
    name: actor.organizationName,
    email: actor.email,
    metadata: { organizationId: actor.organizationId },
  });
  // Guard against two admins racing: only the first customer id is kept.
  const updated = await prisma.subscription.updateMany({
    where: { id: sub.id, stripeCustomerId: null },
    data: { stripeCustomerId: customer.id },
  });
  if (updated.count === 0) return (await requireSubscription(actor.organizationId)).stripeCustomerId as string;
  return customer.id;
}

/** Creates a Stripe Checkout session for a new subscription and returns its URL. */
export async function startCheckout(
  actor: Actor,
  input: { plan?: unknown; interval?: unknown },
  deps: { gateway: BillingGateway; baseUrl: string; now?: Date },
) {
  assertCan(actor, "manage_billing");
  const { plan, interval } = readPlanChoice(input, actor);
  const price = priceIdFor(plan, interval);
  if (!price) throw new AppError("billing_not_configured");
  const sub = await requireSubscription(actor.organizationId);
  const live = sub.stripeSubscriptionId && ["ACTIVE", "TRIALING", "PAST_DUE"].includes(sub.status);
  if (live) {
    // Plan changes, card updates, and cancellation for a paying customer go through the portal.
    return openBillingPortal(actor, deps);
  }
  const customer = await ensureCustomer(actor, sub, deps.gateway);
  // A subscription may exist in Stripe before its webhook reaches us (for example
  // a second click right after paying). Never open a second checkout for it.
  // An `incomplete` subscription (unfinished first payment) is not live and the
  // portal cannot finish it, so it does not block a fresh checkout; Stripe
  // expires it on its own, and the webhook refuses a second live subscription.
  const existing = await deps.gateway.subscriptions.list({ customer, status: "all", limit: 10 });
  if (existing.data.some((row) => ["active", "trialing", "past_due"].includes(row.status))) {
    return openBillingPortal(actor, deps);
  }
  const now = deps.now ?? new Date();
  // Carry the unused part of the free trial into Stripe. Stripe needs trial_end at least 48h out.
  const trialEnd = sub.status === "TRIALING" && sub.trialEndsAt && sub.trialEndsAt.getTime() - now.getTime() > 2 * DAY ? Math.floor(sub.trialEndsAt.getTime() / 1000) : undefined;
  const session = await deps.gateway.checkout.sessions.create({
    mode: "subscription",
    customer,
    client_reference_id: actor.organizationId,
    line_items: [{ price, quantity: 1 }],
    allow_promotion_codes: true,
    billing_address_collection: "required",
    metadata: { organizationId: actor.organizationId, plan, interval },
    subscription_data: {
      metadata: { organizationId: actor.organizationId, plan, interval },
      ...(trialEnd ? { trial_end: trialEnd } : {}),
    },
    success_url: `${deps.baseUrl}/app/billing?checkout=success`,
    cancel_url: `${deps.baseUrl}/app/billing?checkout=cancelled`,
  });
  if (!session.url) throw new AppError("generic");
  await audit(prisma, actor, "billing_checkout_started", "Subscription", sub.id, { plan, interval });
  return session.url;
}

export async function openBillingPortal(actor: Actor, deps: { gateway: BillingGateway; baseUrl: string }) {
  assertCan(actor, "manage_billing");
  const sub = await requireSubscription(actor.organizationId);
  if (!sub.stripeCustomerId) throw new AppError("billing_no_customer");
  const session = await deps.gateway.billingPortal.sessions.create({
    customer: sub.stripeCustomerId,
    return_url: `${deps.baseUrl}/app/billing`,
  });
  await audit(prisma, actor, "billing_portal_opened", "Subscription", sub.id, {});
  return session.url;
}

// ---------------------------------------------------------------------------
// Webhooks. The route verifies the signature before calling handleStripeEvent.

const STATUS_MAP: Record<Stripe.Subscription.Status, SubscriptionStatus> = {
  trialing: "TRIALING",
  active: "ACTIVE",
  past_due: "PAST_DUE",
  incomplete: "INCOMPLETE",
  incomplete_expired: "CANCELED",
  unpaid: "UNPAID",
  canceled: "CANCELED",
  paused: "UNPAID",
};

function idOf(value: string | { id: string } | null | undefined) {
  if (!value) return null;
  return typeof value === "string" ? value : value.id;
}

function periodEnd(subscription: Stripe.Subscription): Date | null {
  // Recent API versions moved current_period_end onto the subscription item.
  const item = subscription.items?.data?.[0] as (Stripe.SubscriptionItem & { current_period_end?: number }) | undefined;
  const legacy = (subscription as unknown as { current_period_end?: number }).current_period_end;
  const seconds = item?.current_period_end ?? legacy;
  return typeof seconds === "number" ? new Date(seconds * 1000) : null;
}

async function findSubscriptionFor(subscription: Stripe.Subscription) {
  const customerId = idOf(subscription.customer);
  const byStripeId = await prisma.subscription.findUnique({ where: { stripeSubscriptionId: subscription.id }, include: { organization: true } });
  if (byStripeId) return byStripeId;
  if (customerId) {
    const byCustomer = await prisma.subscription.findUnique({ where: { stripeCustomerId: customerId }, include: { organization: true } });
    if (byCustomer) return byCustomer;
  }
  // Metadata alone is not trusted to bind a customer to a workspace: the row
  // must already carry this customer id (set by ensureCustomer) to match.
  return null;
}

const ENDED_IN_STRIPE = new Set(["canceled", "incomplete_expired"]);

/**
 * Stops renewal at the end of the current paid period. An incomplete
 * subscription has not been paid, and Stripe rejects cancel_at_period_end on
 * it, so that status is canceled now. An already ended subscription, or one
 * that already will not renew, counts as success so a retry can finish after
 * a database rollback.
 */
export async function cancelLiveSubscription(id: string, gateway: Pick<BillingGateway, "subscriptions">) {
  const current = await gateway.subscriptions.retrieve(id);
  if (ENDED_IN_STRIPE.has(current.status)) {
    return { id: current.id, status: current.status, cancelAtPeriodEnd: false };
  }
  if (current.status === "incomplete") {
    const canceled = await gateway.subscriptions.cancel(id);
    return { id: canceled.id, status: canceled.status, cancelAtPeriodEnd: false };
  }
  if (current.cancel_at_period_end) {
    return { id: current.id, status: current.status, cancelAtPeriodEnd: true };
  }
  const updated = await gateway.subscriptions.update(id, { cancel_at_period_end: true });
  return { id: updated.id, status: updated.status, cancelAtPeriodEnd: true };
}

export async function syncStripeSubscription(subscription: Stripe.Subscription, eventCreated: Date) {
  const row = await findSubscriptionFor(subscription);
  if (!row) return "unmatched";
  // A closed workspace keeps status updates for the subscription it already
  // has. It does not take on a different live subscription, and a row already
  // recorded as canceled is not marked live again. closedAt is not cleared.
  if (row.organization.closedAt) {
    const sameSubscription = row.stripeSubscriptionId === subscription.id;
    if (!sameSubscription) {
      // Do not adopt it. A second live subscription still needs the same
      // operator alert as an open workspace, or it can keep renewing unnoticed.
      const incomingIsLive = ["active", "trialing", "past_due"].includes(subscription.status);
      if (incomingIsLive) {
        logServerEvent("billing_duplicate_live_subscription", { organizationId: row.organizationId });
        return "duplicate_live_subscription";
      }
      logServerEvent("billing_closed_workspace_event", { organizationId: row.organizationId });
      return "workspace_closed";
    }
    if (row.status === "CANCELED" && !ENDED_IN_STRIPE.has(subscription.status)) {
      logServerEvent("billing_closed_workspace_event", { organizationId: row.organizationId });
      return "workspace_closed";
    }
  }
  const customerId = idOf(subscription.customer);
  if (row.stripeCustomerId && customerId && row.stripeCustomerId !== customerId) return "customer_mismatch";
  if (row.stripeSubscriptionId && row.stripeSubscriptionId !== subscription.id) {
    // The workspace is bound to another subscription (for example, an older or
    // abandoned one on the same customer). Only a live subscription may replace
    // a bound one that is no longer live.
    const boundIsLive = ["ACTIVE", "TRIALING", "PAST_DUE"].includes(row.status);
    const incomingIsLive = ["active", "trialing", "past_due"].includes(subscription.status);
    if (boundIsLive && incomingIsLive) {
      // Two live subscriptions on one customer (two checkouts opened at once).
      // Keep the bound one, but record this loudly so an operator can cancel or
      // refund the extra one in Stripe. This webhook path does not cancel it.
      // The only cancel the app sends is when the sole member closes the workspace.
      logServerEvent("billing_duplicate_live_subscription", { organizationId: row.organizationId });
      return "duplicate_live_subscription";
    }
    if (!incomingIsLive) return "other_subscription";
  }
  if (row.lastEventAt && row.lastEventAt.getTime() > eventCreated.getTime()) return "stale";
  const priceId = subscription.items?.data?.[0]?.price?.id ?? null;
  const mapped = priceId ? planForPriceId(priceId) : null;
  const planChange = mapped && PLANS[mapped.plan].kind === row.organization.kind ? mapped : null;
  await prisma.subscription.update({
    where: { id: row.id },
    data: {
      status: STATUS_MAP[subscription.status] ?? "UNPAID",
      stripeSubscriptionId: subscription.id,
      stripeCustomerId: row.stripeCustomerId ?? customerId,
      stripePriceId: priceId,
      ...(planChange ? { plan: planChange.plan, interval: planChange.interval } : {}),
      trialEndsAt: subscription.trial_end ? new Date(subscription.trial_end * 1000) : subscription.status === "trialing" ? row.trialEndsAt : null,
      currentPeriodEnd: periodEnd(subscription),
      cancelAtPeriodEnd: row.organization.closedAt && row.cancelAtPeriodEnd ? true : Boolean(subscription.cancel_at_period_end),
      lastEventAt: eventCreated,
    },
  });
  return "synced";
}

async function organizationForEvent(event: Stripe.Event): Promise<string | null> {
  const object = event.data.object as { customer?: string | { id: string } | null };
  const customerId = idOf(object.customer ?? null);
  if (!customerId) return null;
  const row = await prisma.subscription.findUnique({ where: { stripeCustomerId: customerId }, select: { organizationId: true } });
  return row?.organizationId ?? null;
}

/**
 * Applies a verified Stripe event once. Replays of the same event id are
 * ignored, so Stripe's at-least-once delivery cannot double-apply a change.
 */
export async function handleStripeEvent(event: Stripe.Event, gateway: Pick<BillingGateway, "subscriptions">) {
  const organizationId = await organizationForEvent(event);
  try {
    await prisma.billingEvent.create({ data: { stripeEventId: event.id, type: event.type, organizationId } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const prior = await prisma.billingEvent.findUnique({ where: { stripeEventId: event.id } });
      if (prior?.processedAt) return "duplicate";
    } else {
      throw error;
    }
  }
  const created = new Date(event.created * 1000);
  let outcome = "ignored";
  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      const subscriptionId = idOf(session.subscription);
      if (session.mode === "subscription" && subscriptionId) {
        outcome = await syncStripeSubscription(await gateway.subscriptions.retrieve(subscriptionId), created);
      }
      break;
    }
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
    case "customer.subscription.paused":
    case "customer.subscription.resumed":
      outcome = await syncStripeSubscription(event.data.object as Stripe.Subscription, created);
      break;
    case "invoice.payment_failed":
    case "invoice.paid":
      // Status changes arrive as customer.subscription.updated; keep the ledger row.
      outcome = "recorded";
      break;
    default:
      outcome = "ignored";
  }
  await prisma.billingEvent.update({ where: { stripeEventId: event.id }, data: { processedAt: new Date(), outcome } });
  if (outcome === "customer_mismatch" || outcome === "unmatched" || outcome === "duplicate_live_subscription") logServerEvent("billing_event_unmatched", { type: event.type, outcome });
  return outcome;
}

// ---------------------------------------------------------------------------
// Plan limits

export async function assertWorkerCapacity(actor: Actor) {
  const limit = actor.access.limits.maxWorkers;
  if (limit === null) return;
  const count = await prisma.employee.count({ where: { organizationId: actor.organizationId, status: "ACTIVE" } });
  if (!withinLimit(limit, count)) throw new AppError("plan_limit_workers");
}

export async function assertProjectCapacity(actor: Actor) {
  const limit = actor.access.limits.maxActiveProjects;
  if (limit === null) return;
  const count = await prisma.project.count({
    where: { organizationId: actor.organizationId, status: { in: ["PLANNED", "ACTIVE", "ON_HOLD"] } },
  });
  if (!withinLimit(limit, count)) throw new AppError("plan_limit_projects");
}

export async function assertMonitoringCapacity(actor: Actor) {
  const limit = actor.access.limits.maxMonitoredContractors;
  if (limit === null) return;
  const count = await prisma.complianceShare.count({ where: { agencyOrgId: actor.organizationId, status: { in: ["ACTIVE", "PENDING"] } } });
  if (!withinLimit(limit, count)) throw new AppError("plan_limit_monitoring");
}

export async function assertSolicitationCapacity(actor: Actor) {
  const limit = actor.access.limits.maxOpenSolicitations;
  if (limit === null) return;
  const count = await prisma.solicitation.count({ where: { organizationId: actor.organizationId, status: "OPEN" } });
  if (!withinLimit(limit, count)) throw new AppError("plan_limit_solicitations");
}
