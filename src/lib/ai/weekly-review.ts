import Anthropic from "@anthropic-ai/sdk";
import { SONNET } from "./models";
import type { AnalyticsTx } from "@/lib/analytics";
import {
  spendingByMonth,
  incomeByMonth,
  detectRecurring,
  detectAnomalies,
} from "@/lib/analytics";
import { formatCurrency } from "@/lib/ledger";

export interface WeeklyReviewInput {
  userId: string;
  periodStart: string;  // YYYY-MM-DD
  periodEnd: string;
  txs: AnalyticsTx[];
  clearedBalance: number;
  safeToSpend: number;
}

export interface WeeklyReviewResult {
  userId: string;
  content: string;
  periodStart: string;
  periodEnd: string;
}

/**
 * Build a Batch API request for a single user's weekly review.
 * Call createBatch() with an array of these to process many users at once.
 */
export function buildBatchRequest(input: WeeklyReviewInput): Anthropic.Messages.BatchCreateParams["requests"][number] {
  const spending = spendingByMonth(input.txs);
  const income = incomeByMonth(input.txs);
  const thisMonth = input.periodEnd.slice(0, 7);
  const monthSpend = spending[thisMonth] ?? 0;
  const monthIncome = income[thisMonth] ?? 0;

  const recurring = detectRecurring(input.txs);
  const anomalies = detectAnomalies(input.txs);

  const weekTxs = input.txs.filter(
    (t) => t.date >= input.periodStart && t.date <= input.periodEnd && t.direction === "out"
  );
  const weekSpend = weekTxs.reduce((s, t) => s + t.amount, 0);

  const prompt = `Write a brief, calm weekly financial review for this user. 2-3 sentences maximum. Plain prose, no bullet points, no headers. Be specific about their numbers. One gentle observation if anything stands out.

Data:
- Week: ${input.periodStart} to ${input.periodEnd}
- Spent this week: ${formatCurrency(weekSpend)} across ${weekTxs.length} transactions
- Spent this month so far: ${formatCurrency(monthSpend)}
- Income this month: ${formatCurrency(monthIncome)}
- Cleared balance: ${formatCurrency(input.clearedBalance)}
- Safe to spend: ${formatCurrency(input.safeToSpend)}
${recurring.length > 0 ? `- Recurring detected: ${recurring.slice(0, 3).map((r) => `${r.payee} $${r.amount}/${r.frequency}`).join(", ")}` : ""}
${anomalies.length > 0 ? `- Unusual charge: ${anomalies[0].reason}` : ""}`;

  return {
    custom_id: input.userId,
    params: {
      model: SONNET,
      max_tokens: 256,
      system: "You write calm, specific, one-nudge-at-a-time financial summaries. Sentence case. No exclamation marks.",
      messages: [{ role: "user", content: prompt }],
    },
  };
}

/**
 * Submit a batch of weekly reviews and return the Batch object.
 * Call this from a cron job / scheduled function.
 */
export async function submitWeeklyReviewBatch(
  inputs: WeeklyReviewInput[]
): Promise<string> {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const requests = inputs.map(buildBatchRequest);

  const batch = await client.messages.batches.create({ requests });
  return batch.id;
}

/**
 * Poll a batch and return completed results.
 * Returns null if still processing.
 */
export async function pollWeeklyReviewBatch(
  batchId: string
): Promise<WeeklyReviewResult[] | null> {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const batch = await client.messages.batches.retrieve(batchId);

  if (batch.processing_status !== "ended") return null;

  const results: WeeklyReviewResult[] = [];
  for await (const result of await client.messages.batches.results(batchId)) {
    if (result.result.type !== "succeeded") continue;
    const msg = result.result.message;
    const text = msg.content.find((c) => c.type === "text");
    if (text && text.type === "text") {
      results.push({
        userId: result.custom_id,
        content: text.text,
        periodStart: "",  // caller fills from their inputs map
        periodEnd: "",
      });
    }
  }

  return results;
}
