import { getDb } from "@/lib/db";
import { getDashboard } from "@/lib/queries";
import { llmEnabled } from "@/lib/llm";
import { monthLabel } from "@/lib/format";
import Toolbar from "@/components/Toolbar";
import KpiCards from "@/components/KpiCards";
import SpendChart from "@/components/SpendChart";
import AlertsTable from "@/components/AlertsTable";
import MonthSelect from "@/components/MonthSelect";
import UserMenu from "@/components/UserMenu";
import { requirePageUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ month?: string; welcome?: string }> }) {
  const user = await requirePageUser({ verified: true });
  const { month: requested, welcome } = await searchParams;
  const data = getDashboard(getDb(), user.id, requested);
  const empty = data.txnCount === 0;

  return (
    <main className="mx-auto max-w-7xl px-6 py-8 space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            SpendWatch <span className="text-sm font-normal text-neutral-500">v0.2</span>
          </h1>
          <p className="text-sm text-neutral-600">SaaS sprawl, duplicate tools and runaway AI/cloud spend from card exports.</p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          {!empty && <MonthSelect months={data.months} value={data.month} />}
          <UserMenu email={user.email} cardBrand={user.cardBrand} cardLast4={user.cardLast4} />
        </div>
      </header>

      {welcome && (
        <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900" role="status">
          Card verified. You won&apos;t be charged. Load the demo data or drop in your own card exports to get started.
        </p>
      )}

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
