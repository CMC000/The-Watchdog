import Papa from "papaparse";
import { parseAmountToCents } from "./money";

export interface ColumnMapping {
  date: string;
  merchant: string;
  amount?: string;
  debit?: string;
  credit?: string;
  cardholder?: string;
}

export interface ParsedRow {
  date: string; // YYYY-MM-DD
  rawMerchant: string;
  amountCents: number; // positive = charge
  cardholder: string;
}

export interface ParseResult {
  mapping: ColumnMapping;
  headers: string[];
  rows: ParsedRow[];
  creditsSkipped: number;
  rejected: { line: number; reason: string }[];
}

export class CsvMappingError extends Error {
  constructor(message: string, public headers: string[]) {
    super(message);
  }
}

const norm = (h: string) => h.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

// Aliases in priority order (first match wins). Compared against norm(header).
const ALIASES = {
  date: ["date", "transaction date", "trans date", "posted date", "post date", "purchase date", "created", "created utc", "created at", "settled date", "clearing date", "date time"],
  merchant: ["merchant", "merchant name", "merchant descriptor", "statement descriptor", "description", "payee", "vendor", "counterparty", "name"],
  amount: ["amount", "amount usd", "usd amount", "billing amount", "transaction amount", "original amount", "total", "converted amount", "amount in usd"],
  debit: ["debit", "debit amount", "withdrawal", "withdrawals"],
  credit: ["credit", "credit amount", "deposit", "deposits"],
  cardholder: ["cardholder", "card holder", "cardholder name", "card holder name", "user", "user name", "employee", "employee name", "card member", "cardmember", "spender", "owner", "name on card", "card owner", "customer email", "user email"],
} as const;

export function detectMapping(headers: string[]): ColumnMapping {
  const normed = headers.map((h) => ({ raw: h, n: norm(h) }));
  const used = new Set<string>();
  const pick = (aliases: readonly string[]): string | undefined => {
    for (const a of aliases) {
      const hit = normed.find((h) => h.n === a && !used.has(h.raw));
      if (hit) {
        used.add(hit.raw);
        return hit.raw;
      }
    }
    return undefined;
  };
  // Cardholder first so a "Name on card" column is not grabbed as merchant "name".
  const cardholder = pick(ALIASES.cardholder);
  const date = pick(ALIASES.date);
  const merchant = pick(ALIASES.merchant);
  const amount = pick(ALIASES.amount);
  const debit = amount ? undefined : pick(ALIASES.debit);
  const credit = amount ? undefined : pick(ALIASES.credit);

  const missing: string[] = [];
  if (!date) missing.push("Date");
  if (!merchant) missing.push("Merchant");
  if (!amount && !debit) missing.push("Amount");
  if (missing.length) {
    throw new CsvMappingError(`Could not find column(s): ${missing.join(", ")}`, headers);
  }
  return { date: date!, merchant: merchant!, amount, debit, credit, cardholder };
}

const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const pad = (n: number) => String(n).padStart(2, "0");

/** Normalizes common bank/card export date formats to YYYY-MM-DD. US M/D/Y order is assumed for slash dates. */
export function parseDate(raw: string): string | null {
  const s = raw.trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); // ISO, ISO datetime
  if (m) return valid(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})/);
  if (m) return valid(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/); // M/D/YY(YY)
  if (m) {
    let y = +m[3];
    if (y < 100) y += 2000;
    return valid(y, +m[1], +m[2]);
  }
  m = s.match(/^(\d{1,2})[ -]([A-Za-z]{3})[A-Za-z]*[ -,]+(\d{4})/); // 05 Jan 2026
  if (m && MONTHS[m[2].toLowerCase()]) return valid(+m[3], MONTHS[m[2].toLowerCase()], +m[1]);
  m = s.match(/^([A-Za-z]{3})[A-Za-z]*[ .]+(\d{1,2}),?\s+(\d{4})/); // Jan 5, 2026
  if (m && MONTHS[m[1].toLowerCase()]) return valid(+m[3], MONTHS[m[1].toLowerCase()], +m[2]);
  return null;
}

function valid(y: number, mo: number, d: number): string | null {
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 1990 || y > 2100) return null;
  return `${y}-${pad(mo)}-${pad(d)}`;
}

export function parseCsv(text: string): ParseResult {
  const parsed = Papa.parse<Record<string, string>>(text.replace(/^\uFEFF/, ""), {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => h.trim(),
  });
  const headers = (parsed.meta.fields ?? []).filter(Boolean);
  const mapping = detectMapping(headers);

  // Decide sign convention for a single Amount column: if most non-zero values are
  // negative, the export uses "charges are negative" (e.g. some bank exports) -> flip.
  let flip = false;
  if (mapping.amount) {
    let neg = 0, pos = 0;
    for (const r of parsed.data) {
      const c = parseAmountToCents(r[mapping.amount]);
      if (c === null || c === 0) continue;
      if (c < 0) neg++; else pos++;
    }
    flip = neg > pos;
  }

  const rows: ParsedRow[] = [];
  const rejected: ParseResult["rejected"] = [];
  let creditsSkipped = 0;

  parsed.data.forEach((r, i) => {
    const line = i + 2; // header is line 1
    const date = parseDate(r[mapping.date] ?? "");
    const rawMerchant = (r[mapping.merchant] ?? "").trim();
    let cents: number | null;
    if (mapping.amount) {
      cents = parseAmountToCents(r[mapping.amount]);
      if (cents !== null && flip) cents = -cents;
    } else {
      const debit = parseAmountToCents(r[mapping.debit!]) ?? 0;
      const credit = mapping.credit ? parseAmountToCents(r[mapping.credit]) ?? 0 : 0;
      cents = Math.abs(debit) - Math.abs(credit);
    }
    if (!date) return rejected.push({ line, reason: `Unparseable date "${r[mapping.date] ?? ""}"` });
    if (!rawMerchant) return rejected.push({ line, reason: "Empty merchant" });
    if (cents === null) return rejected.push({ line, reason: `Unparseable amount` });
    if (cents <= 0) {
      creditsSkipped++;
      return;
    }
    const cardholder = (mapping.cardholder ? r[mapping.cardholder] ?? "" : "").trim() || "Unknown";
    rows.push({ date, rawMerchant, amountCents: cents, cardholder });
  });

  return { mapping, headers, rows, creditsSkipped, rejected };
}
