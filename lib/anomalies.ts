/**
 * Deterministic anomaly engine. Pure function: same transactions in -> same alerts out.
 * All amounts are integer cents. No LLM involvement.
 */
import type { AlertType, Category, Txn } from "./types";

// ---- Thresholds (single source of truth) ----
export const SPIKE_MOM_PCT = 25; // flag if month-over-month growth > 25%
export const SPIKE_ABS_OVER_AVG_CENTS = 500_00; // ...or > $500 above the prior 3-month rolling avg
export const SPIKE_ROLLING_MONTHS = 3;
/** Noise floor for the % rule only: ignore e.g. $10 -> $15 (+50%) changes. */
export const SPIKE_MIN_MOM_DELTA_CENTS = 50_00;
export const DUPLICATE_MIN_CARDHOLDERS = 2;
export const NEW_RECURRING_MIN_CENTS = 50_00; // first-seen vendor with > $50

export interface SpikeDetail {
  kind: "spike";
  prevCents: number;
  avgCents: number;
  momPct: number | null; // null when prev = 0
  triggeredBy: ("mom" | "avg")[];
}
export interface DuplicateDetail {
  kind: "duplicate";
  cardholders: { name: string; cents: number }[];
}
export interface NewRecurringDetail {
  kind: "new_recurring";
  firstDate: string;
  charges: number;
  cardholders: string[];
}
export type AlertDetail = SpikeDetail | DuplicateDetail | NewRecurringDetail;

export interface ComputedAlert {
  key: string; // type|vendor|month — stable identity used to persist status
  type: AlertType;
  vendor: string;
  category: Category;
  month: string;
  amountCents: number; // vendor spend in that month
  wasteCents: number; // estimated avoidable spend
  detail: AlertDetail;
}

export function monthOf(date: string): string {
  return date.slice(0, 7);
}

/** Inclusive list of YYYY-MM between two months. */
export function monthRange(first: string, last: string): string[] {
  const out: string[] = [];
  let [y, m] = first.split("-").map(Number);
  const [ly, lm] = last.split("-").map(Number);
  while (y < ly || (y === ly && m <= lm)) {
    out.push(`${y}-${String(m).padStart(2, "0")}`);
    m++;
    if (m > 12) { m = 1; y++; }
  }
  return out;
}

export const alertKey = (type: AlertType, vendor: string, month: string) => `${type}|${vendor}|${month}`;

export function computeAlerts(txns: Txn[]): ComputedAlert[] {
  if (txns.length === 0) return [];
  const allMonths = [...new Set(txns.map((t) => t.month))].sort();
  const months = monthRange(allMonths[0], allMonths[allMonths.length - 1]);
  const monthIdx = new Map(months.map((m, i) => [m, i]));

  const saas = txns.filter((t) => t.category !== "Other");

  // vendor -> per-month totals (dense), category, per-month cardholder totals, per-month txns
  type VendorAgg = {
    category: Category;
    series: number[];
    holders: Map<string, number>[];
    txns: Txn[][];
  };
  const vendors = new Map<string, VendorAgg>();
  for (const t of saas) {
    let v = vendors.get(t.vendor);
    if (!v) {
      v = {
        category: t.category,
        series: months.map(() => 0),
        holders: months.map(() => new Map()),
        txns: months.map(() => []),
      };
      vendors.set(t.vendor, v);
    }
    const i = monthIdx.get(t.month)!;
    v.series[i] += t.amountCents;
    v.holders[i].set(t.cardholder, (v.holders[i].get(t.cardholder) ?? 0) + t.amountCents);
    v.txns[i].push(t);
  }

  const alerts: ComputedAlert[] = [];

  for (const [vendor, v] of [...vendors.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const firstIdx = v.series.findIndex((c) => c > 0);

    for (let i = 0; i < months.length; i++) {
      const cur = v.series[i];
      if (cur <= 0) continue;
      const month = months[i];

      // ---- 1. Spike ----
      if (i > 0 && i > firstIdx) {
        const prev = v.series[i - 1];
        const window = v.series.slice(Math.max(0, i - SPIKE_ROLLING_MONTHS), i);
        const avg = Math.round(window.reduce((a, b) => a + b, 0) / window.length);
        const triggeredBy: SpikeDetail["triggeredBy"] = [];
        // integer-safe: cur > prev * 1.25  <=>  cur * 100 > prev * (100 + pct)
        if (prev > 0 && cur * 100 > prev * (100 + SPIKE_MOM_PCT) && cur - prev >= SPIKE_MIN_MOM_DELTA_CENTS) {
          triggeredBy.push("mom");
        }
        if (avg > 0 && cur - avg > SPIKE_ABS_OVER_AVG_CENTS) triggeredBy.push("avg");
        if (triggeredBy.length) {
          alerts.push({
            key: alertKey("spike", vendor, month),
            type: "spike",
            vendor,
            category: v.category,
            month,
            amountCents: cur,
            wasteCents: Math.max(0, cur - Math.max(prev, avg)),
            detail: {
              kind: "spike",
              prevCents: prev,
              avgCents: avg,
              momPct: prev > 0 ? Math.round(((cur - prev) / prev) * 1000) / 10 : null,
              triggeredBy,
            },
          });
        }
      }

      // ---- 2. Shadow / duplicate seats ----
      const holders = [...v.holders[i].entries()]
        .filter(([name]) => name !== "Unknown")
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
      if (holders.length >= DUPLICATE_MIN_CARDHOLDERS) {
        const holdersTotal = holders.reduce((a, [, c]) => a + c, 0);
        alerts.push({
          key: alertKey("duplicate", vendor, month),
          type: "duplicate",
          vendor,
          category: v.category,
          month,
          amountCents: cur,
          // Keep the largest payer's spend; everything else is potential consolidation waste.
          wasteCents: holdersTotal - holders[0][1],
          detail: { kind: "duplicate", cardholders: holders.map(([name, cents]) => ({ name, cents })) },
        });
      }

      // ---- 3. New recurring (first-ever appearance, not in the dataset's first month) ----
      if (i === firstIdx && i > 0 && cur > NEW_RECURRING_MIN_CENTS) {
        const ts = [...v.txns[i]].sort((a, b) => a.date.localeCompare(b.date));
        alerts.push({
          key: alertKey("new_recurring", vendor, month),
          type: "new_recurring",
          vendor,
          category: v.category,
          month,
          amountCents: cur,
          wasteCents: 0, // informational: needs review, not yet waste
          detail: {
            kind: "new_recurring",
            firstDate: ts[0].date,
            charges: ts.length,
            cardholders: [...new Set(ts.map((t) => t.cardholder))].sort(),
          },
        });
      }
    }
  }

  return alerts;
}

/** Monthly spend per category (SaaS categories only), dense over the data's month range. */
export function monthlyByCategory(txns: Txn[]) {
  if (txns.length === 0) return [];
  const allMonths = [...new Set(txns.map((t) => t.month))].sort();
  const months = monthRange(allMonths[0], allMonths[allMonths.length - 1]);
  const rows = months.map((month) => ({ month, Cloud: 0, "AI/LLM": 0, Productivity: 0, DevTools: 0 }));
  const idx = new Map(months.map((m, i) => [m, i]));
  for (const t of txns) {
    if (t.category === "Other") continue;
    rows[idx.get(t.month)!][t.category] += t.amountCents;
  }
  return rows;
}
