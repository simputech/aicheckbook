"use client";
import { formatCurrency } from "@/lib/ledger";

export interface PendingTransaction {
  payee: string;
  amount: number;
  direction: "in" | "out";
  date: string;
  category?: string;
  memo?: string;
}

interface Props {
  tx: PendingTransaction;
  onSave: () => void;
  onEdit: () => void;
  onCancel: () => void;
  saving?: boolean;
}

export function ConfirmChip({ tx, onSave, onEdit, onCancel, saving }: Props) {
  const isIncome = tx.direction === "in";
  return (
    <div style={{ ...styles.chip, borderLeftColor: isIncome ? "var(--green)" : "var(--red)" }}
      role="dialog"
      aria-label="Confirm transaction"
    >
      {/* Meta line */}
      <div style={styles.meta} className="mono">
        {isIncome ? "Income" : "Expense"} · {tx.date}
      </div>

      {/* Amount */}
      <div
        style={{ ...styles.amount, color: isIncome ? "var(--green)" : "var(--red)" }}
        className="mono"
      >
        {isIncome ? "+" : "−"}
        {formatCurrency(tx.amount)}
      </div>

      {/* Payee + category */}
      <div style={styles.payee}>{tx.payee}</div>
      {tx.category && <div style={styles.category}>{tx.category}</div>}
      {tx.memo && <div style={styles.memo}>{tx.memo}</div>}

      {/* Actions */}
      <div style={styles.actions}>
        <button onClick={onSave} disabled={saving} style={styles.saveBtn}>
          {saving ? "Saving…" : "Save"}
        </button>
        <button onClick={onEdit} style={styles.editBtn}>
          Edit
        </button>
        <button onClick={onCancel} style={styles.cancelBtn}>
          Cancel
        </button>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  chip: {
    background: "var(--panel)",
    border: "1px solid var(--rule)",
    borderLeft: "4px solid",
    borderRadius: "var(--radius)",
    padding: "16px 20px",
    display: "flex",
    flexDirection: "column",
    gap: "6px",
    maxWidth: "340px",
    boxShadow: "0 2px 12px rgba(22,37,43,0.08)",
  },
  meta: {
    fontSize: "11px",
    fontWeight: 500,
    letterSpacing: "0.06em",
    textTransform: "uppercase",
    color: "var(--ink-soft)",
  },
  amount: {
    fontSize: "26px",
    fontWeight: 500,
    lineHeight: 1,
    marginBottom: "4px",
  },
  payee: { fontSize: "16px", fontWeight: 500, color: "var(--ink)" },
  category: { fontSize: "13px", color: "var(--ink-soft)" },
  memo: { fontSize: "13px", color: "var(--ink-soft)", fontStyle: "italic" },
  actions: { display: "flex", gap: "8px", marginTop: "12px" },
  saveBtn: {
    flex: 1,
    padding: "9px 16px",
    background: "var(--ink)",
    color: "#fff",
    border: "none",
    borderRadius: "var(--radius-sm)",
    fontWeight: 600,
    fontSize: "14px",
    cursor: "pointer",
  },
  editBtn: {
    padding: "9px 16px",
    background: "none",
    border: "1px solid var(--rule)",
    borderRadius: "var(--radius-sm)",
    fontSize: "14px",
    cursor: "pointer",
    color: "var(--ink)",
  },
  cancelBtn: {
    padding: "9px 12px",
    background: "none",
    border: "none",
    borderRadius: "var(--radius-sm)",
    fontSize: "14px",
    cursor: "pointer",
    color: "var(--ink-soft)",
  },
};
