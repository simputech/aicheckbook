import type { RawTransaction } from "./ofx";

export interface ExistingTransaction {
  fitid?: string | null;
  date: string;
  amount: number;
  payee: string;
}

export interface DedupeResult {
  fresh: RawTransaction[];
  duplicates: RawTransaction[];
}

/**
 * Separate incoming transactions into fresh and duplicates.
 *
 * Dedup strategy (in priority order):
 * 1. FITID match — exact duplicate if same FITID exists.
 * 2. Fuzzy match — same amount ± $0.01, within 3 days, same payee prefix (first 6 chars).
 */
export function deduplicate(
  incoming: RawTransaction[],
  existing: ExistingTransaction[]
): DedupeResult {
  const fresh: RawTransaction[] = [];
  const duplicates: RawTransaction[] = [];

  const fitidSet = new Set(
    existing.map((e) => e.fitid).filter((f): f is string => !!f)
  );

  for (const tx of incoming) {
    if (tx.fitid && fitidSet.has(tx.fitid)) {
      duplicates.push(tx);
      continue;
    }

    if (fuzzyMatchExists(tx, existing)) {
      duplicates.push(tx);
    } else {
      fresh.push(tx);
    }
  }

  return { fresh, duplicates };
}

function fuzzyMatchExists(tx: RawTransaction, existing: ExistingTransaction[]): boolean {
  const txDate = new Date(tx.date).getTime();
  const txPayeePrefix = tx.payee.slice(0, 6).toLowerCase();

  for (const e of existing) {
    const amountMatch = Math.abs(Math.abs(tx.amount) - Math.abs(e.amount)) < 0.02;
    if (!amountMatch) continue;

    const eDate = new Date(e.date).getTime();
    const dayDiff = Math.abs((txDate - eDate) / 86_400_000);
    if (dayDiff > 3) continue;

    const ePayeePrefix = e.payee.slice(0, 6).toLowerCase();
    if (txPayeePrefix === ePayeePrefix) return true;
  }

  return false;
}
