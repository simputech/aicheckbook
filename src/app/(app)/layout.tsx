import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/AppShell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  // Load user's accounts
  const { data: accounts } = await supabase
    .from("accounts")
    .select("*")
    .order("created_at", { ascending: true });

  // If no accounts yet, create a default one
  let userAccounts = accounts ?? [];
  if (userAccounts.length === 0) {
    const { data: newAccount } = await supabase
      .from("accounts")
      .insert({ user_id: user.id, name: "Checking", type: "checking", opening_balance: 0 })
      .select()
      .single();
    if (newAccount) userAccounts = [newAccount];
  }

  // Detect brand-new users (no transactions at all)
  const { count } = await supabase
    .from("transactions")
    .select("id", { count: "exact", head: true });
  const isNew = (count ?? 0) === 0;

  return <AppShell user={user} accounts={userAccounts} isNew={isNew}>{children}</AppShell>;
}
