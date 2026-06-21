"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${location.origin}/auth/callback` },
    });
    if (error) {
      setError(error.message);
    } else {
      setSent(true);
    }
    setLoading(false);
  }

  return (
    <div style={styles.shell}>
      <div style={styles.card}>
        <h1 style={styles.title}>AI Checkbook</h1>
        <p style={styles.sub}>Your calm, trustworthy digital register.</p>

        {sent ? (
          <p style={styles.confirm}>
            Check your email — a magic link is on its way.
          </p>
        ) : (
          <form onSubmit={handleSubmit} style={styles.form}>
            <label htmlFor="email" style={styles.label}>
              Email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="you@example.com"
              style={styles.input}
              autoComplete="email"
            />
            {error && <p style={styles.error}>{error}</p>}
            <button type="submit" disabled={loading} style={styles.btn}>
              {loading ? "Sending…" : "Send magic link"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  shell: {
    minHeight: "100vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "24px",
  },
  card: {
    background: "var(--panel)",
    border: "1px solid var(--rule)",
    borderRadius: "var(--radius)",
    padding: "40px 36px",
    width: "100%",
    maxWidth: "400px",
    boxShadow: "0 4px 24px rgba(22,37,43,0.08)",
  },
  title: {
    fontFamily: "var(--font-serif)",
    fontSize: "28px",
    fontWeight: 600,
    color: "var(--ink)",
    marginBottom: "6px",
  },
  sub: {
    color: "var(--ink-soft)",
    marginBottom: "32px",
    fontSize: "14px",
  },
  form: { display: "flex", flexDirection: "column", gap: "12px" },
  label: { fontSize: "13px", fontWeight: 500, color: "var(--ink)" },
  input: {
    border: "1px solid var(--rule)",
    borderRadius: "var(--radius-sm)",
    padding: "10px 14px",
    fontSize: "15px",
    color: "var(--ink)",
    background: "var(--paper)",
    outline: "none",
  },
  btn: {
    marginTop: "8px",
    padding: "11px 20px",
    background: "var(--ink)",
    color: "#fff",
    border: "none",
    borderRadius: "var(--radius-sm)",
    fontWeight: 600,
    fontSize: "15px",
    cursor: "pointer",
  },
  error: { color: "var(--red)", fontSize: "13px" },
  confirm: {
    color: "var(--green)",
    fontFamily: "var(--font-serif)",
    fontSize: "16px",
    lineHeight: 1.6,
  },
};
