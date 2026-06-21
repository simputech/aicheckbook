import { createClient } from "@/lib/supabase/server";
import { InsightsScreen } from "@/components/InsightsScreen";

export default async function InsightsPage() {
  const supabase = await createClient();
  const { data: accounts } = await supabase
    .from("accounts").select("id").order("created_at").limit(1);
  const accountId = accounts?.[0]?.id;

  if (!accountId) {
    return (
      <div style={{ padding: "60px", textAlign: "center", fontFamily: "var(--font-serif)", fontSize: "18px", color: "var(--ink-soft)" }}>
        No account found. Add transactions first.
      </div>
    );
  }

  return <InsightsScreen accountId={accountId} />;
}
