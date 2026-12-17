import type { Metadata } from "next";
import { getDb } from "@/lib/db";
import { getDashboard } from "@/lib/queries";
import { llmEnabled } from "@/lib/llm";
import { monthLabel } from "@/lib/format";
import { requirePageUser } from "@/lib/session";
import AppShell from "@/components/AppShell";
import Toolbar from "@/components/Toolbar";
import KpiCards from "@/components/KpiCards";
import SpendChart from "@/components/SpendChart";
import AlertsTable from "@/components/AlertsTable";
import MonthSelect from "@/components/MonthSelect";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Dashboard" };

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ month?: string; welcome?: string }> }) {
  const user = await requirePageUser({ verified: true });
  const { month: requested, welcome } = await searchParams;
  const data = getDashboard(getDb(), user.id, requested);
  const empty = data.txnCount === 0;
  const label = empty ? "" : monthLabel(data.month, "long");

  return (
    <AppShell user={user} actions={!empty && <MonthSelect months={data.months} value={data.month} />}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display text-[28px] sm:text-[32px]">{empty ? "Welcome to SpendWatch" : `Spend review, ${label}`}</h1>
          <p className="mt-1.5 text-[15px] text-ink-muted">
            {empty
              ? "Upload a card export or load the sample data to see your first report."
              : `${data.txnCount.toLocaleString("en-US")} transactions across ${data.months.length} months.`}
          </p>
        </div>
      </div>

      {welcome && (
        <p className="mt-6 flex items-center gap-2.5 rounded-[12px] border border-new/20 bg-new-tint px-4 py-3 text-[14px] text-[#0b5f57]" role="status">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="m3.5 8.5 3 3 6-7" />
          </svg>
          Card verified. You won&apos;t be charged.
        </p>
      )}

      <div className="mt-6">
        <Toolbar llmEnabled={llmEnabled()} hasData={!empty} />
      </div>

      {!empty && (
        <div className="mt-6 space-y-6">
          <KpiCards monthLabel={label} {...data.kpis} />
          <SpendChart data={data.chart} selectedMonth={data.month} />
          <AlertsTable alerts={data.alerts} month={data.month} />
        </div>
      )}
    </AppShell>
  );
}
