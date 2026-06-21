import { createClient } from "@/lib/supabase/server";
import { RegisterTable } from "@/components/RegisterTable";
import { balanceSummary } from "@/lib/ledger";
import type { LedgerAccount, LedgerTx } from "@/lib/ledger";

export default async function RegisterPage() {
  const supabase = await createClient();

  const { data: accounts } = await supabase
    .from("accounts")
    .select("*")
    .order("created_at")
    .limit(10);

  const firstAccount = accounts?.[0];
  if (!firstAccount) {
    return <div style={{ padding: "40px" }}>No accounts found.</div>;
  }

  const { data: txRows } = await supabase
    .from("transactions")
    .select("id, date, payee, amount, direction, status, memo, category_id, created_at")
    .eq("account_id", firstAccount.id)
    .order("date", { ascending: false })
    .limit(200);

  const ledgerAccount: LedgerAccount = { opening_balance: firstAccount.opening_balance };
  const ledgerTxs: LedgerTx[] = (txRows ?? []).map((t) => ({
    id: t.id,
    amount: Math.abs(t.amount),
    direction: t.direction,
    status: t.status,
    date: t.date,
  }));

  const summary = balanceSummary(ledgerAccount, ledgerTxs);

  return (
    <RegisterTable
      accountId={firstAccount.id}
      transactions={txRows ?? []}
      summary={summary}
    />
  );
}
