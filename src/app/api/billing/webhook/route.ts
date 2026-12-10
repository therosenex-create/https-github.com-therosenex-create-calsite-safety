import type Stripe from "stripe";
import { getStripe, webhookSecret } from "@/lib/billing/stripe";
import { logServerEvent } from "@/lib/log";
import { handleStripeEvent } from "@/lib/services/billing";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_BODY = 512 * 1024;

const json = (body: unknown, status: number) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/**
 * Stripe webhook. The raw body is verified with STRIPE_WEBHOOK_SECRET before
 * anything is read from it; unsigned or tampered requests change nothing.
 */
export async function POST(request: Request) {
  const secret = webhookSecret();
  if (!secret) return json({ error: "not_configured" }, 503);
  const signature = request.headers.get("stripe-signature");
  if (!signature) return json({ error: "missing_signature" }, 400);
  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > MAX_BODY) return json({ error: "too_large" }, 413);
  const body = await request.text();
  if (body.length > MAX_BODY) return json({ error: "too_large" }, 413);
  let stripe: Stripe;
  let event: Stripe.Event;
  try {
    stripe = getStripe();
    event = stripe.webhooks.constructEvent(body, signature, secret, 300);
  } catch {
    logServerEvent("billing_webhook_rejected", {});
    return json({ error: "invalid_signature" }, 400);
  }
  try {
    const outcome = await handleStripeEvent(event, stripe);
    return json({ received: true, outcome }, 200);
  } catch (error) {
    logServerEvent("billing_webhook_failed", { type: event.type, name: error instanceof Error ? error.name : "unknown" });
    // 500 makes Stripe retry later; the event ledger prevents double-application.
    return json({ error: "processing_failed" }, 500);
  }
}
