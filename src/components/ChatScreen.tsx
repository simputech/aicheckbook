"use client";
import { useRef, useState } from "react";
import { LedgerRail } from "./LedgerRail";
import { ConfirmChip, type PendingTransaction } from "./ConfirmChip";
import { ImportModal } from "./ImportModal";
import { formatCurrency, type BalanceSummary } from "@/lib/ledger";

interface RecentTx {
  id: string;
  date: string;
  payee: string;
  amount: number;
  direction: "in" | "out";
  status: "cleared" | "pending";
}

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  type?: "text" | "confirm" | "transactions";
  pending?: PendingTransaction;
}

interface Props {
  accountId: string;
  initialSummary: BalanceSummary;
  recentTxs: RecentTx[];
}

export function ChatScreen({ accountId, initialSummary, recentTxs }: Props) {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "assistant",
      type: "text",
      content: "Tell me what you spent, snap a receipt, or upload a statement to begin.",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState(initialSummary);
  const [recent, setRecent] = useState(recentTxs);
  const [pendingTx, setPendingTx] = useState<PendingTransaction | null>(null);
  const [saving, setSaving] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [receiptLoading, setReceiptLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const receiptRef = useRef<HTMLInputElement>(null);

  const history = messages
    .filter((m) => m.type === "text")
    .map((m) => ({ role: m.role, content: m.content }));

  async function send() {
    const text = input.trim();
    if (!text || loading) return;
    setInput("");
    const userMsg: Message = { id: crypto.randomUUID(), role: "user", content: text, type: "text" };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, accountId, history }),
      });
      const data = await res.json();

      if (data.type === "confirm") {
        setPendingTx(data.transaction);
        setMessages((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            type: "confirm",
            content: "",
            pending: data.transaction,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          { id: crypto.randomUUID(), role: "assistant", type: "text", content: data.content },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { id: crypto.randomUUID(), role: "assistant", type: "text", content: "Something went wrong. Try again." },
      ]);
    } finally {
      setLoading(false);
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    }
  }

  async function commitTransaction(tx: PendingTransaction) {
    setSaving(true);
    // Remove the confirm chip immediately so the UI feels responsive
    setMessages((prev) => prev.filter((m) => m.type !== "confirm"));
    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountId, ...tx }),
      });
      const data = await res.json();
      if (data.transaction) {
        // Fetch a proactive moment in the background — non-blocking
        fetch("/api/coaching", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ accountId, transactionId: data.transaction.id }),
        })
          .then((r) => r.json())
          .then((coaching) => {
            if (coaching?.moment?.message) {
              setMessages((prev) => [
                ...prev,
                {
                  id: crypto.randomUUID(),
                  role: "assistant",
                  type: "text",
                  content: coaching.moment.message,
                },
              ]);
              setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
            }
            // Reload after the moment (or immediately if no moment)
            window.location.reload();
          })
          .catch(() => window.location.reload());
      }
    } finally {
      setSaving(false);
      setPendingTx(null);
    }
  }

  function dismissConfirm() {
    setPendingTx(null);
    setMessages((prev) => prev.filter((m) => m.type !== "confirm"));
  }

  async function handleReceipt(file: File) {
    setReceiptLoading(true);
    const fd = new FormData();
    fd.append("file", file);
    try {
      const res = await fetch("/api/receipt", { method: "POST", body: fd });
      const data = await res.json();
      if (data.extracted) {
        setPendingTx(data.extracted);
        setMessages((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            type: "confirm",
            content: "",
            pending: data.extracted,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            type: "text",
            content: data.error ?? "Could not read receipt. Enter the details manually.",
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { id: crypto.randomUUID(), role: "assistant", type: "text", content: "Receipt upload failed." },
      ]);
    } finally {
      setReceiptLoading(false);
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    }
  }

  return (
    <div style={styles.container}>
      {/* Conversation column */}
      <div style={styles.conversation}>
        <div style={styles.thread}>
          {messages.map((msg) => {
            if (msg.type === "confirm" && msg.pending) {
              return (
                <div key={msg.id} style={styles.chipRow}>
                  <ConfirmChip
                    tx={msg.pending}
                    onSave={() => commitTransaction(msg.pending!)}
                    onEdit={() => {
                      setInput(
                        `Edit: ${msg.pending!.payee} ${formatCurrency(msg.pending!.amount)}`
                      );
                      dismissConfirm();
                      inputRef.current?.focus();
                    }}
                    onCancel={dismissConfirm}
                    saving={saving}
                  />
                </div>
              );
            }
            return (
              <div
                key={msg.id}
                style={{
                  ...styles.bubble,
                  ...(msg.role === "user" ? styles.userBubble : styles.assistantBubble),
                }}
              >
                {msg.role === "assistant" ? (
                  <span className="serif" style={styles.assistantText}>
                    {msg.content}
                  </span>
                ) : (
                  <span>{msg.content}</span>
                )}
              </div>
            );
          })}
          {loading && (
            <div style={{ ...styles.bubble, ...styles.assistantBubble }}>
              <span className="serif" style={{ color: "var(--ink-soft)" }}>
                …
              </span>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Composer */}
        <div style={styles.composer}>
          {/* Hidden file inputs */}
          <input
            ref={receiptRef}
            type="file"
            accept="image/*"
            capture="environment"
            style={{ display: "none" }}
            onChange={(e) => { const f = e.target.files?.[0]; if (f) handleReceipt(f); }}
          />

          <button
            onClick={() => setShowImport(true)}
            style={styles.iconBtn}
            title="Import statement"
            aria-label="Import statement"
          >
            📎
          </button>
          <button
            onClick={() => receiptRef.current?.click()}
            disabled={receiptLoading}
            style={styles.iconBtn}
            title="Snap a receipt"
            aria-label="Upload receipt"
          >
            {receiptLoading ? "…" : "📷"}
          </button>

          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && send()}
            placeholder="What did you spend?"
            style={styles.composerInput}
            disabled={loading}
            aria-label="Message input"
          />
          <button
            onClick={send}
            disabled={loading || !input.trim()}
            style={styles.sendBtn}
            aria-label="Send"
          >
            Send
          </button>
        </div>
      </div>

      {/* Ledger rail — desktop only */}
      <div style={styles.railWrapper}>
        <LedgerRail summary={summary} recentTxs={recent} />
      </div>

      {showImport && (
        <ImportModal
          accountId={accountId}
          onClose={() => setShowImport(false)}
          onCommitted={() => { setShowImport(false); window.location.reload(); }}
        />
      )}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: "flex",
    height: "calc(100vh - 113px)", // minus topBar + tabBar
    overflow: "hidden",
  },
  conversation: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
  },
  thread: {
    flex: 1,
    overflowY: "auto",
    padding: "24px 20px",
    display: "flex",
    flexDirection: "column",
    gap: "12px",
  },
  bubble: {
    maxWidth: "75%",
    padding: "12px 16px",
    borderRadius: "var(--radius)",
    lineHeight: 1.55,
    fontSize: "15px",
  },
  userBubble: {
    alignSelf: "flex-end",
    background: "var(--ink)",
    color: "#fff",
    borderBottomRightRadius: "4px",
  },
  assistantBubble: {
    alignSelf: "flex-start",
    background: "var(--tint)",
    color: "var(--ink)",
    borderBottomLeftRadius: "4px",
  },
  assistantText: {
    fontSize: "16px",
    lineHeight: 1.6,
  },
  chipRow: {
    alignSelf: "flex-start",
  },
  composer: {
    display: "flex",
    gap: "8px",
    padding: "12px 16px",
    borderTop: "1px solid var(--rule)",
    background: "var(--panel)",
  },
  iconBtn: {
    background: "none",
    border: "1px solid var(--rule)",
    borderRadius: "var(--radius-sm)",
    padding: "8px 10px",
    fontSize: "18px",
    cursor: "pointer",
    lineHeight: 1,
    color: "var(--ink-soft)",
    flexShrink: 0,
  },
  composerInput: {
    flex: 1,
    border: "1px solid var(--rule)",
    borderRadius: "var(--radius-sm)",
    padding: "10px 14px",
    fontSize: "15px",
    background: "var(--paper)",
    color: "var(--ink)",
    outline: "none",
  },
  sendBtn: {
    padding: "10px 20px",
    background: "var(--ink)",
    color: "#fff",
    border: "none",
    borderRadius: "var(--radius-sm)",
    fontWeight: 600,
    fontSize: "14px",
    cursor: "pointer",
  },
  railWrapper: {
    display: "flex",
  },
};
