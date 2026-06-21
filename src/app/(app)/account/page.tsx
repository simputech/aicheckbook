import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { currentMonth, getUsageTier } from "@/lib/ai/usage";
import { formatCurrency } from "@/lib/ledger";

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ upgraded?: string }>;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const params = await searchParams;
  const justUpgraded = params.upgraded === "1";

  const { data: userRow } = await supabase
    .from("users")
    .select("plan, plan_expires_at, stripe_customer_id")
    .eq("id", user.id)
    .single();

  const plan = userRow?.plan ?? "free";

  // Usage this month
  const month = currentMonth();
  const { data: usageRow } = await supabase
    .from("usage")
    .select("estimated_cost_usd, input_tokens, output_tokens")
    .eq("user_id", user.id)
    .eq("month", month)
    .single();

  const spentUsd = usageRow?.estimated_cost_usd ?? 0;
  const tier = getUsageTier(spentUsd);

  // Reset date: first of next month
  const now = new Date();
  const resetDate = new Date(now.getFullYear(), now.getMonth() + 1, 1).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
  });

  return (
    <div style={styles.shell}>
      <h1 style={styles.heading}>Your account</h1>

      {justUpgraded && (
        <div style={styles.successBanner}>
          Welcome to Pro. Enjoy unlimited AI coaching.
        </div>
      )}

      {/* Account details */}
      <div style={styles.card}>
        <div style={styles.row}>
          <span style={styles.label}>Email</span>
          <span style={styles.value}>{user.email}</span>
        </div>
        <div style={styles.row}>
          <span style={styles.label}>Plan</span>
          <span
            style={{
              ...styles.value,
              textTransform: "capitalize",
              color: plan === "pro" ? "var(--green)" : "var(--ink)",
            }}
          >
            {plan}
          </span>
        </div>
        {plan === "pro" && userRow?.plan_expires_at && (
          <div style={styles.row}>
            <span style={styles.label}>Renews</span>
            <span style={styles.value} className="mono">
              {new Date(userRow.plan_expires_at).toLocaleDateString("en-US", {
                month: "long",
                day: "numeric",
                year: "numeric",
              })}
            </span>
          </div>
        )}

        {/* Upgrade CTA */}
        {plan === "free" && (
          <div style={styles.upgradeRow}>
            <p style={styles.upgradeText}>
              Upgrade to Pro ($7.99/mo) for unlimited AI coaching, statement import, and weekly reviews.
            </p>
            <a href="/api/stripe/checkout" style={styles.primaryBtn}>
              Upgrade to Pro
            </a>
          </div>
        )}

        {/* Manage subscription */}
        {plan === "pro" && userRow?.stripe_customer_id && (
          <div style={styles.upgradeRow}>
            <a href="/api/stripe/portal" style={styles.secondaryBtn}>
              Manage subscription
            </a>
          </div>
        )}
      </div>

      {/* AI usage this month */}
      <div style={{ ...styles.card, marginTop: "16px" }}>
        <div style={styles.sectionHeader}>AI usage — {month}</div>
        <div style={styles.row}>
          <span style={styles.label}>Estimated cost</span>
          <span className="mono" style={{ ...styles.value, color: tier === "paused" ? "var(--red)" : "var(--ink)" }}>
            {formatCurrency(spentUsd)}
          </span>
        </div>
        <div style={styles.row}>
          <span style={styles.label}>Coaching status</span>
          <span
            style={{
              ...styles.value,
              color:
                tier === "paused"
                  ? "var(--red)"
                  : tier === "haiku_only"
                  ? "var(--ink-soft)"
                  : "var(--green)",
            }}
          >
            {tier === "paused"
              ? `Paused — resets ${resetDate}`
              : tier === "haiku_only"
              ? "Active (lite mode)"
              : "Active"}
          </span>
        </div>
        {tier === "paused" && (
          <div style={styles.pauseNote}>
            Your checkbook works normally — AI coaching resets on {resetDate}.
          </div>
        )}
      </div>

      <form action="/api/auth/signout" method="POST" style={{ marginTop: "24px" }}>
        <button type="submit" style={styles.signOutBtn}>
          Sign out
        </button>
      </form>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  shell: { padding: "24px 20px", maxWidth: "520px", margin: "0 auto" },
  heading: {
    fontFamily: "var(--font-serif)",
    fontSize: "24px",
    fontWeight: 600,
    marginBottom: "24px",
  },
  successBanner: {
    background: "var(--tint)",
    border: "1px solid var(--rule)",
    borderLeft: "4px solid var(--green)",
    borderRadius: "var(--radius-sm)",
    padding: "12px 16px",
    fontSize: "14px",
    color: "var(--green)",
    fontFamily: "var(--font-serif)",
    marginBottom: "20px",
  },
  card: {
    background: "var(--panel)",
    border: "1px solid var(--rule)",
    borderRadius: "var(--radius)",
    overflow: "hidden",
  },
  sectionHeader: {
    padding: "12px 18px",
    fontSize: "11px",
    fontWeight: 600,
    letterSpacing: "0.08em",
    textTransform: "uppercase",
    color: "var(--ink-soft)",
    borderBottom: "1px solid var(--rule)",
    background: "var(--tint)",
  },
  row: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "13px 18px",
    borderBottom: "1px solid var(--rule)",
  },
  label: { fontSize: "14px", color: "var(--ink-soft)" },
  value: { fontSize: "14px", fontWeight: 500 },
  upgradeRow: { padding: "18px 18px" },
  upgradeText: {
    fontSize: "14px",
    color: "var(--ink-soft)",
    marginBottom: "12px",
    lineHeight: 1.55,
  },
  primaryBtn: {
    display: "inline-block",
    padding: "10px 20px",
    background: "var(--ink)",
    color: "#fff",
    borderRadius: "var(--radius-sm)",
    textDecoration: "none",
    fontWeight: 600,
    fontSize: "14px",
  },
  secondaryBtn: {
    display: "inline-block",
    padding: "9px 18px",
    background: "none",
    border: "1px solid var(--rule)",
    borderRadius: "var(--radius-sm)",
    textDecoration: "none",
    fontWeight: 500,
    fontSize: "14px",
    color: "var(--ink)",
  },
  pauseNote: {
    padding: "12px 18px",
    fontSize: "13px",
    fontFamily: "var(--font-serif)",
    color: "var(--ink-soft)",
    fontStyle: "italic",
    lineHeight: 1.5,
  },
  signOutBtn: {
    background: "none",
    border: "1px solid var(--rule)",
    borderRadius: "var(--radius-sm)",
    padding: "10px 18px",
    fontSize: "14px",
    color: "var(--ink-soft)",
    cursor: "pointer",
  },
};
