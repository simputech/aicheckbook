"use client";
import { useEffect, useState } from "react";
import { formatCurrency } from "@/lib/ledger";
import { FindCheaperCard } from "./FindCheaperCard";
import type { BalanceSummary } from "@/lib/ledger";
import type { DetectedRecurring, SubscriptionItem, UpcomingBill, ForecastMonth } from "@/lib/analytics";

interface AnomalyRow {
  id: string; date: string; payee: string; amount: number; reason: string; zScore: number;
}

interface InsightsData {
  summary: BalanceSummary;
  spendByMonth: Record<string, number>;
  incByMonth: Record<string, number>;
  recurring: DetectedRecurring[];
  anomalies: AnomalyRow[];
  subscriptions: SubscriptionItem[];
  bills: UpcomingBill[];
  forecast: ForecastMonth[];
  narration: string | null;
  today: string;
  thisMonth: string;
}

interface Props { accountId: string; }

export function InsightsScreen({ accountId }: Props) {
  const [data, setData] = useState<InsightsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [findCheaperSub, setFindCheaperSub] = useState<SubscriptionItem | null>(null);

  useEffect(() => {
    fetch(`/api/insights?accountId=${accountId}`)
      .then((r) => r.json())
      .then((d) => { setData(d); setLoading(false); })
      .catch(() => { setError("Could not load insights."); setLoading(false); });
  }, [accountId]);

  if (loading) return <div style={styles.loading}><span className="serif">Loading insights…</span></div>;
  if (error || !data) return <div style={styles.loading}><span style={{ color: "var(--red)" }}>{error}</span></div>;

  const spendThisMonth = data.spendByMonth[data.thisMonth] ?? 0;
  const incomeThisMonth = data.incByMonth[data.thisMonth] ?? 0;
  const netThisMonth = incomeThisMonth - spendThisMonth;
  const activeSubscriptions = data.subscriptions.filter((s) => s.active);
  const annualSubTotal = activeSubscriptions.reduce((s, sub) => s + sub.annualCost, 0);

  return (
    <div style={styles.shell}>
      {/* Narration */}
      {data.narration && (
        <div style={styles.narrationCard}>
          <span className="serif" style={styles.narration}>{data.narration}</span>
        </div>
      )}

      {/* Safe-to-spend hero + this month */}
      <div style={styles.heroGrid}>
        <StatCard label="Safe to spend" value={formatCurrency(data.summary.safeToSpend)}
          color={data.summary.safeToSpend < 0 ? "var(--red)" : "var(--green)"} large />
        <StatCard label="Spent this month" value={formatCurrency(spendThisMonth)} color="var(--red)" />
        <StatCard label="Income this month" value={formatCurrency(incomeThisMonth)} color="var(--green)" />
        <StatCard label="Net this month" value={formatCurrency(netThisMonth)}
          color={netThisMonth >= 0 ? "var(--green)" : "var(--red)"} />
      </div>

      {/* Anomalies */}
      {data.anomalies.length > 0 && (
        <Section title="Unusual charges">
          {data.anomalies.map((a) => (
            <div key={a.id} style={styles.anomalyRow}>
              <div>
                <div style={styles.rowTitle}>{a.payee}</div>
                <div style={styles.rowSub}>{a.date} · {a.reason}</div>
              </div>
              <span className="mono" style={{ color: "var(--red)", flexShrink: 0 }}>
                {formatCurrency(a.amount)}
              </span>
            </div>
          ))}
        </Section>
      )}

      {/* Upcoming bills */}
      {data.bills.length > 0 && (
        <Section title="Coming up (30 days)">
          {data.bills.map((b, i) => (
            <div key={i} style={styles.billRow}>
              <div>
                <div style={styles.rowTitle}>{b.payee}</div>
                <div style={styles.rowSub}>
                  {b.expectedDate} · {b.daysAway === 0 ? "today" : `in ${b.daysAway} day${b.daysAway !== 1 ? "s" : ""}`}
                </div>
              </div>
              <span className="mono" style={{ color: "var(--red)", flexShrink: 0 }}>
                {formatCurrency(b.amount)}
              </span>
            </div>
          ))}
        </Section>
      )}

      {/* Subscription audit */}
      {activeSubscriptions.length > 0 && (
        <Section title={`Subscriptions · ${formatCurrency(annualSubTotal)}/yr`}>
          {activeSubscriptions.map((s, i) => (
            <div key={i} style={styles.subRow}>
              <div style={{ flex: 1 }}>
                <div style={styles.rowTitle}>{s.payee}</div>
                <div style={styles.rowSub}>{s.frequency} · last {s.lastDate}</div>
                <button
                  onClick={() => setFindCheaperSub(findCheaperSub?.payee === s.payee ? null : s)}
                  style={styles.findCheaperBtn}
                >
                  {findCheaperSub?.payee === s.payee ? "Hide" : "Find cheaper"}
                </button>
              </div>
              <div style={{ textAlign: "right", flexShrink: 0 }}>
                <div className="mono" style={{ fontSize: "14px", color: "var(--red)" }}>
                  {formatCurrency(s.amount)}/{s.frequency === "monthly" ? "mo" : s.frequency === "annual" ? "yr" : "wk"}
                </div>
                <div style={{ fontSize: "11px", color: "var(--ink-soft)" }}>
                  {formatCurrency(s.annualCost)}/yr
                </div>
              </div>
            </div>
          ))}
        </Section>
      )}

      {/* Find cheaper card */}
      {findCheaperSub && (
        <FindCheaperCard
          payee={findCheaperSub.payee}
          amount={findCheaperSub.amount}
          frequency={findCheaperSub.frequency}
          onClose={() => setFindCheaperSub(null)}
        />
      )}

      {/* 3-month forecast */}
      {data.forecast.length > 0 && (
        <Section title="3-month forecast">
          {data.forecast.map((f) => (
            <div key={f.month} style={styles.forecastRow}>
              <span className="mono" style={{ color: "var(--ink-soft)", fontSize: "13px" }}>{f.month}</span>
              <div style={{ display: "flex", gap: "16px", marginLeft: "auto" }}>
                <span className="mono" style={{ fontSize: "13px", color: "var(--green)" }}>
                  +{formatCurrency(f.projectedIncome)}
                </span>
                <span className="mono" style={{ fontSize: "13px", color: "var(--red)" }}>
                  −{formatCurrency(f.projectedExpense)}
                </span>
                <span className="mono" style={{ fontSize: "13px", fontWeight: 600,
                  color: f.projectedNet >= 0 ? "var(--green)" : "var(--red)" }}>
                  {f.projectedNet >= 0 ? "+" : ""}{formatCurrency(f.projectedNet)}
                </span>
              </div>
            </div>
          ))}
        </Section>
      )}

      {/* Spending history */}
      {Object.keys(data.spendByMonth).length > 0 && (
        <Section title="Monthly spending">
          {Object.entries(data.spendByMonth)
            .sort((a, b) => b[0].localeCompare(a[0]))
            .slice(0, 6)
            .map(([month, amount]) => (
              <SpendBar key={month} month={month}
                spend={amount}
                maxSpend={Math.max(...Object.values(data.spendByMonth))} />
            ))}
        </Section>
      )}

      {/* Export */}
      <Section title="Export">
        <div style={styles.exportRow}>
          <a href={`/api/export?accountId=${accountId}&format=csv`} style={styles.exportBtn}>
            Download CSV
          </a>
          <a href={`/api/export?accountId=${accountId}&format=txt`} style={styles.exportBtn}>
            Download register (txt)
          </a>
        </div>
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={styles.section}>
      <div style={styles.sectionTitle}>{title}</div>
      <div style={styles.sectionBody}>{children}</div>
    </div>
  );
}

