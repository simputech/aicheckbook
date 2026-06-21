import { createClient } from "@/lib/supabase/server";
import { ChatScreen } from "@/components/ChatScreen";
import { balanceSummary } from "@/lib/ledger";
import type { LedgerAccount, LedgerTx } from "@/lib/ledger";

export default async function HomePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: accounts } = await supabase
    .from("accounts")
    .select("*")
    .order("created_at", { ascending: true })
    .limit(10);

  const firstAccount = accounts?.[0];
  if (!firstAccount) {
    return (
      <div style={{ padding: "40px", textAlign: "center", fontFamily: "var(--font-serif)", fontSize: "18px", color: "var(--ink-soft)" }}>
        Setting up your account…
      </div>
    );
  }

  const { data: txRows } = await supabase
    .from("transactions")
    .select("id, amount, direction, status, date, payee")
    .eq("account_id", firstAccount.id)
    .order("date", { ascending: false })
    .limit(500);

  const ledgerAccount: LedgerAccount = { opening_balance: firstAccount.opening_balance };
  const ledgerTxs: LedgerTx[] = (txRows ?? []).map((t) => ({
    id: t.id,
    amount: Math.abs(t.amount),
    direction: t.direction,
    status: t.status,
    date: t.date,
  }));

  const summary = balanceSummary(ledgerAccount, ledgerTxs);
  const recentTxs = (txRows ?? []).slice(0, 12).map((t) => ({
    id: t.id,
    date: t.date,
    payee: t.payee,
    amount: Math.abs(t.amount),
    direction: t.direction as "in" | "out",
    status: t.status as "cleared" | "pending",
  }));

  return (
    <ChatScreen
      accountId={firstAccount.id}
      initialSummary={summary}
      recentTxs={recentTxs}
    />
  );
}
