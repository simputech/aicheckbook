"use client";
import { useState } from "react";
import { formatCurrency, type BalanceSummary } from "@/lib/ledger";

interface Tx {
  id: string;
  date: string;
  payee: string;
  amount: number;
  direction: "in" | "out";
  status: "cleared" | "pending";
  memo?: string;
}

interface Props {
  accountId: string;
  transactions: Tx[];
  summary: BalanceSummary;
}

type FilterMode = "all" | "cleared" | "pending";

export function RegisterTable({ accountId, transactions, summary }: Props) {
  const [filter, setFilter] = useState<FilterMode>("all");
  const [query, setQuery] = useState("");

  const filtered = transactions.filter((t) => {
    const matchStatus = filter === "all" || t.status === filter;
    const matchQuery =
      !query ||
      t.payee.toLowerCase().includes(query.toLowerCase()) ||
      t.amount.toFixed(2).includes(query);
    return matchStatus && matchQuery;
  });

  async function toggleCleared(tx: Tx) {
    await fetch("/api/transactions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: tx.id,
        status: tx.status === "cleared" ? "pending" : "cleared",
      }),
    });
    window.location.reload();
  }

  async function deleteTx(id: string) {
    if (!confirm("Delete this transaction?")) return;
    await fetch("/api/transactions", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    window.location.reload();
  }

  return (
    <div style={styles.shell}>
      {/* Balance bar */}
      <div style={styles.balanceBar}>
        <BalChip label="Cleared" value={summary.cleared} />
        <BalChip label="Pending" value={summary.pending} signed />
        <BalChip label="Safe to spend" value={summary.safeToSpend} highlight />
      </div>

      {/* Toolbar */}
      <div style={styles.toolbar}>
        <input
          type="search"
          placeholder="Search payee or amount…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          style={styles.search}
          aria-label="Search transactions"
        />
        <div style={styles.filters} role="group" aria-label="Filter by status">
          {(["all", "cleared", "pending"] as FilterMode[]).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              style={{ ...styles.filterBtn, ...(filter === f ? styles.filterBtnActive : {}) }}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Register table */}
      <div style={styles.tableWrapper}>
        <table style={styles.table} aria-label="Transaction register">
          <thead>
            <tr>
              <th style={styles.th}>Date</th>
              <th style={styles.th}>Payee</th>
              <th style={{ ...styles.th, textAlign: "right" }}>Out</th>
              <th style={{ ...styles.th, textAlign: "right" }}>In</th>
              <th style={{ ...styles.th, textAlign: "center" }}>✓</th>
              <th style={styles.th}></th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} style={styles.empty}>
                  No transactions yet. Tell the assistant what you spent to add one.
                </td>
              </tr>
            )}
            {filtered.map((tx) => (
              <tr key={tx.id} style={{ opacity: tx.status === "pending" ? 0.7 : 1 }}>
                <td style={styles.td} className="mono">
                  {tx.date}
                </td>
                <td style={styles.td}>{tx.payee}</td>
                <td style={{ ...styles.td, textAlign: "right" }} className="mono">
                  {tx.direction === "out" ? (
                    <span style={{ color: "var(--red)" }}>
                      {formatCurrency(tx.amount)}
                    </span>
                  ) : null}
                </td>
                <td style={{ ...styles.td, textAlign: "right" }} className="mono">
                  {tx.direction === "in" ? (
                    <span style={{ color: "var(--green)" }}>
                      {formatCurrency(tx.amount)}
                    </span>
                  ) : null}
                </td>
                <td style={{ ...styles.td, textAlign: "center" }}>
                  <button
                    onClick={() => toggleCleared(tx)}
                    style={styles.clearBtn}
                    aria-label={tx.status === "cleared" ? "Mark pending" : "Mark cleared"}
                    title={tx.status === "cleared" ? "Cleared" : "Pending"}
                  >
                    {tx.status === "cleared" ? "✓" : "○"}
                  </button>
                </td>
                <td style={styles.td}>
                  <button
                    onClick={() => deleteTx(tx.id)}
                    style={styles.deleteBtn}
                    aria-label="Delete transaction"
                  >
                    ×
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function BalChip({
  label,
  value,
  signed = false,
  highlight = false,
}: {
  label: string;
  value: number;
  signed?: boolean;
  highlight?: boolean;
}) {
  const color = highlight
    ? value >= 0
      ? "var(--green)"
      : "var(--red)"
    : signed
    ? value >= 0
      ? "var(--green)"
      : "var(--red)"
    : "var(--ink)";

  return (
    <div style={styles.chip}>
      <div style={styles.chipLabel}>{label}</div>
      <div className="mono" style={{ ...styles.chipValue, color, fontWeight: highlight ? 600 : 400 }}>
        {signed && value > 0 ? "+" : ""}
        {formatCurrency(value)}
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  shell: { display: "flex", flexDirection: "column", height: "100%" },
  balanceBar: {
    display: "flex",
    gap: "1px",
    background: "var(--rule)",
    borderBottom: "1px solid var(--rule)",
  },
  chip: {
    flex: 1,
    padding: "12px 16px",
    background: "var(--panel)",
  },
  chipLabel: { fontSize: "11px", color: "var(--ink-soft)", fontWeight: 500, marginBottom: "2px", textTransform: "uppercase", letterSpacing: "0.06em" },
  chipValue: { fontSize: "18px" },
  toolbar: {
    display: "flex",
    gap: "8px",
    padding: "12px 16px",
    borderBottom: "1px solid var(--rule)",
    background: "var(--panel)",
    flexWrap: "wrap",
  },
  search: {
    flex: 1,
    minWidth: "160px",
    border: "1px solid var(--rule)",
    borderRadius: "var(--radius-sm)",
    padding: "8px 12px",
    fontSize: "14px",
    background: "var(--paper)",
    color: "var(--ink)",
  },
  filters: { display: "flex", gap: "4px" },
  filterBtn: {
    padding: "8px 14px",
    border: "1px solid var(--rule)",
    borderRadius: "var(--radius-sm)",
    background: "var(--paper)",
    color: "var(--ink-soft)",
    fontSize: "13px",
    cursor: "pointer",
  },
  filterBtnActive: {
    background: "var(--ink)",
    color: "#fff",
    borderColor: "var(--ink)",
  },
  tableWrapper: { flex: 1, overflowY: "auto" },
  table: { width: "100%", borderCollapse: "collapse" },
  th: {
    padding: "10px 14px",
    fontSize: "11px",
    fontWeight: 600,
    letterSpacing: "0.06em",
    textTransform: "uppercase",
    color: "var(--ink-soft)",
    borderBottom: "2px solid var(--rule)",
    background: "var(--tint)",
    textAlign: "left",
  },
  td: {
    padding: "10px 14px",
    fontSize: "14px",
    borderBottom: "1px solid var(--rule)",
    color: "var(--ink)",
  },
  empty: { padding: "40px", textAlign: "center", color: "var(--ink-soft)", fontFamily: "var(--font-serif)", fontSize: "16px" },
  clearBtn: {
    background: "none",
    border: "none",
    cursor: "pointer",
    fontSize: "16px",
    color: "var(--green)",
    padding: "2px 6px",
  },
  deleteBtn: {
    background: "none",
    border: "none",
    cursor: "pointer",
    fontSize: "18px",
    color: "var(--ink-soft)",
    padding: "2px 6px",
    lineHeight: 1,
  },
};
