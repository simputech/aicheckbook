import Anthropic from "@anthropic-ai/sdk";
import { HAIKU } from "@/lib/ai/models";
import type { CsvColumnMap } from "./csv";

/**
 * Ask Haiku to map CSV headers to our expected columns.
 * Returns a best-guess CsvColumnMap.
 */
export async function aiMapColumns(headers: string[], sampleRows: string[][]): Promise<CsvColumnMap> {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

  const sampleText = sampleRows
    .slice(0, 3)
    .map((r) => r.join(", "))
    .join("\n");

  const prompt = `You are mapping CSV columns for a bank statement import.

Headers: ${headers.join(", ")}
Sample rows:
${sampleText}

Return a JSON object mapping our fields to the exact header names from the list above.
Fields to map:
- date (required): the transaction date column
- payee (required): merchant/payee/description column
- amount (optional): single signed amount column (positive = credit, negative = debit)
- debit (optional): debit/withdrawal amount column (use instead of amount if separate columns)
- credit (optional): credit/deposit amount column (use instead of amount if separate columns)
- memo (optional): notes/memo column
- fitid (optional): unique transaction ID column

If a field has no matching column, omit it. Return only valid JSON, no explanation.`;

  const response = await client.messages.create({
    model: HAIKU,
    max_tokens: 256,
    system: [
      {
        type: "text",
        text: "You map CSV headers to transaction fields. Return only valid JSON.",
        cache_control: { type: "ephemeral" },
      },
    ],
    messages: [{ role: "user", content: prompt }],
  });

  const text = response.content.find((c) => c.type === "text");
  if (!text || text.type !== "text") throw new Error("No response from AI column mapper");

  try {
    const raw = text.text.match(/\{[\s\S]*\}/)?.[0];
    if (!raw) throw new Error("No JSON found");
    const parsed = JSON.parse(raw) as CsvColumnMap;

    // Validate required fields exist in headers
    if (!headers.includes(parsed.date) || !headers.includes(parsed.payee)) {
      return fallbackMap(headers);
    }

    return parsed;
  } catch {
    return fallbackMap(headers);
  }
}

/** Heuristic fallback if AI mapping fails. */
function fallbackMap(headers: string[]): CsvColumnMap {
  const find = (...candidates: string[]) =>
    candidates.find((c) => headers.some((h) => h.toLowerCase().includes(c.toLowerCase())));

  const date = find("date", "posted", "transaction date") ?? headers[0];
  const payee = find("payee", "description", "name", "merchant", "memo") ?? headers[1];
  const amount = find("amount", "trnamt");
  const debit = amount ? undefined : find("debit", "withdrawal", "charge");
  const credit = amount ? undefined : find("credit", "deposit", "payment");

  return { date, payee, amount, debit, credit };
}
