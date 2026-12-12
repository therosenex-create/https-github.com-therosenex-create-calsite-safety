import Stripe from "stripe";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST as webhook } from "../src/app/api/billing/webhook/route";
import { accessFor } from "../src/lib/billing/entitlements";
import { PLANS, planForPriceId, plansFor, priceIdFor } from "../src/lib/billing/plans";
import { stripeKeyProblem, type BillingGateway } from "../src/lib/billing/stripe";
import { prisma } from "../src/lib/db";
import { cancelLiveSubscription, handleStripeEvent, openBillingPortal, startCheckout } from "../src/lib/services/billing";
import { addWorker, createAgency, createCompany } from "./helpers";

const DAY = 24 * 60 * 60 * 1000;
const WEBHOOK_SECRET = "whsec_test_site_safety_secret";
const ENV_KEYS = ["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET", "STRIPE_PRICE_CONTRACTOR_PRO_MONTH", "STRIPE_PRICE_CONTRACTOR_PRO_YEAR", "STRIPE_PRICE_AGENCY_STANDARD_MONTH", "BILLING_ENFORCED"];
const saved: Record<string, string | undefined> = {};

beforeEach(() => {
  for (const key of ENV_KEYS) saved[key] = process.env[key];
  process.env.STRIPE_SECRET_KEY = "sk_test_unit";
  process.env.STRIPE_WEBHOOK_SECRET = WEBHOOK_SECRET;
  process.env.STRIPE_PRICE_CONTRACTOR_PRO_MONTH = "price_pro_month";
  process.env.STRIPE_PRICE_CONTRACTOR_PRO_YEAR = "price_pro_year";
  process.env.STRIPE_PRICE_AGENCY_STANDARD_MONTH = "price_agency_month";
});

afterEach(() => {
  for (const key of ENV_KEYS) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
});

function fakeGateway() {
  const calls = { customers: 0, checkout: [] as Stripe.Checkout.SessionCreateParams[], portal: 0, stripeSubs: [] as { id: string; status: Stripe.Subscription.Status }[] };
  const gateway: BillingGateway = {
    customers: {
      create: async () => {
        calls.customers += 1;
        return { id: `cus_test_${calls.customers}` };
      },
    },
    checkout: {
      sessions: {
        create: async (params) => {
          calls.checkout.push(params);
          return { id: "cs_test_1", url: "https://checkout.stripe.com/c/pay/cs_test_1" };
        },
      },
    },
    billingPortal: { sessions: { create: async () => ((calls.portal += 1), { url: "https://billing.stripe.com/p/session/test" }) } },
    subscriptions: {
      retrieve: async () => subscriptionObject("sub_1", "cus_test_1", "active", "price_pro_month"),
      list: async () => ({ data: calls.stripeSubs }),
      update: async (id, params) => ({ id, status: "active", cancel_at_period_end: params.cancel_at_period_end }),
      cancel: async (id) => ({ id, status: "canceled" }),
    },
  };
  return { gateway, calls };
}

function subscriptionObject(id: string, customer: string, status: Stripe.Subscription.Status, price: string, extra: Record<string, unknown> = {}) {
  const periodEnd = Math.floor((Date.now() + 30 * DAY) / 1000);
  return {
    id,
    object: "subscription",
    customer,
    status,
    cancel_at_period_end: false,
    trial_end: null,
    metadata: {},
    items: { object: "list", data: [{ id: "si_1", object: "subscription_item", price: { id: price, object: "price" }, current_period_end: periodEnd }] },
    ...extra,
  } as unknown as Stripe.Subscription;
}

function eventOf(id: string, type: string, object: unknown, createdMs = Date.now()) {
  return { id, object: "event", type, created: Math.floor(createdMs / 1000), data: { object } } as unknown as Stripe.Event;
}

