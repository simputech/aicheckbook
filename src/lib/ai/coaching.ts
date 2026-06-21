import Anthropic from "@anthropic-ai/sdk";
import { SONNET, HAIKU } from "./models";
import { formatCurrency } from "@/lib/ledger";
import { detectRecurring, auditSubscriptions } from "@/lib/analytics";
import type { AnalyticsTx } from "@/lib/analytics";
import type { BalanceSummary } from "@/lib/ledger";

function getAnthropic() {
  return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
}

// ─── Post-commit proactive moment ─────────────────────────────────────────────

export interface CommitContext {
  tx: {
    payee: string;
    amount: number;
    direction: "in" | "out";
    date: string;
    category?: string;
  };
  summary: BalanceSummary;
  recentTxs: AnalyticsTx[];
  useHaiku?: boolean; // true when usage tier is haiku_only
}

export interface ProactiveMoment {
  message: string;
  type: "nudge" | "alert" | "encouragement" | "tip";
}

/**
 * After a transaction commits, optionally return a one-sentence proactive moment.
 * Returns null if there's nothing interesting to say (most of the time).
 */
export async function getProactiveMoment(ctx: CommitContext): Promise<ProactiveMoment | null> {
  const { tx, summary, recentTxs } = ctx;

  // Decide if this commit warrants a moment — quick heuristic checks first (no AI cost)
  const shouldComment = shouldTriggerMoment(tx, summary, recentTxs);
  if (!shouldComment.trigger) return null;

  const client = getAnthropic();
  const model = ctx.useHaiku ? HAIKU : SONNET;

  const prompt = buildMomentPrompt(tx, summary, recentTxs, shouldComment.reason);

  const res = await client.messages.create({
    model,
    max_tokens: 100,
    system: [
      {
        type: "text",
        text: `You are a calm financial assistant. After a user logs a transaction, you may offer one brief, specific observation — one sentence, sentence case, no exclamation marks. Only comment if there is something genuinely useful to say. If nothing stands out, reply with exactly: null`,
        cache_control: { type: "ephemeral" },
      },
    ],
    messages: [{ role: "user", content: prompt }],
  });

  const text = res.content.find((c) => c.type === "text");
  if (!text || text.type !== "text") return null;
  const raw = text.text.trim();
  if (raw === "null" || raw.length < 5) return null;

  return {
    message: raw,
    type: shouldComment.momentType,
  };
}

interface TriggerDecision {
  trigger: boolean;
  reason: string;
  momentType: ProactiveMoment["type"];
}

function shouldTriggerMoment(
  tx: CommitContext["tx"],
  summary: BalanceSummary,
  recentTxs: AnalyticsTx[]
): TriggerDecision {
  const no = { trigger: false, reason: "", momentType: "nudge" as const };

  // Never comment on small routine transactions
  if (tx.direction === "out" && tx.amount < 10) return no;

  // Safe-to-spend dropped below $100 after an outflow
  if (tx.direction === "out" && summary.safeToSpend < 100 && summary.safeToSpend >= 0) {
    return { trigger: true, reason: "safe_to_spend_low", momentType: "alert" };
  }

  // Safe-to-spend went negative
  if (summary.safeToSpend < 0) {
    return { trigger: true, reason: "safe_to_spend_negative", momentType: "alert" };
  }

  // Large single expense (> $200)
  if (tx.direction === "out" && tx.amount > 200) {
    return { trigger: true, reason: "large_expense", momentType: "nudge" };
  }

  // Income logged — good time for encouragement
  if (tx.direction === "in" && tx.amount > 500) {
    return { trigger: true, reason: "income_received", momentType: "encouragement" };
  }

  // Same payee charged more than 3x this month — possible duplicate or price increase
  const thisMonth = tx.date.slice(0, 7);
  const samePayeeThisMonth = recentTxs.filter(
    (t) =>
      t.direction === "out" &&
      t.date.startsWith(thisMonth) &&
      t.payee.toLowerCase().startsWith(tx.payee.slice(0, 6).toLowerCase())
  );
  if (samePayeeThisMonth.length >= 3) {
    return { trigger: true, reason: "repeated_payee", momentType: "tip" };
  }

  // Only fire ~1 in 5 routine transactions to avoid being noisy
  return no;
}

function buildMomentPrompt(
  tx: CommitContext["tx"],
  summary: BalanceSummary,
  recentTxs: AnalyticsTx[],
  reason: string
): string {
  const thisMonth = tx.date.slice(0, 7);
  const monthSpend = recentTxs
    .filter((t) => t.direction === "out" && t.date.startsWith(thisMonth))
    .reduce((s, t) => s + t.amount, 0);

  return `Transaction just logged:
- Payee: ${tx.payee}
- Amount: ${formatCurrency(tx.amount)} (${tx.direction === "out" ? "expense" : "income"})
- Date: ${tx.date}

Current state:
- Safe to spend: ${formatCurrency(summary.safeToSpend)}
- Cleared balance: ${formatCurrency(summary.cleared)}
- Spent this month so far: ${formatCurrency(monthSpend)}

Trigger reason: ${reason}

Write one calm, specific sentence of financial context or encouragement. Reply "null" if nothing useful to say.`;
}

