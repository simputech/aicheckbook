import { describe, expect, it } from "vitest";
import {
  spendingByMonth, incomeByMonth, detectRecurring,
  detectAnomalies, forecastMonths, auditSubscriptions, upcomingBills,
  type AnalyticsTx,
} from "@/lib/analytics";

function tx(overrides: Partial<AnalyticsTx> & { id: string }): AnalyticsTx {
  return {
    date: "2026-01-15",
    payee: "Target",
    amount: 50,
    direction: "out",
    status: "cleared",
    ...overrides,
  };
}

// Helper: build monthly transactions for a payee
function monthlyTxs(payee: string, amount: number, months: string[]): AnalyticsTx[] {
  return months.map((m, i) => tx({ id: `r${i}`, payee, amount, date: `${m}-15` }));
}

describe("spendingByMonth", () => {
  it("sums outflows by month", () => {
    const txs = [
      tx({ id: "1", date: "2026-01-10", amount: 100 }),
      tx({ id: "2", date: "2026-01-20", amount: 50 }),
      tx({ id: "3", date: "2026-02-05", amount: 200 }),
    ];
    const result = spendingByMonth(txs);
    expect(result["2026-01"]).toBe(150);
    expect(result["2026-02"]).toBe(200);
  });

  it("ignores income transactions", () => {
    const txs = [tx({ id: "1", direction: "in", amount: 1000 })];
    expect(Object.keys(spendingByMonth(txs))).toHaveLength(0);
  });
});

describe("incomeByMonth", () => {
  it("sums inflows by month", () => {
    const txs = [
      tx({ id: "1", direction: "in", amount: 2000, date: "2026-01-01" }),
      tx({ id: "2", direction: "in", amount: 500, date: "2026-01-15" }),
    ];
    expect(incomeByMonth(txs)["2026-01"]).toBe(2500);
  });
});

describe("detectRecurring", () => {
  it("detects monthly recurring payments", () => {
    const txs = monthlyTxs("Netflix", 15.99, ["2026-01", "2026-02", "2026-03"]);
    const result = detectRecurring(txs);
    expect(result.length).toBeGreaterThanOrEqual(1);
    expect(result[0].frequency).toBe("monthly");
    expect(result[0].payee).toBe("Netflix");
  });

  it("does not flag one-time transactions", () => {
    const txs = [tx({ id: "1", payee: "DentistOffice", amount: 250 })];
    expect(detectRecurring(txs)).toHaveLength(0);
  });

  it("detects weekly recurring", () => {
    const dates = ["2026-01-01", "2026-01-08", "2026-01-15", "2026-01-22"];
    const txs = dates.map((d, i) => tx({ id: `w${i}`, payee: "GroceryMart", amount: 80, date: d }));
    const result = detectRecurring(txs);
    expect(result.some((r) => r.frequency === "weekly")).toBe(true);
  });
});

describe("detectAnomalies", () => {
  it("flags an unusually large charge", () => {
    // Use dates within the last 90 days from 2026-06-21
    const base = Array.from({ length: 10 }, (_, i) =>
      tx({ id: `b${i}`, payee: "Starbucks", amount: 6, date: `2026-06-${String(i + 1).padStart(2, "0")}` })
    );
    const outlier = tx({ id: "big", payee: "Starbucks", amount: 200, date: "2026-06-11" });
    const result = detectAnomalies([...base, outlier]);
    expect(result.some((a) => a.tx.id === "big")).toBe(true);
  });

  it("returns empty for too few transactions", () => {
    const txs = [tx({ id: "1", amount: 9999 })];
    expect(detectAnomalies(txs)).toHaveLength(0);
  });
});

describe("auditSubscriptions", () => {
  it("marks recent subscription as active", () => {
    const today = "2026-06-21";
    const recentDate = "2026-05-28";  // 24 days ago — within monthly window (45d)
    const txs = monthlyTxs("Spotify", 9.99, ["2026-02", "2026-03", "2026-04", "2026-05"]);
    // Override last tx date
    txs[3] = { ...txs[3], date: recentDate };
    const result = auditSubscriptions(txs, today);
    const spotify = result.find((s) => s.payee === "Spotify");
    expect(spotify?.active).toBe(true);
    expect(spotify?.annualCost).toBeCloseTo(9.99 * 12, 1);
  });
});

describe("upcomingBills", () => {
  it("returns bill due within window", () => {
    const today = "2026-06-21";
    // Monthly bill on the 21st: Apr-21, May-21, Jun-21 → next due ~Jul-21 = 30 days away
    const txs = [
      tx({ id: "e1", payee: "Electricity", amount: 120, date: "2026-04-21" }),
      tx({ id: "e2", payee: "Electricity", amount: 120, date: "2026-05-21" }),
      tx({ id: "e3", payee: "Electricity", amount: 120, date: "2026-06-21" }),
    ];
    const bills = upcomingBills(txs, today, 32);
    expect(bills.some((b) => b.payee === "Electricity")).toBe(true);
  });

  it("excludes bills outside window", () => {
    const today = "2026-06-21";
    // Annual bill last charged Jan 1 — next due Jan 1 next year → way outside 30d
    const txs = [
      tx({ id: "1", payee: "AnnualFee", amount: 99, date: "2025-01-01" }),
      tx({ id: "2", payee: "AnnualFee", amount: 99, date: "2026-01-01" }),
    ];
    const bills = upcomingBills(txs, today, 30);
    expect(bills.find((b) => b.payee === "AnnualFee")).toBeUndefined();
  });
});

describe("forecastMonths", () => {
  it("produces N months of forecast", () => {
    const txs = [
      tx({ id: "1", date: "2026-04-01", amount: 1000 }),
      tx({ id: "2", date: "2026-05-01", amount: 1200 }),
      tx({ id: "3", date: "2026-06-01", amount: 800 }),
    ];
    const result = forecastMonths(txs, [], 3);
    expect(result).toHaveLength(3);
    result.forEach((f) => {
      expect(f.projectedExpense).toBeGreaterThanOrEqual(0);
      expect(f.month).toMatch(/^\d{4}-\d{2}$/);
    });
  });
});
