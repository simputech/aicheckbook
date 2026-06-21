// AI cost tracking and cap enforcement
// Haiku input: ~$0.80/M tokens, output: ~$4/M
// Sonnet input: ~$3/M, output: ~$15/M

const HAIKU_INPUT_COST = 0.80 / 1_000_000;
const HAIKU_OUTPUT_COST = 4.00 / 1_000_000;
const SONNET_INPUT_COST = 3.00 / 1_000_000;
const SONNET_OUTPUT_COST = 15.00 / 1_000_000;

export function estimateCost(model: string, inputTokens: number, outputTokens: number): number {
  if (model.includes("haiku")) {
    return inputTokens * HAIKU_INPUT_COST + outputTokens * HAIKU_OUTPUT_COST;
  }
  return inputTokens * SONNET_INPUT_COST + outputTokens * SONNET_OUTPUT_COST;
}

export type UsageTier = "full" | "haiku_only" | "paused";

export function getUsageTier(estimatedCostUsd: number): UsageTier {
  if (estimatedCostUsd >= 3.00) return "paused";
  if (estimatedCostUsd >= 2.00) return "haiku_only";
  return "full";
}

export function currentMonth(): string {
  return new Date().toISOString().slice(0, 7); // YYYY-MM
}
