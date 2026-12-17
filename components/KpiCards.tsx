import { formatUSD } from "@/lib/money";

interface Kpis {
  saasSpendCents: number;
  prevSaasSpendCents: number;
  allSpendCents: number;
  flaggedWasteCents: number;
  cancelWasteCents: number;
  activeAlerts: number;
  allTimeActiveAlerts: number;
}

export default function KpiCards({ kpis, monthLabel }: { kpis: Kpis; monthLabel: string }) {
  const delta = kpis.prevSaasSpendCents ? (kpis.saasSpendCents - kpis.prevSaasSpendCents) / kpis.prevSaasSpendCents : null;
  return (
    <section className="grid gap-4 sm:grid-cols-3" aria-label="Key metrics">
      <Card
        label="Total monthly SaaS/AI spend"
        value={formatUSD(kpis.saasSpendCents)}
        sub={
          <>
            {monthLabel}
            {delta !== null && (
              <span className="ml-2 text-neutral-700">
                {delta >= 0 ? "▲" : "▼"} {Math.abs(delta * 100).toFixed(1)}% vs prior month
              </span>
            )}
          </>
        }
      />
      <Card
        label="Total flagged waste"
        value={formatUSD(kpis.flaggedWasteCents)}
        sub={<>Open + marked for cancellation · {formatUSD(kpis.cancelWasteCents)} queued to cancel</>}
      />
      <Card
        label="Active alerts"
        value={String(kpis.activeAlerts)}
        sub={<>In {monthLabel} · {kpis.allTimeActiveAlerts} open across all months</>}
      />
    </section>
  );
}

function Card({ label, value, sub }: { label: string; value: string; sub: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-5 shadow-sm">
      <div className="text-sm text-neutral-600">{label}</div>
      <div className="mt-1 text-3xl font-semibold tabular-nums tracking-tight">{value}</div>
      <div className="mt-1 text-xs text-neutral-500">{sub}</div>
    </div>
  );
}
