// Pure analytics — no I/O, no AI. All functions take typed data, return numbers/objects.

export interface AnalyticsTx {
  id: string;
  date: string;      // YYYY-MM-DD
  payee: string;
  amount: number;    // always positive
  direction: "in" | "out";
  status: "cleared" | "pending";
  category_id?: string | null;
}

// ─── Spending by period ───────────────────────────────────────────────────────

export function spendingByMonth(txs: AnalyticsTx[]): Record<string, number> {
  const result: Record<string, number> = {};
  for (const tx of txs) {
    if (tx.direction !== "out") continue;
    const month = tx.date.slice(0, 7);
    result[month] = round((result[month] ?? 0) + tx.amount);
  }
  return result;
}

export function incomeByMonth(txs: AnalyticsTx[]): Record<string, number> {
  const result: Record<string, number> = {};
  for (const tx of txs) {
    if (tx.direction !== "in") continue;
    const month = tx.date.slice(0, 7);
    result[month] = round((result[month] ?? 0) + tx.amount);
  }
  return result;
}

// ─── Recurring detection ──────────────────────────────────────────────────────

export interface DetectedRecurring {
  payee: string;
  amount: number;
  frequency: "weekly" | "biweekly" | "monthly" | "annual";
  lastDate: string;
  occurrences: number;
}

/**
 * Detect recurring transactions: same payee prefix (8 chars), same amount (±2%),
 * appearing at regular intervals across at least 2 months.
 */
export function detectRecurring(txs: AnalyticsTx[]): DetectedRecurring[] {
  const groups: Map<string, AnalyticsTx[]> = new Map();

  for (const tx of txs) {
    if (tx.direction !== "out") continue;
    const key = `${tx.payee.slice(0, 8).toLowerCase()}|${Math.round(tx.amount)}`;
    const group = groups.get(key) ?? [];
    group.push(tx);
    groups.set(key, group);
  }

  const results: DetectedRecurring[] = [];

  for (const [, group] of groups) {
    if (group.length < 2) continue;
    const sorted = [...group].sort((a, b) => a.date.localeCompare(b.date));
    const freq = inferFrequency(sorted.map((t) => t.date));
    if (!freq) continue;

    // Amounts within 2% of each other
    const amounts = sorted.map((t) => t.amount);
    const avg = amounts.reduce((a, b) => a + b, 0) / amounts.length;
    const allClose = amounts.every((a) => Math.abs(a - avg) / avg < 0.02);
    if (!allClose) continue;

    results.push({
      payee: group[0].payee,
      amount: round(avg),
      frequency: freq,
      lastDate: sorted[sorted.length - 1].date,
      occurrences: group.length,
    });
  }

  return results.sort((a, b) => b.amount - a.amount);
}

function inferFrequency(dates: string[]): DetectedRecurring["frequency"] | null {
  if (dates.length < 2) return null;
  const gaps: number[] = [];
  for (let i = 1; i < dates.length; i++) {
    const days =
      (new Date(dates[i]).getTime() - new Date(dates[i - 1]).getTime()) / 86_400_000;
    gaps.push(days);
  }
  const avg = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  if (avg >= 6 && avg <= 8) return "weekly";
  if (avg >= 12 && avg <= 16) return "biweekly";
  if (avg >= 25 && avg <= 35) return "monthly";
  if (avg >= 340 && avg <= 390) return "annual";
  return null;
}

// ─── Anomaly detection ────────────────────────────────────────────────────────

export interface Anomaly {
  tx: AnalyticsTx;
  reason: string;
  zScore: number;
}

/**
 * Flag transactions whose amount is more than 2.5 standard deviations above
 * the mean for that payee (or overall if payee has <3 prior transactions).
 */
export function detectAnomalies(txs: AnalyticsTx[], lookbackDays = 90): Anomaly[] {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - lookbackDays);
  const cutoffStr = cutoff.toISOString().slice(0, 10);

  const recent = txs.filter((t) => t.direction === "out" && t.date >= cutoffStr);
  if (recent.length < 5) return [];

  const byPayee: Map<string, number[]> = new Map();
  for (const tx of recent) {
    const key = tx.payee.slice(0, 8).toLowerCase();
    const arr = byPayee.get(key) ?? [];
    arr.push(tx.amount);
    byPayee.set(key, arr);
  }

  const anomalies: Anomaly[] = [];

  for (const tx of recent) {
    const key = tx.payee.slice(0, 8).toLowerCase();
    const pool = byPayee.get(key) ?? [];
    const amounts = pool.length >= 3 ? pool : recent.map((t) => t.amount);
    const { mean, std } = stats(amounts);
    if (std < 0.01) continue;
    const z = (tx.amount - mean) / std;
    if (z > 2.5) {
      anomalies.push({
        tx,
        reason: `${tx.payee} charge of $${tx.amount.toFixed(2)} is unusually high`,
        zScore: round(z),
      });
    }
  }

  return anomalies.sort((a, b) => b.zScore - a.zScore).slice(0, 5);
}