function signedRequest(payload: string, secret = WEBHOOK_SECRET) {
  const header = Stripe.webhooks.generateTestHeaderString({ payload, secret });
  return new Request("https://site-safety.test/api/billing/webhook", {
    method: "POST",
    headers: { "stripe-signature": header, "content-type": "application/json" },
    body: payload,
  });
}

describe("plans and entitlements", () => {
  it("defines three contractor and two agency plans with annual at 10x monthly", () => {
    expect(plansFor("CONTRACTOR").map((plan) => plan.monthlyCents)).toEqual([5900, 17900, 44900]);
    expect(plansFor("AGENCY").map((plan) => plan.monthlyCents)).toEqual([39900, 119900]);
    for (const plan of Object.values(PLANS)) expect(plan.annualCents).toBe(plan.monthlyCents * 10);
  });

  it("maps Stripe price ids both ways and ignores malformed values", () => {
    expect(priceIdFor("CONTRACTOR_PRO", "MONTH")).toBe("price_pro_month");
    expect(planForPriceId("price_pro_year")).toEqual({ plan: "CONTRACTOR_PRO", interval: "YEAR" });
    expect(planForPriceId("price_unknown")).toBeNull();
    expect(priceIdFor("CONTRACTOR_STARTER", "MONTH", { STRIPE_PRICE_CONTRACTOR_STARTER_MONTH: "not-a-price" })).toBeNull();
  });

  it("computes access for every subscription state", () => {
    const now = new Date("2027-01-15T12:00:00Z");
    const base = { plan: "CONTRACTOR_PRO" as const, trialEndsAt: null, currentPeriodEnd: null, cancelAtPeriodEnd: false };
    expect(accessFor({ ...base, status: "TRIALING", trialEndsAt: new Date(now.getTime() + DAY) }, "CONTRACTOR", { now, enforced: true }).reason).toBe("trial");
    const expired = accessFor({ ...base, status: "TRIALING", trialEndsAt: new Date(now.getTime() - 1) }, "CONTRACTOR", { now, enforced: true });
    expect(expired).toMatchObject({ reason: "trial_expired", writable: false });
    expect(expired.features.size).toBe(0);
    expect(accessFor({ ...base, status: "ACTIVE" }, "CONTRACTOR", { now, enforced: true }).features.has("bid_desk")).toBe(true);
    expect(accessFor({ ...base, status: "PAST_DUE" }, "CONTRACTOR", { now, enforced: true })).toMatchObject({ reason: "past_due", writable: true });
    expect(accessFor({ ...base, status: "CANCELED" }, "CONTRACTOR", { now, enforced: true })).toMatchObject({ reason: "lapsed", writable: false });
    expect(accessFor(null, "CONTRACTOR", { now, enforced: true })).toMatchObject({ reason: "no_subscription", writable: false });
    // A contractor plan never unlocks agency features, even if a row is wrong.
    expect(accessFor({ ...base, status: "ACTIVE" }, "AGENCY", { now, enforced: true }).plan).toBe("AGENCY_STANDARD");
    const open = accessFor({ ...base, status: "CANCELED" }, "CONTRACTOR", { now, enforced: false });
    expect(open).toMatchObject({ reason: "unenforced", writable: true });
    expect(open.limits.maxWorkers).toBeNull();
  });

  it("refuses live Stripe keys unless explicitly allowed", () => {
    expect(stripeKeyProblem("sk_test_123", {})).toBeNull();
    expect(stripeKeyProblem("sk_live_123", {})).toBe("live_key_blocked");
    expect(stripeKeyProblem("sk_live_123", { STRIPE_ALLOW_LIVE: "true" })).toBeNull();
    expect(stripeKeyProblem(undefined, {})).toBe("missing");
    expect(stripeKeyProblem("pk_test_123", {})).toBe("unrecognized");
  });
});

