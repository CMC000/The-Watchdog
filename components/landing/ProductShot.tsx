import type { DemoPreview } from "@/lib/demoPreview";
import { CATEGORY_COLORS, monthLabel, alertReason } from "@/lib/format";
import { formatUSD } from "@/lib/money";
import KpiCards from "@/components/KpiCards";
import { AlertBadge } from "@/components/AlertType";
import { LogoMark } from "@/components/brand/Logo";

const SERIES = ["Cloud", "AI/LLM", "Productivity", "DevTools"] as const;

/** Server-rendered stacked bars (no JS) so the hero can animate with CSS alone. */
function HeroChart({ data }: { data: DemoPreview["chart"] }) {
  const totals = data.map((r) => SERIES.reduce((s, k) => s + r[k], 0));
  const step = 300000; // $3,000 gridlines
  const max = Math.ceil(Math.max(...totals) / step) * step;
  const ticks = Array.from({ length: max / step + 1 }, (_, i) => i * step);
  const last = data[data.length - 1];
  const prev = data[data.length - 2];
  // Callout anchors to the middle of the final month's AI/LLM segment.
  const anchorPct = ((last.Cloud + last["AI/LLM"] / 2) / max) * 100;
  const aiPct = prev && prev["AI/LLM"] ? Math.round(((last["AI/LLM"] - prev["AI/LLM"]) / prev["AI/LLM"]) * 100) : null;

  return (
    <figure className="flex h-full flex-col">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-[14px] font-medium">Monthly spend by category</span>
        <span className="flex flex-wrap gap-x-3.5 gap-y-1 text-[12px] text-ink-muted">
          {SERIES.map((s) => (
            <span key={s} className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-[3px]" style={{ background: CATEGORY_COLORS[s] }} />
              {s}
            </span>
          ))}
        </span>
      </figcaption>
      <div className="relative mt-8 flex flex-1 gap-3">
        {/* y axis */}
        <div className="num relative w-11 shrink-0 text-right text-[11px] text-ink-faint">
          {ticks.map((t) => (
            <span key={t} className="absolute right-0 -translate-y-1/2" style={{ bottom: `${(t / max) * 100}%` }}>
              {formatUSD(t, { compact: true }).replace(",000", "k")}
            </span>
          ))}
        </div>
        <div className="relative min-h-[220px] flex-1">
          {ticks.map((t) => (
            <div key={t} className="absolute inset-x-0 border-t border-line" style={{ bottom: `${(t / max) * 100}%` }} />
          ))}
          <div className="absolute inset-0 flex items-end justify-around gap-[6%] px-[3%]">
            {data.map((r, i) => {
              const total = totals[i];
              return (
                <div
                  key={r.month}
                  className="sw-bar flex w-full max-w-[52px] flex-col-reverse overflow-hidden rounded-t-[5px]"
                  style={{ height: `${(total / max) * 100}%`, animationDelay: `${i * 70}ms` }}
                  role="img"
                  aria-label={`${monthLabel(r.month, "long")}: ${formatUSD(total, { compact: true })}`}
                >
                  {SERIES.map((s) => (
                    <div key={s} style={{ height: `${(r[s] / total) * 100}%`, background: CATEGORY_COLORS[s] }} className="border-t-2 border-surface first:border-t-0" />
                  ))}
                </div>
              );
            })}
          </div>
          {aiPct !== null && (
            <div
              className="sw-callout pointer-events-none absolute flex items-center"
              style={{ bottom: `${anchorPct}%`, right: `calc(${100 / data.length}% - 2px)`, transform: "translateY(50%)" }}
            >
              <div className="rounded-[10px] bg-ink px-3 py-2 text-[12px] leading-tight text-white shadow-[var(--shadow-pop)]">
                <div className="font-semibold">AI/LLM spend up {aiPct}%</div>
                <div className="text-white/70">Mostly OpenAI, vs {monthLabel(prev.month, "long").split(" ")[0]}</div>
              </div>
              <span className="h-px w-4 bg-ink" />
              <span className="h-2.5 w-2.5 rounded-full border-2 border-white bg-ink" />
            </div>
          )}
        </div>
      </div>
      <div className="ml-14 mt-2 flex justify-around px-[3%] text-[11.5px] text-ink-faint">
        {data.map((r, i) => (
          <span key={r.month} className={i === data.length - 1 ? "font-medium text-ink" : ""}>
            {monthLabel(r.month).split(" ")[0]}
          </span>
        ))}
      </div>
    </figure>
  );
}

export default function ProductShot({ demo }: { demo: DemoPreview }) {
  const label = monthLabel(demo.month, "long");
  return (
    <div className="rounded-[20px] border border-line bg-surface/70 p-2 shadow-[var(--shadow-lift)] backdrop-blur">
      <div className="overflow-hidden rounded-[14px] border border-line bg-canvas">
        {/* mini app bar */}
        <div className="flex items-center justify-between border-b border-line bg-surface px-4 py-2.5">
          <div className="flex items-center gap-2 text-[13px] font-semibold">
            <LogoMark size={18} /> SpendWatch
          </div>
          <div className="flex items-center gap-2 text-[12px] text-ink-muted">
            <span className="rounded-md border border-line px-2 py-1">{label}</span>
            <span className="grid h-6 w-6 place-items-center rounded-full bg-cobalt-tint text-[11px] font-semibold text-cobalt">A</span>
          </div>
        </div>
        <div className="space-y-3 p-3 sm:p-4">
          <KpiCards
            compact
            monthLabel={label}
            saasSpendCents={demo.saasSpendCents}
            prevSaasSpendCents={demo.prevSaasSpendCents}
            flaggedWasteCents={demo.flaggedWasteCents}
            activeAlerts={demo.activeAlerts}
          />
          <div className="grid gap-3 lg:grid-cols-[1.35fr_1fr]">
            <div className="rounded-[14px] border border-line bg-surface p-4 sm:p-5">
              <HeroChart data={demo.chart} />
            </div>
            <div className="rounded-[14px] border border-line bg-surface">
              <div className="border-b border-line px-4 py-3 text-[14px] font-medium">Alerts to review</div>
              <ul className="divide-y divide-line">
                {demo.alerts.map((a) => (
                  <li key={a.key} className="px-4 py-3">
                    <div className="flex items-center justify-between gap-3">
                      <AlertBadge type={a.type} />
                      <span className="num text-[13px] font-medium">{formatUSD(a.amountCents, { compact: true })}</span>
                    </div>
                    <p className="mt-1.5 text-[13px] font-medium">{a.vendor}</p>
                    <p className="mt-0.5 line-clamp-2 text-[12.5px] leading-snug text-ink-muted">{alertReason(a.detail, a.amountCents)}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
