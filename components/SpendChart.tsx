"use client";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CATEGORY_COLORS, monthLabel } from "@/lib/format";
import { formatUSD } from "@/lib/money";

type Row = { month: string; Cloud: number; "AI/LLM": number; Productivity: number; DevTools: number };
const SERIES = ["Cloud", "AI/LLM", "Productivity", "DevTools"] as const;

/** One category in one month, picked by clicking an alert. Everything else in the chart fades back. */
export type ChartHighlight = { month: string; category: string; vendor: string };

export default function SpendChart({
  data,
  selectedMonth,
  highlight,
  onClearHighlight,
}: {
  data: Row[];
  selectedMonth: string;
  highlight?: ChartHighlight | null;
  onClearHighlight?: () => void;
}) {
  const lit = (month: string, series: string) => !highlight || (highlight.month === month && highlight.category === series);
  const [view, setView] = useState<"chart" | "table">("chart");
  return (
    <section className="rounded-[14px] border border-line bg-surface p-5 sm:p-6">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-[16px] font-semibold tracking-[-0.01em]">Monthly spend by category</h2>
          <p className="mt-0.5 text-[13px] text-ink-muted">Software, AI and cloud only. Travel, meals and other spend are left out.</p>
        </div>
        <div className="inline-flex rounded-[10px] bg-canvas p-1 text-[13px]" role="tablist">
          {(["chart", "table"] as const).map((v) => (
            <button
              key={v}
              role="tab"
              aria-selected={view === v}
              onClick={() => setView(v)}
              className={`rounded-[7px] px-3 py-1 capitalize ${view === v ? "bg-surface font-medium text-ink shadow-[0_1px_2px_rgb(15_27_51/0.08)]" : "text-ink-muted hover:text-ink"}`}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      {view === "chart" ? (
        <>
        <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-ink-muted" aria-label="Legend">
          {SERIES.map((s) => (
            <li key={s} className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-[3px]" style={{ background: CATEGORY_COLORS[s] }} />
              {s}
            </li>
          ))}
        </ul>
        {highlight && (
          <p className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[10px] bg-surface-subtle px-3 py-2 text-[13px] text-ink-muted" role="status">
            <span>
              Showing <span className="font-medium text-ink">{highlight.vendor}</span>&apos;s category,{" "}
              <span className="font-medium text-ink">{highlight.category}</span>, in {monthLabel(highlight.month, "long")}.
            </span>
            {onClearHighlight && (
              <button type="button" onClick={onClearHighlight} className="font-medium text-cobalt hover:text-cobalt-hover">
                Show all
              </button>
            )}
          </p>
        )}
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 8, left: 8, bottom: 0 }} barCategoryGap="28%">
              <CartesianGrid vertical={false} stroke="#E3E8F1" />
              <XAxis
                dataKey="month"
                tickFormatter={(m: string) => monthLabel(m)}
                tick={({ x, y, payload }) => (
                  <text x={x} y={Number(y) + 14} textAnchor="middle" fontSize={12} fill={payload.value === selectedMonth ? "#0F1B33" : "#5B6B86"} fontWeight={payload.value === selectedMonth ? 600 : 400}>
                    {monthLabel(payload.value)}
                  </text>
                )}
                axisLine={{ stroke: "#CFD7E4" }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(c: number) => formatUSD(c, { compact: true })}
                tick={{ fontSize: 12, fill: "#5B6B86" }}
                axisLine={false}
                tickLine={false}
                width={72}
              />
              <Tooltip
                cursor={{ fill: "rgba(47,91,234,0.06)", radius: 8 }}
                content={({ active, payload, label }) => {
                  if (!active || !payload?.length) return null;
                  const total = payload.reduce((s, p) => s + Number(p.value ?? 0), 0);
                  return (
                    <div className="num min-w-48 rounded-[10px] bg-tooltip px-3.5 py-2.5 text-[13px] text-white shadow-[var(--shadow-pop)]">
                      <div className="mb-1.5 font-semibold">{monthLabel(String(label), "long")}</div>
                      {[...payload].reverse().map((p) => (
                        <div key={String(p.dataKey)} className="flex items-center justify-between gap-6 py-0.5 text-white/75">
                          <span className="flex items-center gap-1.5">
                            <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: p.color }} />
                            {String(p.dataKey)}
                          </span>
                          <span className="tabular-nums">{formatUSD(Number(p.value), { compact: true })}</span>
                        </div>
                      ))}
                      <div className="mt-1.5 flex justify-between border-t border-white/15 pt-1.5 font-semibold">
                        <span>Total</span>
                        <span className="tabular-nums">{formatUSD(total, { compact: true })}</span>
                      </div>
                    </div>
                  );
                }}
              />
              {SERIES.map((s, i) => (
                <Bar
                  key={s}
                  dataKey={s}
                  stackId="spend"
                  fill={CATEGORY_COLORS[s]}
                  stroke="#ffffff"
                  strokeWidth={2}
                  radius={i === SERIES.length - 1 ? [4, 4, 0, 0] : 0}
                  maxBarSize={48}
                >
                  {data.map((r) => (
                    <Cell key={r.month} fillOpacity={lit(r.month, s) ? 1 : 0.22} />
                  ))}
                </Bar>
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
        </>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-[14px]">
            <thead>
              <tr className="border-b border-line text-left text-[13px] text-ink-muted">
                <th className="py-2.5 font-medium">Month</th>
                {SERIES.map((s) => (
                  <th key={s} className="py-2.5 text-right font-medium">{s}</th>
                ))}
                <th className="py-2.5 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody>
              {data.map((r) => (
                <tr key={r.month} className={`num border-b border-line last:border-0 ${r.month === selectedMonth ? "font-semibold" : ""}`}>
                  <td className="py-2">{monthLabel(r.month, "long")}</td>
                  {SERIES.map((s) => (
                    <td key={s} className="py-2.5 text-right tabular-nums">{formatUSD(r[s], { compact: true })}</td>
                  ))}
                  <td className="py-2.5 text-right tabular-nums">{formatUSD(SERIES.reduce((a, s) => a + r[s], 0), { compact: true })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
