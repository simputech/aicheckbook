import { NextResponse } from "next/server";

export async function POST() {
  const checkoutUrl = process.env.STRIPE_PAYMENT_LINK_URL;

  if (!checkoutUrl) {
    return NextResponse.json(
      { error: "Missing STRIPE_PAYMENT_LINK_URL configuration." },
      { status: 503 },
    );
  }

  return NextResponse.json({ checkoutUrl });
}
