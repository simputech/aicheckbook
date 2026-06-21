import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@/lib/supabase/server";
import { HAIKU } from "@/lib/ai/models";

function getAnthropic() {
  return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
}

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const formData = await req.formData();
  const file = formData.get("file") as File | null;

  if (!file) return NextResponse.json({ error: "file required" }, { status: 400 });

  const mimeType = file.type || "image/jpeg";
  if (!mimeType.startsWith("image/")) {
    return NextResponse.json({ error: "Only image files are supported." }, { status: 400 });
  }

  // Upload to Supabase Storage
  const ext = file.name.split(".").pop() ?? "jpg";
  const storagePath = `receipts/${user.id}/${Date.now()}.${ext}`;
  const bytes = await file.arrayBuffer();

  const { error: uploadErr } = await supabase.storage
    .from("receipts")
    .upload(storagePath, bytes, { contentType: mimeType });

  if (uploadErr) {
    return NextResponse.json({ error: uploadErr.message }, { status: 500 });
  }

  // Get a signed URL (valid 1 hour) for reference
  const { data: signedData } = await supabase.storage
    .from("receipts")
    .createSignedUrl(storagePath, 3600);

  // Extract transaction info via Haiku vision
  const base64 = Buffer.from(bytes).toString("base64");
  const client = getAnthropic();

  const response = await client.messages.create({
    model: HAIKU,
    max_tokens: 512,
    system: [
      {
        type: "text",
        text: `Extract transaction details from this receipt image.
Return a JSON object with these fields:
- payee: string (merchant name)
- amount: number (total amount, positive)
- date: string (ISO YYYY-MM-DD, use today if not visible)
- memo: string (brief description, optional)

Return only valid JSON. If you cannot read the receipt, return {"error": "unreadable"}.`,
        cache_control: { type: "ephemeral" },
      },
    ],
    messages: [
      {
        role: "user",
        content: [
          {
            type: "image",
            source: {
              type: "base64",
              media_type: mimeType as "image/jpeg" | "image/png" | "image/gif" | "image/webp",
              data: base64,
            },
          },
          { type: "text", text: "Extract the transaction details from this receipt." },
        ],
      },
    ],
  });

  const textContent = response.content.find((c) => c.type === "text");
  if (!textContent || textContent.type !== "text") {
    return NextResponse.json({ error: "No response from vision model" }, { status: 500 });
  }

  let extracted: { payee?: string; amount?: number; date?: string; memo?: string; error?: string };
  try {
    const raw = textContent.text.match(/\{[\s\S]*\}/)?.[0];
    extracted = raw ? JSON.parse(raw) : { error: "parse_failed" };
  } catch {
    extracted = { error: "parse_failed" };
  }

  if (extracted.error) {
    return NextResponse.json({
      storagePath,
      signedUrl: signedData?.signedUrl,
      extracted: null,
      error: "Could not read receipt. You can enter the details manually.",
    });
  }

  const today = new Date().toISOString().slice(0, 10);

  return NextResponse.json({
    storagePath,
    signedUrl: signedData?.signedUrl,
    extracted: {
      payee: extracted.payee ?? "Unknown",
      amount: extracted.amount ?? 0,
      direction: "out" as const,
      date: extracted.date ?? today,
      memo: extracted.memo,
    },
  });
}
