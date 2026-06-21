export interface RawTransaction {
  fitid?: string;
  date: string;       // ISO YYYY-MM-DD
  amount: number;     // signed: positive = credit, negative = debit
  payee: string;
  memo?: string;
}

/**
 * Parse OFX/QFX (SGML or XML variant).
 * Handles both the legacy SGML (headerless tag soup) and the XML-wrapped variant.
 */
export function parseOFX(content: string): RawTransaction[] {
  const txs: RawTransaction[] = [];

  // Strip OFX header block (everything before <OFX> or <ofx>)
  const ofxStart = content.search(/<OFX>|<ofx>/i);
  const body = ofxStart >= 0 ? content.slice(ofxStart) : content;

  // Extract all <STMTTRN>…</STMTTRN> blocks (case-insensitive)
  const blockRegex = /<STMTTRN>([\s\S]*?)<\/STMTTRN>/gi;
  let match: RegExpExecArray | null;

  while ((match = blockRegex.exec(body)) !== null) {
    const block = match[1];
    const tx = parseTrxBlock(block);
    if (tx) txs.push(tx);
  }

  // Fallback: SGML-style (no closing tags, newline-delimited)
  if (txs.length === 0) {
    const sgmlBlocks = content.split(/<STMTTRN>/i).slice(1);
    for (const block of sgmlBlocks) {
      const tx = parseTrxBlock(block);
      if (tx) txs.push(tx);
    }
  }

  return txs;
}

function parseTrxBlock(block: string): RawTransaction | null {
  const get = (tag: string): string => {
    const m = new RegExp(`<${tag}>([^<\n\r]*)`, "i").exec(block);
    return m ? m[1].trim() : "";
  };

  const dateRaw = get("DTPOSTED") || get("DTUSER");
  const amountRaw = get("TRNAMT");
  const payee = get("NAME") || get("PAYEE") || get("MEMO") || "Unknown";
  const fitid = get("FITID");
  const memo = get("MEMO");

  if (!dateRaw || !amountRaw) return null;

  const date = parseOFXDate(dateRaw);
  const amount = parseFloat(amountRaw);
  if (isNaN(amount)) return null;

  return { fitid: fitid || undefined, date, amount, payee, memo: memo || undefined };
}

function parseOFXDate(raw: string): string {
  // OFX dates: YYYYMMDD or YYYYMMDDHHmmss[.xxx][timezone]
  const digits = raw.replace(/[^\d]/g, "").slice(0, 8);
  if (digits.length < 8) return new Date().toISOString().slice(0, 10);
  return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`;
}
