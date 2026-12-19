import { desc, eq } from "drizzle-orm";
import type { DB } from "./db";
import { alerts } from "./schema";
import { loadTxns } from "./ingest";
import { buildDashboard, type AlertRow } from "./engine";
import type { AlertDetail } from "./anomalies";
import type { AlertStatus, AlertType, Category } from "./types";

export type { AlertRow } from "./engine";

export function getDashboard(db: DB, userId: number, requestedMonth?: string) {
  const txns = loadTxns(db, userId);
  const rows: AlertRow[] = db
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
    }));
  return buildDashboard(txns, rows, requestedMonth);
}
