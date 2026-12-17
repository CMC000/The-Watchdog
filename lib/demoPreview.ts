/**
 * Computes the landing page's product shot from the same demo generator and deterministic
 * engine the app uses, so the numbers on the marketing page are real. No database involved.
 */
import { generateDemoRows } from "./demo";
import { computeAlerts, monthlyByCategory, type ComputedAlert } from "./anomalies";
import { fallbackVendorName, matchVendorRule } from "./vendors";
import type { Category, Txn } from "./types";

export interface DemoPreview {
  month: string;
  chart: ReturnType<typeof monthlyByCategory>;
  saasSpendCents: number;
  prevSaasSpendCents: number;
  flaggedWasteCents: number;
  activeAlerts: number;
  alerts: ComputedAlert[]; // latest month, ordered spike → duplicate → new
  examples: { spike?: ComputedAlert; duplicate?: ComputedAlert; newRecurring?: ComputedAlert };
}

export function getDemoPreview(ref: Date = new Date()): DemoPreview {
  const txns: Txn[] = generateDemoRows(ref).map((r) => {
    const res = matchVendorRule(r.rawMerchant) ?? { vendor: fallbackVendorName(r.rawMerchant), category: "Other" as Category };
    return { ...r, month: r.date.slice(0, 7), vendor: res.vendor, category: res.category };
  });
  const chart = monthlyByCategory(txns);
  const month = chart[chart.length - 1].month;
  const prev = chart[chart.length - 2];
  const sum = (r: (typeof chart)[number]) => r.Cloud + r["AI/LLM"] + r.Productivity + r.DevTools;
  const all = computeAlerts(txns);
  const order = { spike: 0, duplicate: 1, new_recurring: 2 } as const;
  const latest = all.filter((a) => a.month === month).sort((a, b) => order[a.type] - order[b.type] || b.wasteCents - a.wasteCents);

  return {
    month,
    chart,
    saasSpendCents: sum(chart[chart.length - 1]),
    prevSaasSpendCents: prev ? sum(prev) : 0,
    flaggedWasteCents: latest.reduce((s, a) => s + a.wasteCents, 0),
    activeAlerts: latest.length,
    alerts: latest,
    examples: {
      spike: all.find((a) => a.type === "spike"),
      duplicate: [...all].reverse().find((a) => a.type === "duplicate" && a.vendor === "Figma"),
      newRecurring: all.find((a) => a.type === "new_recurring"),
    },
  };
}
