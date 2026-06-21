"use client";
import { useRef, useState } from "react";
import { formatCurrency } from "@/lib/ledger";

interface PreviewRow {
  date: string;
  payee: string;
  amount: number;
  direction: "in" | "out";
  memo?: string;
  fitid?: string;
}

interface ImportResult {
  format: string;
  preview: PreviewRow[];
  duplicateCount: number;
  totalCount: number;
}

interface Props {
  accountId: string;
  onClose: () => void;
  onCommitted: () => void;
}

type Step = "pick" | "preview" | "done";

export function ImportModal({ accountId, onClose, onCommitted }: Props) {
  const [step, setStep] = useState<Step>("pick");
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<ImportResult | null>(null);
  const [filename, setFilename] = useState("");
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [committing, setCommitting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function upload(file: File) {
    setLoading(true);
    setError("");
    setFilename(file.name);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("accountId", accountId);
    try {
      const res = await fetch("/api/import", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? "Upload failed"); return; }
      setResult(data);
      setSelected(new Set(data.preview.map((_: PreviewRow, i: number) => i)));
      setStep("preview");
    } catch {
      setError("Upload failed. Try again.");
    } finally {
      setLoading(false);
    }
  }

  async function commit() {
    if (!result) return;
    setCommitting(true);
    const txs = result.preview.filter((_, i) => selected.has(i));
    const res = await fetch("/api/import", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        accountId,
        transactions: txs,
        filename,
        format: result.format,
      }),
    });
    const data = await res.json();
    if (!res.ok) { setError(data.error); setCommitting(false); return; }
    setStep("done");
    setCommitting(false);
    onCommitted();
  }

  function toggleRow(i: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(i) ? next.delete(i) : next.add(i);
      return next;
    });
  }

  return (
    <div style={styles.backdrop} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div style={styles.modal} role="dialog" aria-label="Import statement">
        {/* Header */}
        <div style={styles.header}>
          <span style={styles.title}>Import statement</span>
          <button onClick={onClose} style={styles.closeBtn} aria-label="Close">×</button>
        </div>

        {step === "pick" && (
          <div
            style={{ ...styles.dropZone, ...(dragging ? styles.dropZoneActive : {}) }}
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault(); setDragging(false);
              const f = e.dataTransfer.files[0];
              if (f) upload(f);
            }}
            onClick={() => fileRef.current?.click()}
          >
            <input
              ref={fileRef}
              type="file"
              accept=".ofx,.qfx,.csv"
              style={{ display: "none" }}
              onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); }}
            />
            {loading ? (
              <p className="serif" style={styles.dropText}>Reading file…</p>
            ) : (
              <>
                <p className="serif" style={styles.dropText}>
                  Drop your bank statement here, or click to choose a file.
                </p>
                <p style={styles.dropSub}>Supports OFX, QFX, and CSV</p>
              </>
            )}
          </div>
        )}

        {step === "preview" && result && (
          <>
            <div style={styles.previewMeta}>
              <span style={styles.metaChip}>{result.format.toUpperCase()}</span>
              <span style={styles.metaText}>
                {result.preview.length} new · {result.duplicateCount} duplicate{result.duplicateCount !== 1 ? "s" : ""} skipped
              </span>
            </div>

            <div style={styles.tableWrap}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>
                      <input
                        type="checkbox"
                        checked={selected.size === result.preview.length}
                        onChange={() =>
                          setSelected(
                            selected.size === result.preview.length
                              ? new Set()
                              : new Set(result.preview.map((_, i) => i))
                          )
                        }
                        aria-label="Select all"
                      />
                    </th>
                    <th style={styles.th}>Date</th>
                    <th style={styles.th}>Payee</th>
                    <th style={{ ...styles.th, textAlign: "right" }}>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {result.preview.map((row, i) => (
                    <tr
                      key={i}
                      style={{ opacity: selected.has(i) ? 1 : 0.4, cursor: "pointer" }}
                      onClick={() => toggleRow(i)}
                    >
                      <td style={styles.td}>
                        <input
                          type="checkbox"
                          checked={selected.has(i)}
                          onChange={() => toggleRow(i)}
                          onClick={(e) => e.stopPropagation()}
                        />
                      </td>
                      <td style={styles.td} className="mono">{row.date}</td>
                      <td style={styles.td}>{row.payee}</td>
                      <td style={{ ...styles.td, textAlign: "right" }} className="mono">
                        <span style={{ color: row.direction === "in" ? "var(--green)" : "var(--red)" }}>
                          {row.direction === "in" ? "+" : "−"}{formatCurrency(row.amount)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={styles.actions}>
              <button onClick={() => setStep("pick")} style={styles.secondaryBtn}>
                Back
              </button>
              <button
                onClick={commit}
                disabled={committing || selected.size === 0}
                style={styles.primaryBtn}
              >
                {committing ? "Saving…" : `Save ${selected.size} transaction${selected.size !== 1 ? "s" : ""}`}
              </button>
            </div>
          </>
        )}

        {step === "done" && (
          <div style={styles.doneState}>
            <p className="serif" style={styles.doneText}>
              Import complete. Your register has been updated.
            </p>
            <button onClick={onClose} style={styles.primaryBtn}>Done</button>
          </div>
        )}

        {error && <p style={styles.error}>{error}</p>}
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  backdrop: {
    position: "fixed", inset: 0,
    background: "rgba(22,37,43,0.35)",
    display: "flex", alignItems: "center", justifyContent: "center",
    zIndex: 100, padding: "20px",
  },
  modal: {
    background: "var(--panel)",
    border: "1px solid var(--rule)",
    borderRadius: "var(--radius)",
    width: "100%", maxWidth: "600px",
    maxHeight: "85vh",
    display: "flex", flexDirection: "column",
    boxShadow: "0 8px 40px rgba(22,37,43,0.18)",
    overflow: "hidden",
  },
  header: {
    display: "flex", justifyContent: "space-between", alignItems: "center",
    padding: "16px 20px",
    borderBottom: "1px solid var(--rule)",
  },
  title: { fontFamily: "var(--font-serif)", fontSize: "18px", fontWeight: 600 },
  closeBtn: {
    background: "none", border: "none", fontSize: "22px", cursor: "pointer",
    color: "var(--ink-soft)", lineHeight: 1, padding: "0 4px",
  },
  dropZone: {
    margin: "24px", border: "2px dashed var(--rule)",
    borderRadius: "var(--radius)", padding: "48px 24px",
    textAlign: "center", cursor: "pointer",
    transition: "border-color 0.15s, background 0.15s",
  },
  dropZoneActive: { borderColor: "var(--ink)", background: "var(--tint)" },
  dropText: { fontSize: "17px", color: "var(--ink)", marginBottom: "8px", lineHeight: 1.5 },
  dropSub: { fontSize: "13px", color: "var(--ink-soft)" },
  previewMeta: {
    display: "flex", alignItems: "center", gap: "10px",
    padding: "12px 20px", borderBottom: "1px solid var(--rule)",
    background: "var(--tint)",
  },
  metaChip: {
    background: "var(--ink)", color: "#fff",
    borderRadius: "4px", padding: "2px 7px",
    fontSize: "11px", fontWeight: 600, letterSpacing: "0.05em",
  },
  metaText: { fontSize: "13px", color: "var(--ink-soft)" },
  tableWrap: { flex: 1, overflowY: "auto" },
  table: { width: "100%", borderCollapse: "collapse" },
  th: {
    padding: "8px 14px", fontSize: "11px", fontWeight: 600,
    textTransform: "uppercase", letterSpacing: "0.06em",
    color: "var(--ink-soft)", borderBottom: "2px solid var(--rule)",
    background: "var(--paper)", textAlign: "left", position: "sticky", top: 0,
  },
  td: { padding: "9px 14px", fontSize: "13px", borderBottom: "1px solid var(--rule)" },
  actions: {
    display: "flex", gap: "8px", justifyContent: "flex-end",
    padding: "14px 20px", borderTop: "1px solid var(--rule)",
  },
  primaryBtn: {
    padding: "9px 20px", background: "var(--ink)", color: "#fff",
    border: "none", borderRadius: "var(--radius-sm)",
    fontWeight: 600, fontSize: "14px", cursor: "pointer",
  },
  secondaryBtn: {
    padding: "9px 16px", background: "none", border: "1px solid var(--rule)",
    borderRadius: "var(--radius-sm)", fontSize: "14px", cursor: "pointer", color: "var(--ink)",
  },
  doneState: {
    padding: "40px 24px", textAlign: "center",
    display: "flex", flexDirection: "column", gap: "20px", alignItems: "center",
  },
  doneText: { fontSize: "18px", color: "var(--ink)", lineHeight: 1.6 },
  error: { color: "var(--red)", fontSize: "13px", padding: "0 20px 16px" },
};
