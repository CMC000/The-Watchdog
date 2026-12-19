/**
 * Browser-safe building blocks shared by the server app and the GitHub Pages demo.
 * No database, no Node APIs: everything here is plain, deterministic TypeScript.
 */
import type { ParsedRow } from "./csv";
import { monthlyByCategory, monthOf, type AlertDetail } from "./anomalies";
import { fallbackVendorName, matchVendorRule } from "./vendors";
import type { AlertStatus, AlertType, Category, Txn } from "./types";

export interface AlertRow {
  id: number;
  type: AlertType;
  vendor: string;
  category: Category;
  month: string;
  amountCents: number;
  wasteCents: number;
  status: AlertStatus;
  detail: AlertDetail;
  /** The card transactions behind the alert, filled in by buildDashboard. */
  evidence?: Evidence;
}

export interface EvidenceLine {
  date: string;
  rawMerchant: string;
  cardholder: string;
  amountCents: number;
}
export interface Evidence {
  lines: EvidenceLine[];
  /** All matching transactions, including any beyond the lines shown. */
  count: number;
}

/** Most rows shown under one alert; enough for any real vendor-month, bounded for huge exports. */
export const EVIDENCE_LIMIT = 50;

const TYPE_ORDER: Record<AlertType, number> = { spike: 0, duplicate: 1, new_recurring: 2 };

/** Rules-only merchant resolution: known vendors get their category, everything else is "Other". */
export function normalizeRows(rows: ParsedRow[]): Txn[] {
  return rows.map((r) => {
    const hit = matchVendorRule(r.rawMerchant);
    return {
      date: r.date,
      month: monthOf(r.date),
      rawMerchant: r.rawMerchant,
      vendor: hit?.vendor ?? fallbackVendorName(r.rawMerchant),
      category: hit?.category ?? "Other",
      amountCents: r.amountCents,
      cardholder: r.cardholder,
    };
  });
}

/**
 * Identity of a transaction for duplicate detection across uploads. Identical rows inside one file
 * are legitimate (two seats bought the same day), so the caller passes the row's occurrence count.
 */
export function dedupeKey(r: Pick<ParsedRow, "date" | "rawMerchant" | "amountCents" | "cardholder">, occurrence: number): string {
  return `${r.date}|${r.rawMerchant}|${r.amountCents}|${r.cardholder}|${occurrence}`;
}

/** Yields the dedupe key of every row, counting repeats within the batch. */
export function dedupeKeys(rows: ParsedRow[]): string[] {
  const seen = new Map<string, number>();
  return rows.map((r) => {
    const base = dedupeKey(r, 0);
    const occ = seen.get(base) ?? 0;
    seen.set(base, occ + 1);
    return dedupeKey(r, occ);
  });
}

export function sortAlerts<T extends Pick<AlertRow, "month" | "type" | "wasteCents">>(alerts: T[]): T[] {
  return [...alerts].sort(
    (a, b) => b.month.localeCompare(a.month) || TYPE_ORDER[a.type] - TYPE_ORDER[b.type] || b.wasteCents - a.wasteCents,
  );
}

/**
 * The transactions behind an alert: that vendor's charges in that month. Duplicate-seat evidence
 * is grouped by cardholder so each person's spend reads as a block; everything else is by date.
 */
export function alertEvidence(
  txns: Txn[],
  alert: Pick<AlertRow, "type" | "vendor" | "month">,
): Evidence {
  const rows = txns.filter((t) => t.vendor === alert.vendor && t.month === alert.month);
  rows.sort((a, b) =>
    alert.type === "duplicate"
      ? a.cardholder.localeCompare(b.cardholder) || a.date.localeCompare(b.date)
      : a.date.localeCompare(b.date) || a.cardholder.localeCompare(b.cardholder),
  );
  return {
    count: rows.length,
    lines: rows.slice(0, EVIDENCE_LIMIT).map((t) => ({
      date: t.date,
      rawMerchant: t.rawMerchant,
      cardholder: t.cardholder,
      amountCents: t.amountCents,
    })),
  };
}

/** Everything the dashboard shows, computed from transactions and alerts (with their saved statuses). */
export function buildDashboard(txns: Txn[], alerts: AlertRow[], requestedMonth?: string) {
  const chart = monthlyByCategory(txns);
  const months = chart.map((r) => r.month);
  const month = requestedMonth && months.includes(requestedMonth) ? requestedMonth : months[months.length - 1];
  const prevMonth = months[months.indexOf(month) - 1];

  const saasTotal = (m?: string) =>
    m ? txns.filter((t) => t.month === m && t.category !== "Other").reduce((a, t) => a + t.amountCents, 0) : 0;
  const allSpend = (m?: string) => (m ? txns.filter((t) => t.month === m).reduce((a, t) => a + t.amountCents, 0) : 0);

  const allAlerts = sortAlerts(alerts).map((a) => ({ ...a, evidence: alertEvidence(txns, a) }));
  const monthAlerts = allAlerts.filter((a) => a.month === month);
  const kpis = {
    saasSpendCents: saasTotal(month),
    prevSaasSpendCents: saasTotal(prevMonth),
    allSpendCents: allSpend(month),
    // Waste the user hasn't dismissed (open + marked for cancellation)
    flaggedWasteCents: monthAlerts.filter((a) => a.status !== "dismissed").reduce((s, a) => s + a.wasteCents, 0),
    cancelWasteCents: monthAlerts.filter((a) => a.status === "cancel").reduce((s, a) => s + a.wasteCents, 0),
    activeAlerts: monthAlerts.filter((a) => a.status === "open").length,
    allTimeActiveAlerts: allAlerts.filter((a) => a.status === "open").length,
  };

  return { month, months, chart, kpis, alerts: allAlerts, txnCount: txns.length };
}
