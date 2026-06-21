import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { createServiceClient } from "@/lib/supabase/server";

function getStripe() {
  return new Stripe(process.env.STRIPE_SECRET_KEY!, { apiVersion: "2026-05-27.dahlia" });
}

export async function POST(req: NextRequest) {
  const stripe = getStripe();
  const body = await req.text();
  const sig = req.headers.get("stripe-signature")!;

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const supabase = createServiceClient();

  if (event.type === "customer.subscription.created" || event.type === "customer.subscription.updated") {
    const sub = event.data.object as Stripe.Subscription;
    const customerId = sub.customer as string;
    const isActive = sub.status === "active" || sub.status === "trialing";

    const { data: users } = await supabase
      .from("users")
      .select("id")
      .eq("stripe_customer_id", customerId);

    if (users?.[0]) {
      await supabase.from("users").update({
        plan: isActive ? "pro" : "free",
        plan_expires_at: isActive && "current_period_end" in sub ? new Date((sub as unknown as { current_period_end: number }).current_period_end * 1000).toISOString() : null,
      }).eq("id", users[0].id);
    }
  }

  if (event.type === "customer.subscription.deleted") {
    const sub = event.data.object as Stripe.Subscription;
    const customerId = sub.customer as string;

    const { data: users } = await supabase.from("users").select("id").eq("stripe_customer_id", customerId);
    if (users?.[0]) {
      await supabase.from("users").update({ plan: "free", plan_expires_at: null }).eq("id", users[0].id);
    }
  }

  return NextResponse.json({ received: true });
}