// ─── Cash-flow forecast ───────────────────────────────────────────────────────

export interface ForecastMonth {
  month: string;  // YYYY-MM
  projectedIncome: number;
  projectedExpense: number;
  projectedNet: number;
}

/**
 * Project the next N months using the trailing 3-month average income/expense,
 * plus known recurring items.
 */
export function forecastMonths(
  txs: AnalyticsTx[],
  recurringItems: DetectedRecurring[],
  months = 3
): ForecastMonth[] {
  const spending = spendingByMonth(txs);
  const income = incomeByMonth(txs);
  const allMonths = [...new Set([...Object.keys(spending), ...Object.keys(income)])].sort();
  const last3 = allMonths.slice(-3);

  const avgExpense =
    last3.length > 0
      ? last3.reduce((s, m) => s + (spending[m] ?? 0), 0) / last3.length
      : 0;
  const avgIncome =
    last3.length > 0
      ? last3.reduce((s, m) => s + (income[m] ?? 0), 0) / last3.length
      : 0;

  const monthlyRecurring = recurringItems
    .filter((r) => r.frequency === "monthly")
    .reduce((s, r) => s + r.amount, 0);

  const result: ForecastMonth[] = [];
  const now = new Date();
  for (let i = 1; i <= months; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    const month = d.toISOString().slice(0, 7);
    const projectedExpense = round(Math.max(avgExpense, monthlyRecurring));
    const projectedIncome = round(avgIncome);
    result.push({
      month,
      projectedIncome,
      projectedExpense,
      projectedNet: round(projectedIncome - projectedExpense),
    });
  }

  return result;
}

// ─── Subscription audit ───────────────────────────────────────────────────────

export interface SubscriptionItem {
  payee: string;
  amount: number;
  frequency: DetectedRecurring["frequency"];
  annualCost: number;
  lastDate: string;
  active: boolean; // last charge within expected window + 10 days
}

export function auditSubscriptions(
  txs: AnalyticsTx[],
  today: string
): SubscriptionItem[] {
  const recurring = detectRecurring(txs);

  return recurring.map((r) => {
    const windowDays =
      r.frequency === "weekly" ? 17
      : r.frequency === "biweekly" ? 24
      : r.frequency === "monthly" ? 45
      : 375;

    const lastMs = new Date(r.lastDate).getTime();
    const todayMs = new Date(today).getTime();
    const daysSinceLast = (todayMs - lastMs) / 86_400_000;
    const active = daysSinceLast <= windowDays;

    const annualMultiplier =
      r.frequency === "weekly" ? 52
      : r.frequency === "biweekly" ? 26
      : r.frequency === "monthly" ? 12
      : 1;

    return {
      payee: r.payee,
      amount: r.amount,
      frequency: r.frequency,
      annualCost: round(r.amount * annualMultiplier),
      lastDate: r.lastDate,
      active,
    };
  });
}

// ─── Bill calendar (upcoming recurring) ──────────────────────────────────────

export interface UpcomingBill {
  payee: string;
  amount: number;
  expectedDate: string;
  daysAway: number;
}

export function upcomingBills(
  txs: AnalyticsTx[],
  today: string,
  windowDays = 30
): UpcomingBill[] {
  const recurring = detectRecurring(txs);
  const todayMs = new Date(today).getTime();
  const bills: UpcomingBill[] = [];

  for (const r of recurring) {
    const intervalDays =
      r.frequency === "weekly" ? 7
      : r.frequency === "biweekly" ? 14
      : r.frequency === "monthly" ? 30
      : 365;

    const lastMs = new Date(r.lastDate).getTime();
    const nextMs = lastMs + intervalDays * 86_400_000;
    const daysAway = Math.round((nextMs - todayMs) / 86_400_000);

    if (daysAway >= 0 && daysAway <= windowDays) {
      const d = new Date(nextMs);
      bills.push({
        payee: r.payee,
        amount: r.amount,
        expectedDate: d.toISOString().slice(0, 10),
        daysAway,
      });
    }
  }

  return bills.sort((a, b) => a.daysAway - b.daysAway);
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function stats(values: number[]): { mean: number; std: number } {
  if (values.length === 0) return { mean: 0, std: 0 };
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance = values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length;
  return { mean, std: Math.sqrt(variance) };
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}
