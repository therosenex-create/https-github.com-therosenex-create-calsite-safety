import Stripe from "stripe";
import { PRODUCT_NAME } from "../brand";
import { AppError } from "../errors";

type Env = Record<string, string | undefined>;

/**
 * The slice of the Stripe SDK the app uses. Services take this interface so tests
 * can pass a fake without network access.
 */
export type BillingGateway = {
  customers: { create(params: Stripe.CustomerCreateParams): Promise<{ id: string }> };
  checkout: { sessions: { create(params: Stripe.Checkout.SessionCreateParams): Promise<{ id: string; url: string | null }> } };
  billingPortal: { sessions: { create(params: Stripe.BillingPortal.SessionCreateParams): Promise<{ url: string }> } };
  subscriptions: {
    retrieve(id: string): Promise<Stripe.Subscription>;
    list(params: Stripe.SubscriptionListParams): Promise<{ data: Pick<Stripe.Subscription, "id" | "status">[] }>;
    /** Schedules cancellation at the end of the paid period. */
    update(id: string, params: { cancel_at_period_end: true }): Promise<{ id: string; status: string; cancel_at_period_end?: boolean | null }>;
    /** Ends a subscription that has no paid period. Stripe rejects cancel_at_period_end while status is incomplete. */
    cancel(id: string): Promise<{ id: string; status: string }>;
  };
};

let cached: Stripe | null = null;

export function stripeKeyProblem(key: string | undefined, env: Env = process.env): string | null {
  if (!key) return "missing";
  if (key.startsWith("sk_test_") || key.startsWith("rk_test_")) return null;
  if (key.startsWith("sk_live_") || key.startsWith("rk_live_")) {
    // Live charges need an explicit, deliberate switch in the deploy settings.
    return env.STRIPE_ALLOW_LIVE === "true" ? null : "live_key_blocked";
  }
  return "unrecognized";
}

export function getStripe(env: Env = process.env): Stripe {
  const key = env.STRIPE_SECRET_KEY?.trim();
  if (stripeKeyProblem(key, env)) throw new AppError("billing_not_configured");
  if (!cached) cached = new Stripe(key as string, { maxNetworkRetries: 2, timeout: 20_000, appInfo: { name: PRODUCT_NAME } });
  return cached;
}

export function webhookSecret(env: Env = process.env): string | null {
  const secret = env.STRIPE_WEBHOOK_SECRET?.trim();
  return secret && secret.startsWith("whsec_") ? secret : null;
}

export function billingConfigured(env: Env = process.env) {
  return stripeKeyProblem(env.STRIPE_SECRET_KEY?.trim(), env) === null && webhookSecret(env) !== null;
}
