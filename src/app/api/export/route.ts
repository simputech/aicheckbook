import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = req.nextUrl;
  const accountId = searchParams.get("accountId");
  const format = searchParams.get("format") ?? "csv";
  const dateFrom = searchParams.get("from");
  const dateTo = searchParams.get("to");

  if (!accountId) return NextResponse.json({ error: "accountId required" }, { status: 400 });

  let query = supabase
    .from("transactions")
    .select("date, payee, amount, direction, status, memo, category_id")
    .eq("account_id", accountId)
    .order("date", { ascending: false });

  if (dateFrom) query = query.gte("date", dateFrom);
  if (dateTo) query = query.lte("date", dateTo);

  const { data: rows, error } = await query.limit(5000);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  if (format === "csv") {
    const header = "Date,Payee,Out,In,Status,Memo";
    const lines = (rows ?? []).map((r) => {
      const out = r.direction === "out" ? r.amount.toFixed(2) : "";
      const inn = r.direction === "in" ? r.amount.toFixed(2) : "";
      const memo = (r.memo ?? "").replace(/"/g, '""');
      return `${r.date},"${r.payee}",${out},${inn},${r.status},"${memo}"`;
    });
    const csv = [header, ...lines].join("\n");

    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": `attachment; filename="transactions-${accountId.slice(0, 8)}.csv"`,
      },
    });
  }

  // Plain text "register" export (PDF generation requires a browser-side lib or third-party;
  // we return well-formatted plain text that the user can print-to-PDF)
  if (format === "txt") {
    const lines = [
      "AI CHECKBOOK — TRANSACTION REGISTER",
      `Account: ${accountId}`,
      `Exported: ${new Date().toISOString().slice(0, 10)}`,
      "",
      "DATE        PAYEE                              OUT          IN       STATUS",
      "─".repeat(72),
    ];
    for (const r of rows ?? []) {
      const out = r.direction === "out" ? `$${r.amount.toFixed(2)}` : "";
      const inn = r.direction === "in" ? `$${r.amount.toFixed(2)}` : "";
      lines.push(
        `${r.date}  ${r.payee.slice(0, 32).padEnd(32)}  ${out.padStart(10)}  ${inn.padStart(10)}  ${r.status}`
      );
    }
    const txt = lines.join("\n");
    return new NextResponse(txt, {
      headers: {
        "Content-Type": "text/plain",
        "Content-Disposition": `attachment; filename="register-${accountId.slice(0, 8)}.txt"`,
      },
    });
  }

  return NextResponse.json({ error: `Unknown format: ${format}` }, { status: 400 });
}
