import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@/lib/supabase/server";
import { balanceSummary } from "@/lib/ledger";
import {
  spendingByMonth, incomeByMonth, detectRecurring,
  detectAnomalies, forecastMonths, auditSubscriptions, upcomingBills,
} from "@/lib/analytics";
import { SONNET } from "@/lib/ai/models";
import { getUsageTier, currentMonth } from "@/lib/ai/usage";
import type { LedgerAccount, LedgerTx } from "@/lib/ledger";
import type { AnalyticsTx } from "@/lib/analytics";

function getAnthropic() {
  return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
}

export async function GET(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const accountId = req.nextUrl.searchParams.get("accountId");
  if (!accountId) return NextResponse.json({ error: "accountId required" }, { status: 400 });

  // Load account + transactions
  const { data: account } = await supabase
    .from("accounts").select("opening_balance").eq("id", accountId).single();

  const { data: txRows } = await supabase
    .from("transactions")
    .select("id, date, payee, amount, direction, status, category_id")
    .eq("account_id", accountId)
    .order("date", { ascending: false })
    .limit(1000);

  const ledgerAccount: LedgerAccount = { opening_balance: account?.opening_balance ?? 0 };
  const ledgerTxs: LedgerTx[] = (txRows ?? []).map((t) => ({
    id: t.id, amount: Math.abs(t.amount), direction: t.direction,
    status: t.status, date: t.date,
  }));
  const analyticsTxs: AnalyticsTx[] = (txRows ?? []).map((t) => ({
    id: t.id, date: t.date, payee: t.payee,
    amount: Math.abs(t.amount), direction: t.direction,
    status: t.status, category_id: t.category_id,
  }));

  const summary = balanceSummary(ledgerAccount, ledgerTxs);
  const today = new Date().toISOString().slice(0, 10);
  const thisMonth = today.slice(0, 7);

  // Pure analytics — no AI
  const spendByMonth = spendingByMonth(analyticsTxs);
  const incByMonth = incomeByMonth(analyticsTxs);
  const recurring = detectRecurring(analyticsTxs);
  const anomalies = detectAnomalies(analyticsTxs);
  const subscriptions = auditSubscriptions(analyticsTxs, today);
  const bills = upcomingBills(analyticsTxs, today, 30);
  const forecast = forecastMonths(analyticsTxs, recurring, 3);

  // Check usage tier for narration
  const { data: usageRow } = await supabase
    .from("usage").select("estimated_cost_usd")
    .eq("user_id", user.id).eq("month", currentMonth()).single();
  const tier = getUsageTier(usageRow?.estimated_cost_usd ?? 0);

  // Narrate with Sonnet if tier allows, else skip
  let narration: string | null = null;
  if (tier !== "paused") {
    const client = getAnthropic();
    const narrateModel = tier === "full" ? SONNET : SONNET;
    const spendThisMonth = spendByMonth[thisMonth] ?? 0;
    const incomeThisMonth = incByMonth[thisMonth] ?? 0;

    const prompt = `Give one sentence of calm, specific financial context for this user's insights page. Be concrete — mention real numbers. No bullet points, no headers. Sentence case.

Data:
- Spent this month: $${spendThisMonth.toFixed(2)}
- Income this month: $${incomeThisMonth.toFixed(2)}
- Safe to spend: $${summary.safeToSpend.toFixed(2)}
- Active subscriptions: ${subscriptions.filter((s) => s.active).length}
- Upcoming bills (30 days): ${bills.length}
- Anomalies flagged: ${anomalies.length}`;

    try {
      const res = await client.messages.create({
        model: narrateModel,
        max_tokens: 128,
        system: [{ type: "text", text: "One-sentence financial context. Calm and specific.", cache_control: { type: "ephemeral" } }],
        messages: [{ role: "user", content: prompt }],
      });
      const text = res.content.find((c) => c.type === "text");
      if (text?.type === "text") narration = text.text;
    } catch {
      // Narration is optional — analytics still ship
    }
  }

  return NextResponse.json({
    summary,
    spendByMonth,
    incByMonth,
    recurring,
    anomalies: anomalies.map((a) => ({ ...a.tx, reason: a.reason, zScore: a.zScore })),
    subscriptions,
    bills,
    forecast,
    narration,
    today,
    thisMonth,
  });
}

/** Trigger a weekly review batch submission (called from cron or manually). */
export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { submitWeeklyReviewBatch } = await import("@/lib/ai/weekly-review");
  const { balanceSummary: bs } = await import("@/lib/ledger");
  const { safeToSpend: sts, clearedBalance: cb } = await import("@/lib/ledger");

  const { data: accounts } = await supabase
    .from("accounts").select("id, opening_balance").eq("user_id", user.id);

  if (!accounts?.length) return NextResponse.json({ error: "No accounts" }, { status: 400 });

  const accountId = accounts[0].id;
  const { data: txRows } = await supabase
    .from("transactions").select("id, date, payee, amount, direction, status, category_id")
    .eq("account_id", accountId).order("date", { ascending: false }).limit(1000);

  const ledgerAccount: LedgerAccount = { opening_balance: accounts[0].opening_balance };
  const ledgerTxs: LedgerTx[] = (txRows ?? []).map((t) => ({
    id: t.id, amount: Math.abs(t.amount), direction: t.direction, status: t.status, date: t.date,
  }));
  const analyticsTxs: AnalyticsTx[] = (txRows ?? []).map((t) => ({
    id: t.id, date: t.date, payee: t.payee, amount: Math.abs(t.amount),
    direction: t.direction, status: t.status, category_id: t.category_id,
  }));

  const summary = bs(ledgerAccount, ledgerTxs);
  const today = new Date().toISOString().slice(0, 10);
  const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString().slice(0, 10);

  const batchId = await submitWeeklyReviewBatch([{
    userId: user.id,
    periodStart: weekAgo,
    periodEnd: today,
    txs: analyticsTxs,
    clearedBalance: summary.cleared,
    safeToSpend: summary.safeToSpend,
  }]);

  return NextResponse.json({ batchId });
}
