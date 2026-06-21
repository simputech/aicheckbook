import { describe, expect, it } from "vitest";
import {
  balanceSummary,
  clearedBalance,
  ledgerBalance,
  pendingTotal,
  projectedBalance,
  safeToSpend,
  signedAmount,
  type LedgerAccount,
  type LedgerTx,
} from "@/lib/ledger";

const account: LedgerAccount = { opening_balance: 1000 };

function tx(overrides: Partial<LedgerTx> & { id: string }): LedgerTx {
  return {
    amount: 100,
    direction: "out",
    status: "cleared",
    date: "2026-06-01",
    ...overrides,
  };
}

describe("signedAmount", () => {
  it("returns positive for income", () => {
    expect(signedAmount(tx({ id: "1", direction: "in", amount: 200 }))).toBe(200);
  });
  it("returns negative for expense", () => {
    expect(signedAmount(tx({ id: "1", direction: "out", amount: 50 }))).toBe(-50);
  });
});

describe("clearedBalance", () => {
  it("equals opening balance with no transactions", () => {
    expect(clearedBalance(account, [])).toBe(1000);
  });
  it("adds cleared income", () => {
    const txs = [tx({ id: "1", direction: "in", amount: 500, status: "cleared" })];
    expect(clearedBalance(account, txs)).toBe(1500);
  });
  it("subtracts cleared expenses", () => {
    const txs = [tx({ id: "1", direction: "out", amount: 200, status: "cleared" })];
    expect(clearedBalance(account, txs)).toBe(800);
  });
  it("ignores pending transactions", () => {
    const txs = [tx({ id: "1", direction: "out", amount: 999, status: "pending" })];
    expect(clearedBalance(account, txs)).toBe(1000);
  });
});

describe("ledgerBalance", () => {
  it("includes both cleared and pending", () => {
    const txs = [
      tx({ id: "1", direction: "in", amount: 500, status: "cleared" }),
      tx({ id: "2", direction: "out", amount: 100, status: "pending" }),
    ];
    expect(ledgerBalance(account, txs)).toBe(1400);
  });
});

describe("pendingTotal", () => {
  it("sums only pending, positive means net incoming", () => {
    const txs = [
      tx({ id: "1", direction: "in", amount: 300, status: "pending" }),
      tx({ id: "2", direction: "out", amount: 100, status: "pending" }),
      tx({ id: "3", direction: "out", amount: 50, status: "cleared" }), // ignored
    ];
    expect(pendingTotal(txs)).toBe(200);
  });
});

describe("projectedBalance", () => {
  it("adds upcoming recurring transactions to ledger balance", () => {
    const txs = [tx({ id: "1", direction: "out", amount: 100, status: "cleared" })];
    const upcoming = [tx({ id: "u1", direction: "out", amount: 200, status: "pending" })];
    expect(projectedBalance(account, txs, upcoming)).toBe(700);
  });
});

describe("safeToSpend", () => {
  it("cleared minus pending outflows minus projected outflows", () => {
    const txs = [
      tx({ id: "1", direction: "in", amount: 500, status: "cleared" }),
      tx({ id: "2", direction: "out", amount: 100, status: "pending" }),
    ];
    const projected = [tx({ id: "p1", direction: "out", amount: 200, status: "pending" })];
    // cleared = 1500, pendingOut = 100, projectedOut = 200 → 1200
    expect(safeToSpend(account, txs, projected)).toBe(1200);
  });
  it("pending income does not increase safe-to-spend", () => {
    const txs = [tx({ id: "1", direction: "in", amount: 500, status: "pending" })];
    expect(safeToSpend(account, txs, [])).toBe(1000);
  });
});

describe("balanceSummary", () => {
  it("returns all five figures consistently", () => {
    const txs = [
      tx({ id: "1", direction: "in", amount: 200, status: "cleared" }),
      tx({ id: "2", direction: "out", amount: 50, status: "pending" }),
    ];
    const summary = balanceSummary(account, txs);
    expect(summary.cleared).toBe(1200);
    expect(summary.pending).toBe(-50);
    expect(summary.ledger).toBe(1150);
    expect(summary.safeToSpend).toBe(1150); // cleared(1200) - pendingOut(50)
  });
});
