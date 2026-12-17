import { getDb } from "@/lib/db";
import { getDashboard } from "@/lib/queries";
import { llmEnabled } from "@/lib/llm";
import { monthLabel } from "@/lib/format";
import Toolbar from "@/components/Toolbar";
import KpiCards from "@/components/KpiCards";
import SpendChart from "@/components/SpendChart";
import AlertsTable from "@/components/AlertsTable";
import MonthSelect from "@/components/MonthSelect";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const { month: requested } = await searchParams;
  const data = getDashboard(getDb(), requested);
  const empty = data.txnCount === 0;

  return (
    <main className="mx-auto max-w-7xl px-6 py-8 space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            SpendWatch <span className="text-sm font-normal text-neutral-500">v0.1</span>
          </h1>
          <p className="text-sm text-neutral-600">SaaS sprawl, duplicate tools and runaway AI/cloud spend from card exports.</p>
        </div>
        {!empty && <MonthSelect months={data.months} value={data.month} />}
      </header>

      <Toolbar llmEnabled={llmEnabled()} hasData={!empty} />

      {empty ? (
        <section className="rounded-xl border border-dashed border-neutral-300 bg-white p-12 text-center">
          <h2 className="text-lg font-medium">No transactions yet</h2>
          <p className="mt-1 text-sm text-neutral-600">
            Drop a Brex, Ramp, Stripe or bank CSV above, or click <strong>Load Demo Data</strong> to explore 6 months of sample spend.
          </p>
        </section>
      ) : (
        <>
          <KpiCards kpis={data.kpis} monthLabel={monthLabel(data.month, "long")} />
          <SpendChart data={data.chart} selectedMonth={data.month} />
          <AlertsTable alerts={data.alerts} month={data.month} />
        </>
      )}
    </main>
  );
}
