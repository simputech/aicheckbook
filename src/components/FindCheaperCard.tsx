"use client";
import { useEffect, useState } from "react";
import { formatCurrency } from "@/lib/ledger";

interface FindCheaperResult {
  payee: string;
  currentAmount: number;
  frequency: string;
  suggestion: string;
  potentialSaving: number | null;
  partnerRef: string | null;
}

interface PartnerOffer {
  slug: string;
  displayName: string;
  description: string;
  url: string;
  savingDescription: string;
}

interface Props {
  payee: string;
  amount: number;
  frequency: string;
  onClose: () => void;
}

export function FindCheaperCard({ payee, amount, frequency, onClose }: Props) {
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState<FindCheaperResult | null>(null);
  const [offer, setOffer] = useState<PartnerOffer | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/coaching/cheaper", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ payee, amount, frequency }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) { setError(d.error); return; }
        setResult(d.result);
        setOffer(d.offer);
      })
      .catch(() => setError("Could not load suggestions."))
      .finally(() => setLoading(false));
  }, [payee, amount, frequency]);

  return (
    <div style={styles.card}>
      <div style={styles.header}>
        <span style={styles.title}>Find cheaper: {payee}</span>
        <button onClick={onClose} style={styles.closeBtn} aria-label="Close">×</button>
      </div>

      {loading && (
        <div style={styles.body}>
          <span className="serif" style={styles.loadingText}>
            Researching alternatives…
          </span>
        </div>
      )}

      {!loading && error && (
        <div style={styles.body}>
          <span style={{ color: "var(--red)", fontSize: "14px" }}>{error}</span>
        </div>
      )}

      {!loading && result && (
        <div style={styles.body}>
          <p className="serif" style={styles.suggestion}>{result.suggestion}</p>

          {result.potentialSaving !== null && (
            <div style={styles.savingChip}>
              <span style={styles.savingLabel}>Potential saving</span>
              <span className="mono" style={styles.savingAmount}>
                {formatCurrency(result.potentialSaving)}/yr
              </span>
            </div>
          )}

          {offer && (
            <div style={styles.offerCard}>
              <div style={styles.offerName}>{offer.displayName}</div>
              <div style={styles.offerDesc}>{offer.description}</div>
              <div style={styles.offerSaving}>{offer.savingDescription}</div>
              <a
                href={offer.url}
                target="_blank"
                rel="noopener noreferrer"
                style={styles.offerLink}
              >
                Learn more
              </a>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  card: {
    background: "var(--panel)",
    border: "1px solid var(--rule)",
    borderRadius: "var(--radius)",
    overflow: "hidden",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "12px 18px",
    borderBottom: "1px solid var(--rule)",
    background: "var(--tint)",
  },
  title: {
    fontSize: "13px",
    fontWeight: 600,
    color: "var(--ink)",
  },
  closeBtn: {
    background: "none",
    border: "none",
    fontSize: "20px",
    cursor: "pointer",
    color: "var(--ink-soft)",
    lineHeight: 1,
    padding: "0 4px",
  },
  body: {
    padding: "18px",
    display: "flex",
    flexDirection: "column",
    gap: "14px",
  },
  loadingText: {
    fontSize: "16px",
    color: "var(--ink-soft)",
  },
  suggestion: {
    fontSize: "16px",
    lineHeight: 1.6,
    color: "var(--ink)",
    margin: 0,
  },
  savingChip: {
    display: "inline-flex",
    alignItems: "center",
    gap: "10px",
    background: "var(--tint)",
    border: "1px solid var(--rule)",
    borderRadius: "var(--radius-sm)",
    padding: "8px 14px",
    alignSelf: "flex-start",
  },
  savingLabel: {
    fontSize: "12px",
    color: "var(--ink-soft)",
    fontWeight: 500,
  },
  savingAmount: {
    fontSize: "16px",
    fontWeight: 600,
    color: "var(--green)",
  },
  offerCard: {
    background: "var(--tint)",
    border: "1px solid var(--rule)",
    borderLeft: "3px solid var(--green)",
    borderRadius: "var(--radius-sm)",
    padding: "14px 16px",
    display: "flex",
    flexDirection: "column",
    gap: "4px",
  },
  offerName: {
    fontSize: "14px",
    fontWeight: 600,
    color: "var(--ink)",
  },
  offerDesc: {
    fontSize: "13px",
    color: "var(--ink-soft)",
  },
  offerSaving: {
    fontSize: "12px",
    color: "var(--green)",
    fontWeight: 500,
  },
  offerLink: {
    marginTop: "8px",
    alignSelf: "flex-start",
    padding: "6px 14px",
    background: "var(--ink)",
    color: "#fff",
    borderRadius: "var(--radius-sm)",
    textDecoration: "none",
    fontSize: "13px",
    fontWeight: 600,
  },
};
