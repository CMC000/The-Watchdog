/** All money is stored and computed as integer cents to keep the math exact. */

export function parseAmountToCents(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  let s = String(raw).trim();
  if (s === "") return null;
  let negative = false;
  if (/^\(.*\)$/.test(s)) {
    negative = true;
    s = s.slice(1, -1);
  }
  // Strip currency symbols/codes, thousands separators and whitespace.
  s = s.replace(/[A-Za-z$€£¥,\s]/g, "");
  if (s.startsWith("-")) {
    negative = !negative;
    s = s.slice(1);
  } else if (s.endsWith("-")) {
    negative = !negative;
    s = s.slice(0, -1);
  }
  if (!/^\d+(\.\d+)?$|^\.\d+$/.test(s)) return null;
  const [whole, frac = ""] = s.split(".");
  const cents = Number(whole || "0") * 100 + Number((frac + "00").slice(0, 2)) + (Number(frac[2] ?? 0) >= 5 ? 1 : 0);
  return negative ? -cents : cents;
}

export function formatUSD(cents: number, opts: { compact?: boolean } = {}): string {
  if (cents === 0) return "$0";
  const dollars = cents / 100;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: opts.compact || Math.abs(dollars) >= 100 ? 0 : 2,
    minimumFractionDigits: opts.compact || Math.abs(dollars) >= 100 ? 0 : 2,
  }).format(dollars);
}

export const dollars = (d: number) => Math.round(d * 100);