// ─── "Find cheaper" web search ────────────────────────────────────────────────

export interface FindCheaperResult {
  payee: string;
  currentAmount: number;
  frequency: string;
  suggestion: string;
  potentialSaving: number | null;
  partnerRef: string | null;
}

// Web search tool definition for Anthropic tool use
const webSearchTool: Anthropic.Tool = {
  name: "web_search",
  description:
    "Search the web for current pricing on a subscription or service to find cheaper alternatives.",
  input_schema: {
    type: "object" as const,
    properties: {
      query: {
        type: "string",
        description: "Search query, e.g. 'cheaper alternative to Netflix streaming 2026'",
      },
    },
    required: ["query"],
  },
};

/**
 * Research cheaper alternatives for a subscription using Anthropic tool use + web search.
 * Falls back gracefully if tool use is unavailable.
 */
export async function findCheaperAlternative(
  payee: string,
  amount: number,
  frequency: string,
  useHaiku = false
): Promise<FindCheaperResult> {
  const client = getAnthropic();
  const model = useHaiku ? HAIKU : SONNET;

  const annualCost =
    frequency === "monthly" ? amount * 12
    : frequency === "weekly" ? amount * 52
    : frequency === "biweekly" ? amount * 26
    : amount;

  const prompt = `The user pays ${formatCurrency(amount)}/${frequency} for "${payee}" (${formatCurrency(annualCost)}/year).

Search for cheaper alternatives or current promotional pricing. Then write:
1. One concrete suggestion (name a specific cheaper plan or alternative)
2. Estimated annual saving if they switch (number only, or null if unknown)
3. A partner referral slug if applicable (e.g. "netflix-basic", "spotify-student") or null

Return as JSON: {"suggestion": string, "potentialSavingAnnual": number|null, "partnerRef": string|null}`;

  try {
    const res = await client.messages.create({
      model,
      max_tokens: 512,
      tools: [webSearchTool],
      system: [
        {
          type: "text",
          text: "You research subscription costs and suggest specific, concrete cheaper alternatives. Return valid JSON only after searching.",
          cache_control: { type: "ephemeral" },
        },
      ],
      messages: [{ role: "user", content: prompt }],
    });

    // Extract JSON from final text response (after any tool use)
    const finalText = res.content.filter((c) => c.type === "text").pop();
    if (!finalText || finalText.type !== "text") throw new Error("no text");

    const match = finalText.text.match(/\{[\s\S]*\}/);
    if (!match) throw new Error("no json");

    const parsed = JSON.parse(match[0]) as {
      suggestion: string;
      potentialSavingAnnual: number | null;
      partnerRef: string | null;
    };

    return {
      payee,
      currentAmount: amount,
      frequency,
      suggestion: parsed.suggestion,
      potentialSaving: parsed.potentialSavingAnnual,
      partnerRef: parsed.partnerRef,
    };
  } catch {
    return {
      payee,
      currentAmount: amount,
      frequency,
      suggestion: `Review your ${payee} subscription — consider whether the ${frequency} charge of ${formatCurrency(amount)} still fits your needs.`,
      potentialSaving: null,
      partnerRef: null,
    };
  }
}

// ─── Partner ref plumbing ─────────────────────────────────────────────────────

export interface PartnerOffer {
  slug: string;
  displayName: string;
  description: string;
  url: string; // affiliate / referral URL template
  savingDescription: string;
}

// Static partner table — extend as partners are onboarded
export const PARTNER_OFFERS: Record<string, PartnerOffer> = {
  "mint-mobile": {
    slug: "mint-mobile",
    displayName: "Mint Mobile",
    description: "Wireless starting at $15/mo",
    url: "https://www.mintmobile.com/?ref=aicheckbook",
    savingDescription: "Save up to $600/year vs major carriers",
  },
  "ting-mobile": {
    slug: "ting-mobile",
    displayName: "Ting Mobile",
    description: "Pay only for what you use",
    url: "https://ting.com/?ref=aicheckbook",
    savingDescription: "Average customer saves $240/year",
  },
  "spotify-student": {
    slug: "spotify-student",
    displayName: "Spotify Student",
    description: "50% off with valid student email",
    url: "https://www.spotify.com/student/",
    savingDescription: "Save $60/year",
  },
  "netflix-basic": {
    slug: "netflix-basic",
    displayName: "Netflix Standard with Ads",
    description: "Lower-cost Netflix plan",
    url: "https://www.netflix.com/signup/planform",
    savingDescription: "Save up to $96/year",
  },
};

export function resolvePartnerOffer(slug: string | null): PartnerOffer | null {
  if (!slug) return null;
  return PARTNER_OFFERS[slug] ?? null;
}
