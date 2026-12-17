"use client";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CATEGORY_COLORS, monthLabel } from "@/lib/format";
import { formatUSD } from "@/lib/money";

type Row = { month: string; Cloud: number; "AI/LLM": number; Productivity: number; DevTools: number };
const SERIES = ["Cloud", "AI/LLM", "Productivity", "DevTools"] as const;

export default function SpendChart({ data, selectedMonth }: { data: Row[]; selectedMonth: string }) {
  const [view, setView] = useState<"chart" | "table">("chart");
  return (
    <section className="rounded-xl border border-neutral-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="font-medium">Monthly spend by category</h2>
          <p className="text-xs text-neutral-500">SaaS/AI/Cloud only; non-software spend is excluded.</p>
        </div>
        <div className="inline-flex rounded-md border border-neutral-300 p-0.5 text-xs" role="tablist">
          {(["chart", "table"] as const).map((v) => (
            <button
              key={v}
              role="tab"
              aria-selected={view === v}
              onClick={() => setView(v)}
              className={`rounded px-2.5 py-1 capitalize ${view === v ? "bg-neutral-900 text-white" : "text-neutral-700 hover:bg-neutral-100"}`}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      {view === "chart" ? (
        <>
        <ul className="mb-2 flex flex-wrap gap-4 text-xs text-neutral-700" aria-label="Legend">
          {SERIES.map((s) => (
            <li key={s} className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: CATEGORY_COLORS[s] }} />
              {s}
            </li>
          ))}
        </ul>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 8, left: 8, bottom: 0 }} barCategoryGap="28%">
              <CartesianGrid vertical={false} stroke="#ececec" />
              <XAxis
                dataKey="month"
                tickFormatter={(m: string) => monthLabel(m)}
                tick={({ x, y, payload }) => (
                  <text x={x} y={Number(y) + 14} textAnchor="middle" fontSize={12} fill="#666" fontWeight={payload.value === selectedMonth ? 700 : 400}>
                    {monthLabel(payload.value)}
                  </text>
                )}
                axisLine={{ stroke: "#d4d4d4" }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(c: number) => formatUSD(c, { compact: true })}
                tick={{ fontSize: 12, fill: "#666" }}
                axisLine={false}
                tickLine={false}
                width={72}
              />
              <Tooltip
                cursor={{ fill: "rgba(0,0,0,0.04)" }}
                content={({ active, payload, label }) => {
                  if (!active || !payload?.length) return null;
                  const total = payload.reduce((s, p) => s + Number(p.value ?? 0), 0);
                  return (
                    <div className="rounded-md border border-neutral-200 bg-white px-3 py-2 text-xs shadow-md">
                      <div className="mb-1 font-medium text-neutral-900">{monthLabel(String(label), "long")}</div>
                      {[...payload].reverse().map((p) => (
                        <div key={String(p.dataKey)} className="flex items-center justify-between gap-6 text-neutral-700">
                          <span className="flex items-center gap-1.5">
                            <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: p.color }} />
                            {String(p.dataKey)}
                          </span>
                          <span className="tabular-nums">{formatUSD(Number(p.value), { compact: true })}</span>
                        </div>
                      ))}
                      <div className="mt-1 flex justify-between border-t border-neutral-100 pt-1 font-medium text-neutral-900">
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
                  maxBarSize={56}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
        </>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500">
                <th className="py-2 font-medium">Month</th>
                {SERIES.map((s) => (
                  <th key={s} className="py-2 text-right font-medium">{s}</th>
                ))}
                <th className="py-2 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody>
              {data.map((r) => (
                <tr key={r.month} className={`border-b border-neutral-100 ${r.month === selectedMonth ? "font-medium" : ""}`}>
                  <td className="py-2">{monthLabel(r.month, "long")}</td>
                  {SERIES.map((s) => (
                    <td key={s} className="py-2 text-right tabular-nums">{formatUSD(r[s], { compact: true })}</td>
                  ))}
                  <td className="py-2 text-right tabular-nums">{formatUSD(SERIES.reduce((a, s) => a + r[s], 0), { compact: true })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
