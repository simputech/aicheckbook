/**
 * Run once after filling .env.local:
 *   npx tsx scripts/seed-stripe.ts
 *
 * Creates the Pro plan product + monthly price in Stripe and prints
 * the price ID to paste into STRIPE_PRO_PRICE_ID in .env.local.
 */
import Stripe from "stripe";
import * as dotenv from "dotenv";
import { resolve } from "path";

dotenv.config({ path: resolve(process.cwd(), ".env.local") });

async function main() {
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
    apiVersion: "2026-05-27.dahlia",
  });

  // Check if product already exists
  const existing = await stripe.products.search({
    query: 'name:"AI Checkbook Pro" AND active:"true"',
    limit: 1,
  });

  let product: Stripe.Product;
  if (existing.data.length > 0) {
    product = existing.data[0];
    console.log("Product already exists:", product.id);
  } else {
    product = await stripe.products.create({
      name: "AI Checkbook Pro",
      description: "Unlimited AI coaching, statement import, and weekly reviews.",
    });
    console.log("Created product:", product.id);
  }

  // Check if monthly price already exists
  const prices = await stripe.prices.list({ product: product.id, active: true, limit: 10 });
  const monthlyPrice = prices.data.find(
    (p) => p.recurring?.interval === "month" && p.unit_amount === 799
  );

  if (monthlyPrice) {
    console.log("Monthly price already exists:", monthlyPrice.id);
    console.log("\nAdd to .env.local:");
    console.log(`STRIPE_PRO_PRICE_ID=${monthlyPrice.id}`);
    return;
  }

  const price = await stripe.prices.create({
    product: product.id,
    unit_amount: 799, // $7.99/month
    currency: "usd",
    recurring: { interval: "month" },
  });

  console.log("Created price:", price.id);
  console.log("\nAdd to .env.local:");
  console.log(`STRIPE_PRO_PRICE_ID=${price.id}`);
}

main().catch(console.error);
