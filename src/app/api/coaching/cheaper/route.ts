import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { findCheaperAlternative, resolvePartnerOffer } from "@/lib/ai/coaching";
import { getUsageTier, currentMonth } from "@/lib/ai/usage";

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { payee, amount, frequency } = await req.json();
  if (!payee || !amount) {
    return NextResponse.json({ error: "payee and amount required" }, { status: 400 });
  }

  const { data: usageRow } = await supabase
    .from("usage").select("estimated_cost_usd")
    .eq("user_id", user.id).eq("month", currentMonth()).single();

  const tier = getUsageTier(usageRow?.estimated_cost_usd ?? 0);
  if (tier === "paused") {
    return NextResponse.json({ error: "AI coaching is paused for this month." }, { status: 403 });
  }

  const result = await findCheaperAlternative(
    payee, amount, frequency ?? "monthly", tier === "haiku_only"
  );
  const offer = resolvePartnerOffer(result.partnerRef);

  return NextResponse.json({ result, offer });
}
