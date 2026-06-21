import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { balanceSummary } from "@/lib/ledger";
import { getProactiveMoment, findCheaperAlternative, resolvePartnerOffer } from "@/lib/ai/coaching";
import { getUsageTier, currentMonth } from "@/lib/ai/usage";
import type { LedgerAccount, LedgerTx } from "@/lib/ledger";
import type { AnalyticsTx } from "@/lib/analytics";

/**
 * POST /api/coaching/moment
 * Called immediately after a transaction commits.
 * Body: { accountId, transactionId }
 * Returns: { moment: ProactiveMoment | null }
 */
export async function POST(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname.endsWith("/cheaper")) {
    return handleFindCheaper(req);
  }

  return handleMoment(req);
}

async function handleMoment(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { accountId, transactionId } = await req.json();
  if (!accountId || !transactionId) {
    return NextResponse.json({ error: "accountId and transactionId required" }, { status: 400 });
  }

  // Check usage tier
  const { data: usageRow } = await supabase
    .from("usage").select("estimated_cost_usd, coaching_paused")
    .eq("user_id", user.id).eq("month", currentMonth()).single();

  const tier = getUsageTier(usageRow?.estimated_cost_usd ?? 0);
  if (tier === "paused") return NextResponse.json({ moment: null });

  // Load the committed transaction
  const { data: tx } = await supabase
    .from("transactions")
    .select("payee, amount, direction, date, category_id")
    .eq("id", transactionId).eq("user_id", user.id).single();

  if (!tx) return NextResponse.json({ moment: null });

  // Load account + recent transactions for context
  const { data: account } = await supabase
    .from("accounts").select("opening_balance").eq("id", accountId).single();

  const { data: txRows } = await supabase
    .from("transactions")
    .select("id, date, payee, amount, direction, status")
    .eq("account_id", accountId)
    .order("date", { ascending: false })
    .limit(200);

  const ledgerAccount: LedgerAccount = { opening_balance: account?.opening_balance ?? 0 };
  const ledgerTxs: LedgerTx[] = (txRows ?? []).map((t) => ({
    id: t.id, amount: Math.abs(t.amount), direction: t.direction,
    status: t.status, date: t.date,
  }));
  const analyticsTxs: AnalyticsTx[] = (txRows ?? []).map((t) => ({
    id: t.id, date: t.date, payee: t.payee, amount: Math.abs(t.amount),
    direction: t.direction, status: t.status,
  }));

  const summary = balanceSummary(ledgerAccount, ledgerTxs);

  const moment = await getProactiveMoment({
    tx: {
      payee: tx.payee,
      amount: Math.abs(tx.amount),
      direction: tx.direction,
      date: tx.date,
    },
    summary,
    recentTxs: analyticsTxs,
    useHaiku: tier === "haiku_only",
  });

  // Persist coaching insight if generated
  if (moment) {
    await supabase.from("insights").insert({
      user_id: user.id,
      type: "coaching",
      content: moment.message,
    });
  }

  return NextResponse.json({ moment });
}

async function handleFindCheaper(req: NextRequest) {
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