describe("checkout and portal", () => {
  it("creates one Stripe customer and a subscription checkout that carries the remaining trial", async () => {
    const admin = await createCompany();
    const { gateway, calls } = fakeGateway();
    const url = await startCheckout(admin, { plan: "CONTRACTOR_PRO", interval: "MONTH" }, { gateway, baseUrl: "https://app.example" });
    expect(url).toContain("checkout.stripe.com");
    await startCheckout(admin, { plan: "CONTRACTOR_PRO", interval: "YEAR" }, { gateway, baseUrl: "https://app.example" });
    expect(calls.customers).toBe(1);
    const params = calls.checkout[0];
    expect(params.mode).toBe("subscription");
    expect(params.line_items).toEqual([{ price: "price_pro_month", quantity: 1 }]);
    expect(params.client_reference_id).toBe(admin.organizationId);
    expect(params.subscription_data?.trial_end).toBeGreaterThan(Math.floor(Date.now() / 1000) + 12 * 86400);
    expect(calls.checkout[1].line_items).toEqual([{ price: "price_pro_year", quantity: 1 }]);
    const sub = await prisma.subscription.findUniqueOrThrow({ where: { organizationId: admin.organizationId } });
    expect(sub.stripeCustomerId).toBe("cus_test_1");
  });

  it("rejects the wrong side's plans, unconfigured prices, and non-admins", async () => {
    const admin = await createCompany();
    const agency = await createAgency();
    const worker = await addWorker(admin);
    const { gateway } = fakeGateway();
    const deps = { gateway, baseUrl: "https://app.example" };
    await expect(startCheckout(admin, { plan: "AGENCY_STANDARD", interval: "MONTH" }, deps)).rejects.toMatchObject({ code: "invalid" });
    await expect(startCheckout(admin, { plan: "CONTRACTOR_STARTER", interval: "MONTH" }, deps)).rejects.toMatchObject({ code: "billing_not_configured" });
    await expect(startCheckout(worker, { plan: "CONTRACTOR_PRO", interval: "MONTH" }, deps)).rejects.toMatchObject({ code: "forbidden" });
    await expect(openBillingPortal(admin, deps)).rejects.toMatchObject({ code: "billing_no_customer" });
    expect(await startCheckout(agency, { plan: "AGENCY_STANDARD", interval: "MONTH" }, deps)).toContain("checkout.stripe.com");
  });

  it("opens the portal when Stripe already has a live subscription the webhook has not delivered yet", async () => {
    const admin = await createCompany();
    const { gateway, calls } = fakeGateway();
    calls.stripeSubs.push({ id: "sub_pending", status: "trialing" });
    const url = await startCheckout(admin, { plan: "CONTRACTOR_PRO", interval: "MONTH" }, { gateway, baseUrl: "https://app.example" });
    expect(url).toContain("billing.stripe.com");
    expect(calls.checkout).toHaveLength(0);
  });

  it("still opens checkout when Stripe only has an unfinished (incomplete) subscription", async () => {
    const admin = await createCompany();
    const { gateway, calls } = fakeGateway();
    calls.stripeSubs.push({ id: "sub_unpaid", status: "incomplete" });
    const url = await startCheckout(admin, { plan: "CONTRACTOR_PRO", interval: "MONTH" }, { gateway, baseUrl: "https://app.example" });
    expect(url).toContain("checkout.stripe.com");
    expect(calls.checkout).toHaveLength(1);
  });

  it("sends a paying customer to the portal instead of a second checkout", async () => {
    const admin = await createCompany();
    await prisma.subscription.update({
      where: { organizationId: admin.organizationId },
      data: { stripeCustomerId: "cus_live_flow", stripeSubscriptionId: "sub_existing", status: "ACTIVE" },
    });
    const { gateway, calls } = fakeGateway();
    const url = await startCheckout(admin, { plan: "CONTRACTOR_PRO", interval: "MONTH" }, { gateway, baseUrl: "https://app.example" });
    expect(url).toContain("billing.stripe.com");
    expect(calls.checkout).toHaveLength(0);
    expect(calls.portal).toBe(1);
  });
});

