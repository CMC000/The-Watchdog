import { desc, eq } from "drizzle-orm";
import type { DB } from "./db";
import { alerts } from "./schema";
import { loadTxns } from "./ingest";
import { monthlyByCategory } from "./anomalies";
import type { AlertDetail } from "./anomalies";
import type { AlertStatus, AlertType, Category } from "./types";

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
}

const TYPE_ORDER: Record<AlertType, number> = { spike: 0, duplicate: 1, new_recurring: 2 };

export function getDashboard(db: DB, userId: number, requestedMonth?: string) {
  const txns = loadTxns(db, userId);
  const chart = monthlyByCategory(txns);
  const months = chart.map((r) => r.month);
  const month = requestedMonth && months.includes(requestedMonth) ? requestedMonth : months[months.length - 1];
  const prevMonth = months[months.indexOf(month) - 1];

  const saasTotal = (m?: string) =>
    m ? txns.filter((t) => t.month === m && t.category !== "Other").reduce((a, t) => a + t.amountCents, 0) : 0;
  const allSpend = (m?: string) => (m ? txns.filter((t) => t.month === m).reduce((a, t) => a + t.amountCents, 0) : 0);

  const allAlerts: AlertRow[] = db
    .select()
    .from(alerts)
    .where(eq(alerts.userId, userId))
    .orderBy(desc(alerts.month), desc(alerts.wasteCents))
    .all()
    .map((a) => ({
      id: a.id,
      type: a.type as AlertType,
      vendor: a.vendor,
      category: a.category as Category,
      month: a.month,
      amountCents: a.amountCents,
      wasteCents: a.wasteCents,
      status: a.status as AlertStatus,
      detail: JSON.parse(a.detail) as AlertDetail,
    }))
    .sort((a, b) => b.month.localeCompare(a.month) || TYPE_ORDER[a.type] - TYPE_ORDER[b.type] || b.wasteCents - a.wasteCents);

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
