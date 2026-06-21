import type Anthropic from "@anthropic-ai/sdk";

// Tool definitions — kept here so they can be passed with cache_control in one place.

export const transactionTools: Anthropic.Tool[] = [
  {
    name: "capture_transaction",
    description:
      "Extract a transaction from the user's message and return it for confirmation. " +
      "Use this when the user describes spending, paying, receiving money, or any financial event.",
    input_schema: {
      type: "object" as const,
      properties: {
        payee: { type: "string", description: "Who the money went to or came from" },
        amount: { type: "number", description: "Positive dollar amount, no sign" },
        direction: { type: "string", enum: ["in", "out"], description: "in = income/deposit, out = expense/payment" },
        date: { type: "string", description: "ISO date YYYY-MM-DD, default to today if not mentioned" },
        category: { type: "string", description: "Best-guess category: Housing, Food, Transport, Utilities, Healthcare, Entertainment, Income, Transfer, Other" },
        memo: { type: "string", description: "Any extra detail mentioned by the user" },
      },
      required: ["payee", "amount", "direction", "date"],
    },
  },
  {
    name: "query_balance",
    description: "Answer a question about the user's current balance. Call this when the user asks 'what's my balance', 'how much do I have', etc.",
    input_schema: {
      type: "object" as const,
      properties: {
        balance_type: {
          type: "string",
          enum: ["cleared", "pending", "ledger", "projected", "safe_to_spend"],
          description: "Which balance figure the user is asking about",
        },
      },
      required: ["balance_type"],
    },
  },
  {
    name: "query_transactions",
    description: "Search the user's transaction history. Call this for questions like 'how much did I spend on food', 'show recent transactions', 'what did I pay greenline'.",
    input_schema: {
      type: "object" as const,
      properties: {
        payee: { type: "string", description: "Filter by payee name (partial match ok)" },
        category: { type: "string", description: "Filter by category" },
        direction: { type: "string", enum: ["in", "out"] },
        date_from: { type: "string", description: "ISO date YYYY-MM-DD" },
        date_to: { type: "string", description: "ISO date YYYY-MM-DD" },
        limit: { type: "number", description: "Max rows to return, default 10" },
      },
      required: [],
    },
  },
];
