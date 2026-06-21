export type ImportFormat = "ofx" | "qfx" | "csv" | "unknown";

export function detectFormat(filename: string, content: string): ImportFormat {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".ofx")) return "ofx";
  if (lower.endsWith(".qfx")) return "qfx";
  if (lower.endsWith(".csv")) return "csv";

  // Sniff content if extension is ambiguous
  const head = content.slice(0, 512);
  if (head.includes("<OFX>") || head.includes("OFXHEADER:")) return "ofx";
  if (head.includes("<QFX>")) return "qfx";

  // Rough CSV check: first line has commas and no XML-like angle brackets
  const firstLine = head.split("\n")[0] ?? "";
  if (firstLine.includes(",") && !firstLine.includes("<")) return "csv";

  return "unknown";
}
