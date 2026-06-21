// Pure ledger math — no I/O, no AI, fully unit-tested.
// The LLM NEVER calls these; it passes raw data to them and receives back numbers.

export type TxStatus = "cleared" | "pending";
export type TxDirection = "in" | "out";

export interface LedgerTx {
  id: string;
  amount: number;       // always positive; direction determines sign
  direction: TxDirection;
  status: TxStatus;
  date: string;         // ISO date YYYY-MM-DD
}

export interface LedgerAccount {
  opening_balance: number;
}

/** Amount as signed number: positive for income, negative for expense. */
export function signedAmount(tx: LedgerTx): number {
  return tx.direction === "in" ? Math.abs(tx.amount) : -Math.abs(tx.amount);
}

/** Sum of all cleared transactions + opening balance. */
export function clearedBalance(account: LedgerAccount, txs: LedgerTx[]): number {
  const sum = txs
    .filter((t) => t.status === "cleared")
    .reduce((acc, t) => acc + signedAmount(t), 0);
  return round(account.opening_balance + sum);
}

/** Sum of all transactions (cleared + pending) + opening balance. */
export function ledgerBalance(account: LedgerAccount, txs: LedgerTx[]): number {
  const sum = txs.reduce((acc, t) => acc + signedAmount(t), 0);
  return round(account.opening_balance + sum);
}

/** Pending transactions only (not yet cleared). */
export function pendingTotal(txs: LedgerTx[]): number {
  return round(
    txs.filter((t) => t.status === "pending").reduce((acc, t) => acc + signedAmount(t), 0)
  );
}

/**
 * Projected balance: ledger balance plus/minus upcoming recurring transactions
 * within the next N days (passed in as projectedTxs — caller builds that list).
 */
export function projectedBalance(
  account: LedgerAccount,
  txs: LedgerTx[],
  projectedTxs: LedgerTx[]
): number {
  const base = ledgerBalance(account, txs);
  const future = projectedTxs.reduce((acc, t) => acc + signedAmount(t), 0);
  return round(base + future);
}

/**
 * Safe-to-spend: cleared balance minus pending outflows minus projected outflows.
 * This is the number the user can act on with high confidence.
 */
export function safeToSpend(
  account: LedgerAccount,
  txs: LedgerTx[],
  projectedTxs: LedgerTx[]
): number {
  const cleared = clearedBalance(account, txs);
  const pendingOut = txs
    .filter((t) => t.status === "pending" && t.direction === "out")
    .reduce((acc, t) => acc + Math.abs(t.amount), 0);
  const projectedOut = projectedTxs
    .filter((t) => t.direction === "out")
    .reduce((acc, t) => acc + Math.abs(t.amount), 0);
  return round(cleared - pendingOut - projectedOut);
}

/** All balance figures in one call — use this for the ledger rail. */
export interface BalanceSummary {
  cleared: number;
  pending: number;       // net pending (can be negative)
  ledger: number;
  projected: number;
  safeToSpend: number;
}

export function balanceSummary(
  account: LedgerAccount,
  txs: LedgerTx[],
  projectedTxs: LedgerTx[] = []
): BalanceSummary {
  return {
    cleared: clearedBalance(account, txs),
    pending: pendingTotal(txs),
    ledger: ledgerBalance(account, txs),
    projected: projectedBalance(account, txs, projectedTxs),
    safeToSpend: safeToSpend(account, txs, projectedTxs),
  };
}

/** Format a number as USD currency string. */
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  }).format(amount);
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}
