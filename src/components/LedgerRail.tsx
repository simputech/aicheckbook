"use client";
import { formatCurrency, type BalanceSummary } from "@/lib/ledger";

interface Props {
  summary: BalanceSummary;
  recentTxs?: Array<{
    id: string;
    date: string;
    payee: string;
    amount: number;
    direction: "in" | "out";
    status: "cleared" | "pending";
  }>;
}

export function LedgerRail({ summary, recentTxs = [] }: Props) {
  return (
    <aside style={styles.rail} aria-label="Balance summary">
      {/* Safe-to-spend hero */}
      <div style={styles.heroCard}>
        <div style={styles.heroLabel}>Safe to spend</div>
        <div
          style={{
            ...styles.heroAmount,
            color: summary.safeToSpend < 0 ? "var(--red)" : "var(--green)",
          }}
          className="mono"
        >
          {formatCurrency(summary.safeToSpend)}
        </div>
      </div>

      {/* Balance breakdown */}
      <div style={styles.balanceGrid}>
        <BalanceRow label="Cleared" amount={summary.cleared} />
        <BalanceRow
          label="Pending"
          amount={summary.pending}
          signed
        />
        <BalanceRow label="Ledger" amount={summary.ledger} />
        <BalanceRow label="Projected" amount={summary.projected} muted />
      </div>

      {/* Recent register rows */}
      {recentTxs.length > 0 && (
        <div style={styles.recent}>
          <div style={styles.recentHeader}>Recent</div>
          {recentTxs.slice(0, 8).map((tx) => (
            <div key={tx.id} style={styles.recentRow}>
              <div style={styles.recentLeft}>
                <span style={styles.recentDate} className="mono">
                  {tx.date.slice(5)}
                </span>
                <span style={styles.recentPayee}>{tx.payee}</span>
              </div>
              <span
                className="mono"
                style={{
                  ...styles.recentAmount,
                  color: tx.direction === "in" ? "var(--green)" : "var(--red)",
                  opacity: tx.status === "pending" ? 0.6 : 1,
                }}
              >
                {tx.direction === "in" ? "+" : "−"}
                {formatCurrency(tx.amount)}
              </span>
            </div>
          ))}
        </div>
      )}
    </aside>
  );
}

function BalanceRow({
  label,
  amount,
  signed = false,
  muted = false,
}: {
  label: string;
  amount: number;
  signed?: boolean;
  muted?: boolean;
}) {
  const color = signed ? (amount >= 0 ? "var(--green)" : "var(--red)") : "var(--ink)";
  return (
    <div style={styles.balanceRow}>
      <span style={{ ...styles.balanceLabel, opacity: muted ? 0.6 : 1 }}>{label}</span>
      <span
        className="mono"
        style={{ ...styles.balanceAmount, color, opacity: muted ? 0.7 : 1 }}
      >
        {signed && amount > 0 ? "+" : ""}
        {formatCurrency(amount)}
      </span>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  rail: {
    width: "280px",
    minWidth: "240px",
    background: "var(--panel)",
    borderLeft: "1px solid var(--rule)",
    padding: "20px 16px",
    display: "flex",
    flexDirection: "column",
    gap: "16px",
    overflowY: "auto",
  },
  heroCard: {
    background: "var(--tint)",
    borderRadius: "var(--radius)",
    padding: "16px 20px",
    textAlign: "center",
  },
  heroLabel: {
    fontSize: "11px",
    fontWeight: 600,
    letterSpacing: "0.08em",
    textTransform: "uppercase",
    color: "var(--ink-soft)",
    marginBottom: "6px",
  },
  heroAmount: {
    fontSize: "28px",
    fontWeight: 500,
    fontFamily: "var(--font-mono)",
    fontVariantNumeric: "tabular-nums",
    lineHeight: 1,
  },
  balanceGrid: {
    display: "flex",
    flexDirection: "column",
    gap: "0",
    borderTop: "1px solid var(--rule)",
    borderBottom: "1px solid var(--rule)",
  },
  balanceRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "8px 0",
    borderBottom: "1px solid var(--rule)",
  },
  balanceLabel: { fontSize: "13px", color: "var(--ink-soft)" },
  balanceAmount: { fontSize: "14px" },
  recent: { display: "flex", flexDirection: "column", gap: "1px" },
  recentHeader: {
    fontSize: "11px",
    fontWeight: 600,
    letterSpacing: "0.08em",
    textTransform: "uppercase",
    color: "var(--ink-soft)",
    marginBottom: "8px",
  },
  recentRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "6px 0",
    borderBottom: "1px solid var(--rule)",
  },
  recentLeft: { display: "flex", gap: "8px", alignItems: "center", overflow: "hidden" },
  recentDate: { fontSize: "12px", color: "var(--ink-soft)", flexShrink: 0 },
  recentPayee: {
    fontSize: "13px",
    color: "var(--ink)",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  recentAmount: { fontSize: "13px", flexShrink: 0, marginLeft: "8px" },
};
