import { describe, expect, it } from "vitest";
import { detectFormat } from "@/lib/import/detect";
import { parseOFX } from "@/lib/import/ofx";
import { parseCsvRows, applyColumnMap } from "@/lib/import/csv";
import { deduplicate } from "@/lib/import/dedup";

// ─── detectFormat ────────────────────────────────────────────────────────────
describe("detectFormat", () => {
  it("detects OFX by extension", () => {
    expect(detectFormat("bank.ofx", "")).toBe("ofx");
  });
  it("detects QFX by extension", () => {
    expect(detectFormat("export.qfx", "")).toBe("qfx");
  });
  it("detects CSV by extension", () => {
    expect(detectFormat("transactions.csv", "")).toBe("csv");
  });
  it("sniffs OFX from content", () => {
    expect(detectFormat("file.txt", "<OFX><STMTTRN></STMTTRN></OFX>")).toBe("ofx");
  });
  it("sniffs CSV from content", () => {
    expect(detectFormat("file.txt", "Date,Payee,Amount\n2026-01-01,Target,50")).toBe("csv");
  });
  it("returns unknown for unrecognised content", () => {
    expect(detectFormat("file.txt", "nothing useful here")).toBe("unknown");
  });
});

// ─── parseOFX ────────────────────────────────────────────────────────────────
const sampleOFX = `
OFXHEADER:100
<OFX>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20260115
<TRNAMT>-42.50
<FITID>20260115001
<NAME>Whole Foods
<MEMO>Grocery run
</STMTTRN>
<STMTTRN>
<TRNTYPE>CREDIT
<DTPOSTED>20260116
<TRNAMT>1000.00
<FITID>20260116001
<NAME>Employer Direct
</STMTTRN>
</OFX>`;

describe("parseOFX", () => {
  it("parses multiple transactions", () => {
    const txs = parseOFX(sampleOFX);
    expect(txs).toHaveLength(2);
  });
  it("parses date correctly", () => {
    const txs = parseOFX(sampleOFX);
    expect(txs[0].date).toBe("2026-01-15");
  });
  it("preserves signed amounts", () => {
    const txs = parseOFX(sampleOFX);
    expect(txs[0].amount).toBe(-42.5);
    expect(txs[1].amount).toBe(1000);
  });
  it("captures FITID", () => {
    const txs = parseOFX(sampleOFX);
    expect(txs[0].fitid).toBe("20260115001");
  });
  it("captures payee", () => {
    const txs = parseOFX(sampleOFX);
    expect(txs[0].payee).toBe("Whole Foods");
  });
});

// ─── CSV parsing ─────────────────────────────────────────────────────────────
const csvContent = `Date,Description,Amount
01/15/2026,Starbucks,-5.25
01/16/2026,Paycheck,1000.00
01/17/2026,"Whole Foods, Market",-87.43`;

describe("parseCsvRows", () => {
  it("parses header and rows", () => {
    const rows = parseCsvRows(csvContent);
    expect(rows).toHaveLength(3);
  });
  it("handles quoted fields with commas", () => {
    const rows = parseCsvRows(csvContent);
    expect(rows[2]["Description"]).toBe("Whole Foods, Market");
  });
});

describe("applyColumnMap", () => {
  it("converts rows to RawTransaction using single amount column", () => {
    const rows = parseCsvRows(csvContent);
    const txs = applyColumnMap(rows, { date: "Date", payee: "Description", amount: "Amount" });
    expect(txs).toHaveLength(3);
    expect(txs[0].amount).toBe(-5.25);
    expect(txs[0].payee).toBe("Starbucks");
    expect(txs[0].date).toBe("2026-01-15");
  });
});

const csvDebitCredit = `Date,Payee,Debit,Credit
2026-01-10,Amazon,39.99,
2026-01-12,Employer,,2500.00`;

describe("applyColumnMap with debit/credit columns", () => {
  it("computes signed amount from separate columns", () => {
    const rows = parseCsvRows(csvDebitCredit);
    const txs = applyColumnMap(rows, { date: "Date", payee: "Payee", debit: "Debit", credit: "Credit" });
    expect(txs[0].amount).toBeCloseTo(-39.99);
    expect(txs[1].amount).toBeCloseTo(2500);
  });
});

// ─── deduplicate ─────────────────────────────────────────────────────────────
describe("deduplicate", () => {
  it("deduplicates by FITID", () => {
    const incoming = [
      { fitid: "abc123", date: "2026-01-15", amount: -42.5, payee: "Whole Foods" },
    ];
    const existing = [{ fitid: "abc123", date: "2026-01-15", amount: 42.5, payee: "Whole Foods" }];
    const { fresh, duplicates } = deduplicate(incoming, existing);
    expect(fresh).toHaveLength(0);
    expect(duplicates).toHaveLength(1);
  });

  it("deduplicates by fuzzy match (amount + date + payee prefix)", () => {
    const incoming = [
      { date: "2026-01-15", amount: -42.5, payee: "Whole Foods Market" },
    ];
    const existing = [{ date: "2026-01-16", amount: 42.5, payee: "Whole F" }]; // 1 day diff, same prefix
    const { fresh, duplicates } = deduplicate(incoming, existing);
    expect(duplicates).toHaveLength(1);
  });

  it("passes through genuinely new transactions", () => {
    const incoming = [
      { date: "2026-01-20", amount: -99, payee: "Target" },
    ];
    const existing = [{ date: "2026-01-15", amount: 42.5, payee: "Whole Foods" }];
    const { fresh, duplicates } = deduplicate(incoming, existing);
    expect(fresh).toHaveLength(1);
    expect(duplicates).toHaveLength(0);
  });

  it("does not fuzzy-match on amount alone when payee differs", () => {
    const incoming = [{ date: "2026-01-15", amount: -50, payee: "Amazon" }];
    const existing = [{ date: "2026-01-15", amount: 50, payee: "Target" }];
    const { fresh } = deduplicate(incoming, existing);
    expect(fresh).toHaveLength(1);
  });
});
