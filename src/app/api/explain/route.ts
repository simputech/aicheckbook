import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@/lib/supabase/server";
import { SONNET } from "@/lib/ai/models";
import { formatCurrency } from "@/lib/ledger";

function getAnthropic() {
  return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
}

/**
 * "Explain this number" — given a balance type or a specific transaction ID,
 * returns a short narrated explanation backed by real data from the ledger.
 */
export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { accountId, subject, transactionId } = await req.json();
  if (!accountId) return NextResponse.json({ error: "accountId required" }, { status: 400 });

  let context = "";

  if (transactionId) {
    const { data: tx } = await supabase
      .from("transactions")
      .select("date, payee, amount, direction, status, memo, receipt_url")
      .eq("id", transactionId)
      .eq("user_id", user.id)
      .single();

    if (!tx) return NextResponse.json({ error: "Transaction not found" }, { status: 404 });

    context = `Transaction: ${tx.payee} on ${tx.date}
Amount: ${formatCurrency(tx.amount)} (${tx.direction === "out" ? "expense" : "income"})
Status: ${tx.status}
${tx.memo ? `Memo: ${tx.memo}` : ""}`;

  } else if (subject) {
    // Balance type explanation — pull recent transactions to explain the number
    const { data: txRows } = await supabase
      .from("transactions")
      .select("date, payee, amount, direction, status")
      .eq("account_id", accountId)
      .order("date", { ascending: false })
      .limit(20);

    const lines = (txRows ?? []).map(
      (t) =>
        `${t.date} | ${t.payee} | ${t.direction === "out" ? "-" : "+"}${formatCurrency(t.amount)} | ${t.status}`
    );
    context = `Subject: ${subject}\nRecent transactions:\n${lines.join("\n")}`;
  } else {
    return NextResponse.json({ error: "subject or transactionId required" }, { status: 400 });
  }

  const client = getAnthropic();
  const res = await client.messages.create({
    model: SONNET,
    max_tokens: 200,
    system: [
      {
        type: "text",
        text: "You explain financial figures clearly in 1-2 sentences. Calm, specific, no jargon. Reference the actual data. Sentence case.",
        cache_control: { type: "ephemeral" },
      },
    ],
    messages: [
      {
        role: "user",
        content: `Explain this to the user in 1-2 sentences:\n\n${context}`,
      },
    ],
  });

  const text = res.content.find((c) => c.type === "text");
  return NextResponse.json({
    explanation: text?.type === "text" ? text.text : "No explanation available.",
  });
}
