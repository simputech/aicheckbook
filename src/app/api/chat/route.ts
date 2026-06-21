import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@/lib/supabase/server";
import { balanceSummary } from "@/lib/ledger";
import { buildSystemPrompt } from "@/lib/ai/system-prompt";
import { transactionTools } from "@/lib/ai/tools";
import { HAIKU, SONNET } from "@/lib/ai/models";
import { currentMonth, estimateCost, getUsageTier } from "@/lib/ai/usage";
import type { LedgerAccount, LedgerTx } from "@/lib/ledger";

function getAnthropic() {
  return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
}

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { message, accountId, history = [] } = await req.json();
  if (!message || !accountId) {
    return NextResponse.json({ error: "message and accountId required" }, { status: 400 });
  }

  // Check usage cap
  const month = currentMonth();
  const { data: usageRow } = await supabase
    .from("usage")
    .select("estimated_cost_usd, coaching_paused")
    .eq("user_id", user.id)
    .eq("month", month)
    .single();

  const spentThisMonth = usageRow?.estimated_cost_usd ?? 0;
  const tier = getUsageTier(spentThisMonth);

  if (tier === "paused") {
    return NextResponse.json({
      role: "assistant",
      content: `Your checkbook works normally — AI coaching is paused for this month. It resets ${getResetDate()}.`,
      type: "text",
    });
  }

  // Load account + transactions for balance context
  const { data: account } = await supabase
    .from("accounts")
    .select("id, opening_balance")
    .eq("id", accountId)
    .single();

  const { data: txRows } = await supabase
    .from("transactions")
    .select("id, amount, direction, status, date")
    .eq("account_id", accountId)
    .order("date", { ascending: false })
    .limit(500);

  const ledgerAccount: LedgerAccount = { opening_balance: account?.opening_balance ?? 0 };
  const ledgerTxs: LedgerTx[] = (txRows ?? []).map((t) => ({
    id: t.id,
    amount: Math.abs(t.amount),
    direction: t.direction,
    status: t.status,
    date: t.date,
  }));

  const summary = balanceSummary(ledgerAccount, ledgerTxs);
  const today = new Date().toISOString().slice(0, 10);
  const systemPrompt = buildSystemPrompt(summary, today);

  const anthropic = getAnthropic();

  // Pick model based on tier
  const model = tier === "haiku_only" ? HAIKU : HAIKU; // extraction always Haiku

  const toolsWithCache = transactionTools.map((tool, i) =>
    i === transactionTools.length - 1
      ? { ...tool, cache_control: { type: "ephemeral" as const } }
      : tool
  );

  const messages: Anthropic.MessageParam[] = [
    ...history,
    { role: "user", content: message },
  ];

  const response = await anthropic.messages.create({
    model,
    max_tokens: 1024,
    system: [
      {
        type: "text",
        text: systemPrompt,
        cache_control: { type: "ephemeral" },
      },
    ],
    tools: toolsWithCache,
    messages,
  });

  // Track usage
  const cost = estimateCost(model, response.usage.input_tokens, response.usage.output_tokens);
  await supabase.from("usage").upsert(
    {
      user_id: user.id,
      month,
      input_tokens: response.usage.input_tokens,
      output_tokens: response.usage.output_tokens,
      estimated_cost_usd: cost,
    },
    {
      onConflict: "user_id,month",
      ignoreDuplicates: false,
    }
  );

  // Parse response
  const toolUse = response.content.find((c) => c.type === "tool_use");

  if (toolUse && toolUse.type === "tool_use") {
    if (toolUse.name === "capture_transaction") {
      // Return the pending transaction for confirmation — do NOT save yet
      return NextResponse.json({
        type: "confirm",
        tool: "capture_transaction",
        transaction: toolUse.input,
      });
    }

    if (toolUse.name === "query_balance") {
      const input = toolUse.input as { balance_type: string };
      const balanceMap: Record<string, number> = {
        cleared: summary.cleared,
        pending: summary.pending,
        ledger: summary.ledger,
        projected: summary.projected,
        safe_to_spend: summary.safeToSpend,
      };
      const value = balanceMap[input.balance_type] ?? summary.ledger;

      // Get narration from the model (Sonnet for coaching if tier allows)
      const narrateModel = tier === "full" ? SONNET : HAIKU;
      const narration = await anthropic.messages.create({
        model: narrateModel,
        max_tokens: 256,
        system: systemPrompt,
        messages: [
          ...messages,
          {
            role: "assistant",
            content: response.content,
          },
          {
            role: "user",
            content: [
              {
                type: "tool_result",
                tool_use_id: toolUse.id,
                content: JSON.stringify({ value, balance_type: input.balance_type }),
              },
            ],
          },
        ],
      });

      const text = narration.content.find((c) => c.type === "text");
      return NextResponse.json({
        type: "text",
        role: "assistant",
        content: text?.type === "text" ? text.text : `Your ${input.balance_type.replace("_", " ")} balance is ${value}.`,
      });
    }

    if (toolUse.name === "query_transactions") {
      const input = toolUse.input as {
        payee?: string;
        category?: string;
        direction?: string;
        date_from?: string;
        date_to?: string;
        limit?: number;
      };

      let query = supabase
        .from("transactions")
        .select("id, date, payee, amount, direction, status, category_id")
        .eq("account_id", accountId)
        .order("date", { ascending: false })
        .limit(input.limit ?? 10);

      if (input.payee) query = query.ilike("payee", `%${input.payee}%`);
      if (input.direction) query = query.eq("direction", input.direction);
      if (input.date_from) query = query.gte("date", input.date_from);
      if (input.date_to) query = query.lte("date", input.date_to);

      const { data: rows } = await query;
      return NextResponse.json({
        type: "transactions",
        transactions: rows ?? [],
      });
    }
  }

  // Plain text response
  const text = response.content.find((c) => c.type === "text");
  return NextResponse.json({
    type: "text",
    role: "assistant",
    content: text?.type === "text" ? text.text : "I didn't catch that — could you rephrase?",
  });
}

function getResetDate(): string {
  const d = new Date();
  d.setMonth(d.getMonth() + 1, 1);
  return d.toLocaleDateString("en-US", { month: "long", day: "numeric" });
}
