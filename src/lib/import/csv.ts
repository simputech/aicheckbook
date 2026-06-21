import type { RawTransaction } from "./ofx";

export interface CsvColumnMap {
  date: string;
  payee: string;
  amount?: string;        // single signed amount column
  debit?: string;         // separate debit column
  credit?: string;        // separate credit column
  memo?: string;
  fitid?: string;
}

/** Parse raw CSV text into rows (array of objects keyed by header). */
export function parseCsvRows(content: string): Record<string, string>[] {
  const lines = content.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return [];

  const headers = splitCsvLine(lines[0]);
  const rows: Record<string, string>[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = splitCsvLine(lines[i]);
    if (values.length === 0 || values.every((v) => !v.trim())) continue;
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      row[h.trim()] = (values[idx] ?? "").trim();
    });
    rows.push(row);
  }

  return rows;
}

/** Apply a column map to parsed rows → RawTransaction[]. */
export function applyColumnMap(
  rows: Record<string, string>[],
  map: CsvColumnMap
): RawTransaction[] {
  const txs: RawTransaction[] = [];

  for (const row of rows) {
    const dateRaw = row[map.date];
    const payee = row[map.payee] || "Unknown";
    const memo = map.memo ? row[map.memo] : undefined;
    const fitid = map.fitid ? row[map.fitid] : undefined;

    if (!dateRaw) continue;
    const date = parseDateFlexible(dateRaw);

    let amount: number;
    if (map.amount) {
      const raw = row[map.amount]?.replace(/[$,\s]/g, "");
      amount = parseFloat(raw);
    } else if (map.debit !== undefined || map.credit !== undefined) {
      const debit = parseFloat((row[map.debit ?? ""] || "0").replace(/[$,\s]/g, "")) || 0;
      const credit = parseFloat((row[map.credit ?? ""] || "0").replace(/[$,\s]/g, "")) || 0;
      amount = credit - debit; // positive = credit/income
    } else {
      continue;
    }

    if (isNaN(amount)) continue;

    txs.push({ date, amount, payee, memo, fitid });
  }

  return txs;
}

/** Parse common date formats: MM/DD/YYYY, YYYY-MM-DD, MM-DD-YYYY, etc. */
function parseDateFlexible(raw: string): string {
  const clean = raw.trim();

  // ISO already
  if (/^\d{4}-\d{2}-\d{2}/.test(clean)) return clean.slice(0, 10);

  // MM/DD/YYYY or MM-DD-YYYY
  const mdy = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/.exec(clean);
  if (mdy) {
    const year = mdy[3].length === 2 ? `20${mdy[3]}` : mdy[3];
    return `${year}-${mdy[1].padStart(2, "0")}-${mdy[2].padStart(2, "0")}`;
  }

  // Fallback: try native Date parse
  const d = new Date(clean);
  if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10);

  return new Date().toISOString().slice(0, 10);
}

/** RFC 4180-compliant CSV line splitter (handles quoted fields). */
function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}
