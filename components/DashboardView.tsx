"use client";
/**
 * The three dashboard panels, wired together: picking an alert opens its transactions and
 * highlights its category in the chart, and the KPI link opens every open alert.
 * Shared by the server app and the GitHub Pages demo.
 */
import { useEffect, useRef, useState } from "react";
import type { AlertRow, buildDashboard } from "@/lib/engine";
import type { AlertStatus } from "@/lib/types";
import KpiCards from "@/components/KpiCards";
import SpendChart, { type ChartHighlight } from "@/components/SpendChart";
import AlertsTable, { type AlertScope } from "@/components/AlertsTable";

type Dashboard = ReturnType<typeof buildDashboard>;

export default function DashboardView({
  data,
  monthLabel,
  onStatusChange,
}: {
  data: Dashboard;
  monthLabel: string;
  onStatusChange?: (id: number, status: AlertStatus) => Promise<boolean>;
}) {
  const [scope, setScope] = useState<AlertScope>("month");
  const [selected, setSelected] = useState<AlertRow | null>(null);
  const alertsRef = useRef<HTMLDivElement>(null);

  // A new month or a new data set closes whatever was open.
  useEffect(() => {
    setSelected(null);
  }, [data.month, data.txnCount]);

  const highlight: ChartHighlight | null = selected
    ? { month: selected.month, category: selected.category, vendor: selected.vendor }
    : null;

  function showAll() {
    setScope("all");
    alertsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="space-y-6">
      <KpiCards monthLabel={monthLabel} {...data.kpis} onShowAll={showAll} />
      <SpendChart data={data.chart} selectedMonth={data.month} highlight={highlight} onClearHighlight={() => setSelected(null)} />
      <div ref={alertsRef} className="scroll-mt-20">
        <AlertsTable
          alerts={data.alerts}
          month={data.month}
          onStatusChange={onStatusChange}
          scope={scope}
          onScopeChange={setScope}
          selectedId={selected?.id ?? null}
          onSelect={setSelected}
        />
      </div>
    </div>
  );
}