function StatCard({ label, value, color, large }: {
  label: string; value: string; color?: string; large?: boolean;
}) {
  return (
    <div style={styles.statCard}>
      <div style={styles.statLabel}>{label}</div>
      <div className="mono" style={{ ...styles.statValue, color, fontSize: large ? "26px" : "20px" }}>{value}</div>
    </div>
  );
}

function SpendBar({ month, spend, maxSpend }: { month: string; spend: number; maxSpend: number }) {
  const pct = maxSpend > 0 ? (spend / maxSpend) * 100 : 0;
  return (
    <div style={styles.spendBarRow}>
      <span className="mono" style={{ fontSize: "13px", color: "var(--ink-soft)", width: "60px", flexShrink: 0 }}>{month}</span>
      <div style={styles.barTrack}>
        <div style={{ ...styles.barFill, width: `${pct}%` }} />
      </div>
      <span className="mono" style={{ fontSize: "13px", color: "var(--red)", width: "80px", textAlign: "right", flexShrink: 0 }}>
        {formatCurrency(spend)}
      </span>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  shell: { padding: "20px", maxWidth: "760px", margin: "0 auto", display: "flex", flexDirection: "column", gap: "16px" },
  loading: { padding: "60px", textAlign: "center", fontSize: "18px" },
  narrationCard: { background: "var(--tint)", border: "1px solid var(--rule)", borderRadius: "var(--radius)", padding: "16px 20px" },
  narration: { fontSize: "17px", lineHeight: 1.65, color: "var(--ink)" },
  heroGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: "10px" },
  statCard: { background: "var(--panel)", border: "1px solid var(--rule)", borderRadius: "var(--radius)", padding: "16px 18px" },
  statLabel: { fontSize: "11px", fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--ink-soft)", marginBottom: "6px" },
  statValue: { fontWeight: 500, lineHeight: 1 },
  section: { background: "var(--panel)", border: "1px solid var(--rule)", borderRadius: "var(--radius)", overflow: "hidden" },
  sectionTitle: { padding: "12px 18px", fontSize: "11px", fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--ink-soft)", borderBottom: "1px solid var(--rule)", background: "var(--tint)" },
  sectionBody: { display: "flex", flexDirection: "column" },
  anomalyRow: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", padding: "12px 18px", borderBottom: "1px solid var(--rule)", gap: "12px" },
  billRow: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", padding: "12px 18px", borderBottom: "1px solid var(--rule)", gap: "12px" },
  subRow: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", padding: "12px 18px", borderBottom: "1px solid var(--rule)", gap: "12px" },
  findCheaperBtn: { marginTop: "6px", background: "none", border: "1px solid var(--rule)", borderRadius: "var(--radius-sm)", padding: "3px 10px", fontSize: "12px", color: "var(--green)", cursor: "pointer", fontWeight: 500 },
  forecastRow: { display: "flex", alignItems: "center", padding: "10px 18px", borderBottom: "1px solid var(--rule)", gap: "8px" },
  rowTitle: { fontSize: "14px", fontWeight: 500, color: "var(--ink)" },
  rowSub: { fontSize: "12px", color: "var(--ink-soft)", marginTop: "2px" },
  spendBarRow: { display: "flex", alignItems: "center", gap: "12px", padding: "9px 18px", borderBottom: "1px solid var(--rule)" },
  barTrack: { flex: 1, height: "6px", background: "var(--rule)", borderRadius: "3px", overflow: "hidden" },
  barFill: { height: "100%", background: "var(--red)", borderRadius: "3px", transition: "width 0.3s ease" },
  exportRow: { display: "flex", gap: "10px", padding: "16px 18px", flexWrap: "wrap" },
  exportBtn: { padding: "8px 16px", border: "1px solid var(--rule)", borderRadius: "var(--radius-sm)", textDecoration: "none", fontSize: "13px", color: "var(--ink)", background: "var(--paper)" },
};
