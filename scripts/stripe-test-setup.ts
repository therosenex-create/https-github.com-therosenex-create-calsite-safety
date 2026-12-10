/**
 * Creates the Site Safety plans in Stripe TEST mode and prints the env vars to paste into Netlify.
 *
 *   STRIPE_SECRET_KEY=sk_test_... npm run stripe:test-setup
 *
 * Safe to run more than once: products are found by metadata and prices by lookup_key, so nothing
 * is duplicated. Refuses live keys. It creates products and prices only and charges no one.
 */
import Stripe from "stripe";
import { PLAN_KEYS, PLANS, priceEnvName } from "../src/lib/billing/plans";

async function main() {
  const key = process.env.STRIPE_SECRET_KEY ?? "";
  if (!/^(sk|rk)_test_/.test(key)) {
    console.error("Refusing to run: STRIPE_SECRET_KEY must be a TEST key (sk_test_... or rk_test_...).");
    process.exit(1);
  }
  const stripe = new Stripe(key);

  async function product(planKey: string, name: string) {
    const found = await stripe.products.list({ active: true, limit: 100 });
    const hit = found.data.find((item) => item.metadata?.plan_key === planKey);
    if (hit) return hit;
    return stripe.products.create({ name: `Site Safety ${name}`, metadata: { plan_key: planKey } });
  }

  async function price(productId: string, lookupKey: string, cents: number, interval: "month" | "year") {
    const existing = await stripe.prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 });
    const hit = existing.data[0];
    if (hit && hit.unit_amount === cents && hit.recurring?.interval === interval && hit.product === productId) return hit;
    return stripe.prices.create({
      product: productId,
      currency: "usd",
      unit_amount: cents,
      recurring: { interval },
      lookup_key: lookupKey,
      transfer_lookup_key: Boolean(hit),
    });
  }

  const lines: string[] = [];
  for (const planKey of PLAN_KEYS) {
    const plan = PLANS[planKey];
    const prod = await product(planKey, plan.name);
    const month = await price(prod.id, `${planKey.toLowerCase()}_month`, plan.monthlyCents, "month");
    const year = await price(prod.id, `${planKey.toLowerCase()}_year`, plan.annualCents, "year");
    lines.push(`${priceEnvName(planKey, "MONTH")}=${month.id}`, `${priceEnvName(planKey, "YEAR")}=${year.id}`);
    console.error(`ok ${planKey}: ${plan.monthlyCents / 100} USD/month, ${plan.annualCents / 100} USD/year`);
  }
  console.log("\n# Paste into Netlify > Site configuration > Environment variables (plus STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET):");
  console.log(lines.join("\n"));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
