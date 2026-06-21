import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { detectFormat } from "@/lib/import/detect";
import { parseOFX } from "@/lib/import/ofx";
import { parseCsvRows, applyColumnMap } from "@/lib/import/csv";
import { aiMapColumns } from "@/lib/import/ai-map";
import { deduplicate } from "@/lib/import/dedup";
import type { RawTransaction } from "@/lib/import/ofx";

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const formData = await req.formData();
  const file = formData.get("file") as File | null;
  const accountId = formData.get("accountId") as string | null;

  if (!file || !accountId) {
    return NextResponse.json({ error: "file and accountId required" }, { status: 400 });
  }

  const content = await file.text();
  const format = detectFormat(file.name, content);

  if (format === "unknown") {
    return NextResponse.json({ error: "Unsupported file format. Use OFX, QFX, or CSV." }, { status: 400 });
  }

  // Parse into raw transactions
  let raw: RawTransaction[] = [];
  let columnMap: Record<string, string> | null = null;

  if (format === "ofx" || format === "qfx") {
    raw = parseOFX(content);
  } else {
    // CSV — parse rows, AI-map columns
    const rows = parseCsvRows(content);
    if (rows.length === 0) {
      return NextResponse.json({ error: "CSV appears empty." }, { status: 400 });
    }
    const headers = Object.keys(rows[0]);
    const sampleRows = rows.slice(0, 3).map((r) => Object.values(r));
    const map = await aiMapColumns(headers, sampleRows);
    columnMap = map as unknown as Record<string, string>;
    raw = applyColumnMap(rows, map);
  }

  if (raw.length === 0) {
    return NextResponse.json({ error: "No transactions found in file." }, { status: 400 });
  }

  // Load existing transactions for dedup
  const { data: existingRows } = await supabase
    .from("transactions")
    .select("fitid, date, amount, payee")
    .eq("account_id", accountId)
    .limit(2000);

  const existing = (existingRows ?? []).map((r) => ({
    fitid: r.fitid,
    date: r.date,
    amount: Math.abs(r.amount),
    payee: r.payee,
  }));

  const { fresh, duplicates } = deduplicate(raw, existing);

  // Shape raw → preview rows (don't commit yet)
  const preview = fresh.map((tx) => ({
    date: tx.date,
    payee: tx.payee,
    amount: Math.abs(tx.amount),
    direction: tx.amount >= 0 ? ("in" as const) : ("out" as const),
    memo: tx.memo,
    fitid: tx.fitid,
  }));

  return NextResponse.json({
    format,
    preview,
    duplicateCount: duplicates.length,
    totalCount: raw.length,
    columnMap,
  });
}

/** Commit a previewed import batch. */
export async function PUT(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { accountId, transactions, filename, format } = await req.json();
  if (!accountId || !transactions?.length) {
    return NextResponse.json({ error: "accountId and transactions required" }, { status: 400 });
  }

  // Create import batch record
  const { data: batch, error: batchErr } = await supabase
    .from("import_batches")
    .insert({
      user_id: user.id,
      account_id: accountId,
      filename: filename ?? "import",
      format: format ?? "unknown",
      row_count: transactions.length,
      status: "pending",
    })
    .select()
    .single();

  if (batchErr || !batch) {
    return NextResponse.json({ error: "Failed to create import batch" }, { status: 500 });
  }

  // Insert all transactions
  const rows = transactions.map((tx: {
    date: string; payee: string; amount: number;
    direction: "in" | "out"; memo?: string; fitid?: string;
  }) => ({
    user_id: user.id,
    account_id: accountId,
    import_batch_id: batch.id,
    date: tx.date,
    payee: tx.payee,
    amount: tx.amount,
    direction: tx.direction,
    status: "pending",
    memo: tx.memo ?? null,
    fitid: tx.fitid ?? null,
  }));

  const { error: insertErr } = await supabase.from("transactions").insert(rows);
  if (insertErr) {
    await supabase.from("import_batches").update({ status: "rolled_back" }).eq("id", batch.id);
    return NextResponse.json({ error: insertErr.message }, { status: 500 });
  }

  await supabase.from("import_batches").update({
    status: "committed",
    row_count: rows.length,
  }).eq("id", batch.id);

  return NextResponse.json({ batchId: batch.id, committed: rows.length });
}
