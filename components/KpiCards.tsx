import { formatUSD } from "@/lib/money";

export interface KpiStripProps {
  monthLabel: string;
  saasSpendCents: number;
  prevSaasSpendCents: number;
  flaggedWasteCents: number;
  activeAlerts: number;
  /** Optional secondary lines (dashboard only). */
  cancelWasteCents?: number;
  allTimeActiveAlerts?: number;
  compact?: boolean;
  /** When given, "N open across all months" becomes a button that shows those alerts. */
  onShowAll?: () => void;
}

/** One panel, three columns split by hairlines. Flagged waste is the emphasised figure, red while there is any. */
export default function KpiCards(p: KpiStripProps) {
  const delta = p.prevSaasSpendCents ? (p.saasSpendCents - p.prevSaasSpendCents) / p.prevSaasSpendCents : null;
  const big = p.compact ? "text-[26px]" : "text-[34px]";
  const pad = p.compact ? "px-5 py-4" : "px-6 py-5";
  return (
    <section
      aria-label="Key metrics"
      className="grid divide-y divide-line rounded-[14px] border border-line bg-surface sm:grid-cols-3 sm:divide-x sm:divide-y-0"
    >
      <div className={pad}>
        <p className="text-[13px] text-ink-muted">SaaS and AI spend in {p.monthLabel}</p>
        <p className={`num mt-1.5 font-semibold tracking-[-0.02em] ${big}`}>{formatUSD(p.saasSpendCents, { compact: true })}</p>
        {delta !== null && (
          <p className="mt-1 text-[13px] text-ink-muted">
            <span className={delta >= 0 ? "text-spike" : "text-new"}>
              {delta >= 0 ? "Up" : "Down"} {Math.abs(delta * 100).toFixed(1)}%
            </span>{" "}
            on last month
          </p>
        )}
      </div>
      <div className={`${pad} relative`}>
        <p className="text-[13px] text-ink-muted">Flagged as likely waste</p>
        <p className={`num mt-1.5 font-semibold tracking-[-0.02em] ${p.flaggedWasteCents > 0 ? "text-spike" : ""} ${big}`}>
          {formatUSD(p.flaggedWasteCents, { compact: true })}
        </p>
        <p className="mt-1 text-[13px] text-ink-muted">
          {p.cancelWasteCents !== undefined && p.cancelWasteCents > 0
            ? `${formatUSD(p.cancelWasteCents, { compact: true })} marked for cancellation`
            : "Open and marked-for-cancellation alerts"}
        </p>
      </div>
      <div className={pad}>
        <p className="text-[13px] text-ink-muted">Alerts to review</p>
        <p className={`num mt-1.5 font-semibold tracking-[-0.02em] ${big}`}>{p.activeAlerts}</p>
        <p className="mt-1 text-[13px] text-ink-muted">
          {p.allTimeActiveAlerts === undefined ? (
            `In ${p.monthLabel}`
          ) : p.onShowAll && p.allTimeActiveAlerts > 0 ? (
            <button type="button" onClick={p.onShowAll} className="font-medium text-cobalt underline-offset-2 hover:text-cobalt-hover hover:underline">
              {p.allTimeActiveAlerts} open across all months
            </button>
          ) : (
            `${p.allTimeActiveAlerts} open across all months`
          )}
        </p>
      </div>
    </section>
  );
}