describe("webhooks", () => {
  async function companyWithCustomer(customer = "cus_hook") {
    const admin = await createCompany();
    await prisma.subscription.update({ where: { organizationId: admin.organizationId }, data: { stripeCustomerId: customer } });
    return admin;
  }

  it("verifies the signature, applies the subscription, and ignores replays", async () => {
    const admin = await companyWithCustomer();
    const event = eventOf("evt_1", "customer.subscription.updated", subscriptionObject("sub_1", "cus_hook", "active", "price_pro_month"));
    const payload = JSON.stringify(event);
    const first = await webhook(signedRequest(payload));
    expect(first.status).toBe(200);
    expect(await first.json()).toMatchObject({ outcome: "synced" });
    const sub = await prisma.subscription.findUniqueOrThrow({ where: { organizationId: admin.organizationId } });
    expect(sub).toMatchObject({ status: "ACTIVE", plan: "CONTRACTOR_PRO", interval: "MONTH", stripeSubscriptionId: "sub_1" });
    expect(sub.currentPeriodEnd?.getTime()).toBeGreaterThan(Date.now());
    const replay = await webhook(signedRequest(payload));
    expect(await replay.json()).toMatchObject({ outcome: "duplicate" });
    expect(await prisma.billingEvent.count()).toBe(1);
  });

  it("rejects unsigned and tampered requests without touching data", async () => {
    const admin = await companyWithCustomer();
    const payload = JSON.stringify(eventOf("evt_bad", "customer.subscription.updated", subscriptionObject("sub_1", "cus_hook", "canceled", "price_pro_month")));
    const wrongSecret = await webhook(signedRequest(payload, "whsec_attacker"));
    expect(wrongSecret.status).toBe(400);
    const unsigned = await webhook(new Request("https://site-safety.test/api/billing/webhook", { method: "POST", body: payload }));
    expect(unsigned.status).toBe(400);
    const sub = await prisma.subscription.findUniqueOrThrow({ where: { organizationId: admin.organizationId } });
    expect(sub.status).toBe("TRIALING");
    expect(await prisma.billingEvent.count()).toBe(0);
    delete process.env.STRIPE_WEBHOOK_SECRET;
    expect((await webhook(signedRequest(payload))).status).toBe(503);
  });

  it("ignores stale events, unknown customers, and plans from the other side", async () => {
    const admin = await companyWithCustomer();
    await handleStripeEvent(eventOf("evt_new", "customer.subscription.updated", subscriptionObject("sub_1", "cus_hook", "active", "price_pro_month")), fakeGateway().gateway);
    const stale = await handleStripeEvent(
      eventOf("evt_old", "customer.subscription.updated", subscriptionObject("sub_1", "cus_hook", "canceled", "price_pro_month"), Date.now() - 60 * 60 * 1000),
      fakeGateway().gateway,
    );
    expect(stale).toBe("stale");
    expect((await prisma.subscription.findUniqueOrThrow({ where: { organizationId: admin.organizationId } })).status).toBe("ACTIVE");

    const unmatched = await handleStripeEvent(eventOf("evt_x", "customer.subscription.updated", subscriptionObject("sub_9", "cus_nobody", "active", "price_pro_month")), fakeGateway().gateway);
    expect(unmatched).toBe("unmatched");

    await handleStripeEvent(eventOf("evt_cross", "customer.subscription.updated", subscriptionObject("sub_1", "cus_hook", "active", "price_agency_month"), Date.now() + 1000), fakeGateway().gateway);
    expect((await prisma.subscription.findUniqueOrThrow({ where: { organizationId: admin.organizationId } })).plan).toBe("CONTRACTOR_PRO");
  });

  it("does not let an older subscription on the same customer replace the live one", async () => {
    const admin = await companyWithCustomer();
    const gateway = fakeGateway().gateway;
    await handleStripeEvent(eventOf("evt_live", "customer.subscription.updated", subscriptionObject("sub_live", "cus_hook", "active", "price_pro_month")), gateway);
    const outcome = await handleStripeEvent(
      eventOf("evt_old_sub", "customer.subscription.updated", subscriptionObject("sub_abandoned", "cus_hook", "incomplete_expired", "price_pro_month"), Date.now() + 1000),
      gateway,
    );
    expect(outcome).toBe("other_subscription");
    const second = await handleStripeEvent(
      eventOf("evt_dup", "customer.subscription.created", subscriptionObject("sub_second", "cus_hook", "trialing", "price_pro_month"), Date.now() + 2000),
      gateway,
    );
    expect(second).toBe("duplicate_live_subscription");
    const sub = await prisma.subscription.findUniqueOrThrow({ where: { organizationId: admin.organizationId } });
    expect(sub).toMatchObject({ stripeSubscriptionId: "sub_live", status: "ACTIVE" });
  });

  it("does not let a late active webhook reopen a closed workspace", async () => {
    const admin = await createCompany();
    await prisma.organization.update({ where: { id: admin.organizationId }, data: { closedAt: new Date() } });
    await prisma.subscription.update({
      where: { organizationId: admin.organizationId },
      data: {
        status: "CANCELED",
        stripeCustomerId: "cus_closed",
        stripeSubscriptionId: "sub_closed",
        lastEventAt: new Date(Date.now() - 86_400_000),
      },
    });
    const outcome = await handleStripeEvent(
      eventOf("evt_late_active", "customer.subscription.updated", subscriptionObject("sub_closed", "cus_closed", "active", "price_pro_month")),
      fakeGateway().gateway,
    );
    expect(outcome).toBe("workspace_closed");
    expect((await prisma.subscription.findUniqueOrThrow({ where: { organizationId: admin.organizationId } })).status).toBe("CANCELED");
  });

  it("stops renewal at the end of the paid period and does not cancel twice", async () => {
    const ended = {
      subscriptions: {
        retrieve: async () => ({ id: "sub_done", status: "canceled", cancel_at_period_end: false }) as Stripe.Subscription,
        list: async () => ({ data: [] }),
        update: async () => {
          throw new Error("should not update an ended subscription");
        },
        cancel: async () => {
          throw new Error("should not cancel an ended subscription");
        },
      },
    };
    expect(await cancelLiveSubscription("sub_done", ended)).toMatchObject({ id: "sub_done", status: "canceled", cancelAtPeriodEnd: false });

    const already = {
      subscriptions: {
        retrieve: async () => ({ id: "sub_scheduled", status: "active", cancel_at_period_end: true }) as Stripe.Subscription,
        list: async () => ({ data: [] }),
        update: async () => {
          throw new Error("should not schedule twice");
        },
        cancel: async () => {
          throw new Error("should not cancel a scheduled subscription");
        },
      },
    };
    expect(await cancelLiveSubscription("sub_scheduled", already)).toMatchObject({ id: "sub_scheduled", status: "active", cancelAtPeriodEnd: true });

    const updates: { id: string; cancel_at_period_end: true }[] = [];
    const live = {
      subscriptions: {
        retrieve: async () => ({ id: "sub_live", status: "active", cancel_at_period_end: false }) as Stripe.Subscription,
        list: async () => ({ data: [] }),
        update: async (id: string, params: { cancel_at_period_end: true }) => {
          updates.push({ id, cancel_at_period_end: params.cancel_at_period_end });
          return { id, status: "active", cancel_at_period_end: true };
        },
        cancel: async () => {
          throw new Error("a paid subscription is not canceled immediately");
        },
      },
    };
    expect(await cancelLiveSubscription("sub_live", live)).toMatchObject({ id: "sub_live", status: "active", cancelAtPeriodEnd: true });
    expect(updates).toEqual([{ id: "sub_live", cancel_at_period_end: true }]);
  });

  it("cancels an incomplete subscription now because it has no paid period", async () => {
    const canceled: string[] = [];
    const gateway = {
      subscriptions: {
        retrieve: async () => ({ id: "sub_incomplete", status: "incomplete", cancel_at_period_end: false }) as Stripe.Subscription,
        list: async () => ({ data: [] }),
        update: async () => {
          throw new Error("Stripe rejects cancel_at_period_end while incomplete");
        },
        cancel: async (id: string) => {
          canceled.push(id);
          return { id, status: "canceled" };
        },
      },
    };
    expect(await cancelLiveSubscription("sub_incomplete", gateway)).toMatchObject({
      id: "sub_incomplete",
      status: "canceled",
      cancelAtPeriodEnd: false,
    });
    expect(canceled).toEqual(["sub_incomplete"]);
  });

  it("does not bind a different live subscription to a closed workspace", async () => {
    const admin = await createCompany();
    await prisma.organization.update({ where: { id: admin.organizationId }, data: { closedAt: new Date() } });
    await prisma.subscription.update({
      where: { organizationId: admin.organizationId },
      data: {
        status: "UNPAID",
        cancelAtPeriodEnd: true,
        stripeCustomerId: "cus_closed_unpaid",
        stripeSubscriptionId: "sub_old",
        lastEventAt: new Date(Date.now() - 86_400_000),
      },
    });
    const outcome = await handleStripeEvent(
      eventOf("evt_other_live", "customer.subscription.updated", subscriptionObject("sub_new", "cus_closed_unpaid", "active", "price_pro_month")),
      fakeGateway().gateway,
    );
    expect(outcome).toBe("duplicate_live_subscription");
    const sub = await prisma.subscription.findUniqueOrThrow({ where: { organizationId: admin.organizationId } });
    expect(sub).toMatchObject({ status: "UNPAID", stripeSubscriptionId: "sub_old", cancelAtPeriodEnd: true });
  });

  it("records a later past-due event on a closed workspace that is still in its paid period", async () => {
    const admin = await createCompany();
    await prisma.organization.update({ where: { id: admin.organizationId }, data: { closedAt: new Date() } });
    await prisma.subscription.update({
      where: { organizationId: admin.organizationId },
      data: {
        status: "ACTIVE",
        cancelAtPeriodEnd: true,
        stripeCustomerId: "cus_period",
        stripeSubscriptionId: "sub_period",
        lastEventAt: new Date(Date.now() - 86_400_000),
      },
    });
    const outcome = await handleStripeEvent(
      eventOf("evt_past_due", "customer.subscription.updated", subscriptionObject("sub_period", "cus_period", "past_due", "price_pro_month", { cancel_at_period_end: false })),
      fakeGateway().gateway,
    );
    expect(outcome).toBe("synced");
    const sub = await prisma.subscription.findUniqueOrThrow({ where: { organizationId: admin.organizationId } });
    expect(sub.status).toBe("PAST_DUE");
    expect(sub.cancelAtPeriodEnd).toBe(true);
    expect((await prisma.organization.findUniqueOrThrow({ where: { id: admin.organizationId } })).closedAt).not.toBeNull();
  });

  it("syncs a completed checkout and a cancellation into read-only access", async () => {
    process.env.BILLING_ENFORCED = "true";
    const admin = await companyWithCustomer("cus_test_1");
    const gateway = fakeGateway().gateway;
    const outcome = await handleStripeEvent(eventOf("evt_cs", "checkout.session.completed", { id: "cs_1", object: "checkout.session", mode: "subscription", subscription: "sub_1", customer: "cus_test_1" }), gateway);
    expect(outcome).toBe("synced");
    expect((await prisma.subscription.findUniqueOrThrow({ where: { organizationId: admin.organizationId } })).status).toBe("ACTIVE");
    await handleStripeEvent(eventOf("evt_del", "customer.subscription.deleted", subscriptionObject("sub_1", "cus_test_1", "canceled", "price_pro_month"), Date.now() + 1000), gateway);
    const sub = await prisma.subscription.findUniqueOrThrow({ where: { organizationId: admin.organizationId } });
    expect(sub.status).toBe("CANCELED");
    expect(accessFor(sub, "CONTRACTOR").writable).toBe(false);
  });
});
