"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { AlertRow } from "@/lib/engine";
import type { AlertStatus } from "@/lib/types";
import { alertReason, monthLabel } from "@/lib/format";
import { formatUSD } from "@/lib/money";
import { AlertBadge } from "@/components/AlertType";

const STATUS_OPTIONS: { value: AlertStatus; label: string }[] = [
  { value: "open", label: "Open" },
  { value: "dismissed", label: "Dismiss" },
  { value: "cancel", label: "Mark for cancellation" },
];

function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className="inline-flex rounded-[10px] bg-canvas p-1 text-[13px]" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`rounded-[7px] px-3 py-1 ${value === o.value ? "bg-surface font-medium text-ink shadow-[0_1px_2px_rgb(15_27_51/0.08)]" : "text-ink-muted hover:text-ink"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

async function saveViaApi(id: number, status: AlertStatus): Promise<boolean> {
  const res = await fetch(`/api/alerts/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  return res.ok;
}

export default function AlertsTable({
  alerts,
  month,
  onStatusChange = saveViaApi,
}: {
  alerts: AlertRow[];
  month: string;
  /** Persists a decision. Defaults to the server API; the browser demo saves locally. */
  onStatusChange?: (id: number, status: AlertStatus) => Promise<boolean>;
}) {
  const router = useRouter();
  const [scope, setScope] = useState<"month" | "all">("month");
  const [showDismissed, setShowDismissed] = useState(false);
  const [optimistic, setOptimistic] = useState<Record<number, AlertStatus>>({});
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const rows = useMemo(
    () =>
      alerts
        .map((a) => ({ ...a, status: optimistic[a.id] ?? a.status }))
        .filter((a) => (scope === "all" || a.month === month) && (showDismissed || a.status !== "dismissed")),
    [alerts, optimistic, scope, month, showDismissed],
  );

  async function setStatus(id: number, status: AlertStatus) {
    setError(null);
    setOptimistic((o) => ({ ...o, [id]: status }));
    const ok = await onStatusChange(id, status).catch(() => false);
    if (!ok) {
      setError("Couldn't save that change. Try again.");
      setOptimistic((o) => {
        const { [id]: _, ...rest } = o; // eslint-disable-line @typescript-eslint/no-unused-vars
        return rest;
      });
      return;
    }
    startTransition(() => router.refresh());
  }

  function decision(a: (typeof rows)[number]) {
    return (
      <div className="inline-flex rounded-[10px] bg-canvas p-1 text-[13px]" role="radiogroup" aria-label={`Decision for ${a.vendor}`}>
        {STATUS_OPTIONS.map((o) => {
          const active = a.status === o.value;
          return (
            <button
              key={o.value}
              role="radio"
              aria-checked={active}
              disabled={pending && active}
              onClick={() => !active && setStatus(a.id, o.value)}
              className={`whitespace-nowrap rounded-[7px] px-2.5 py-1 ${
                active
                  ? o.value === "cancel"
                    ? "bg-spike font-medium text-white"
                    : "bg-surface font-medium text-ink shadow-[0_1px_2px_rgb(15_27_51/0.08)]"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <section className="rounded-[14px] border border-line bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 pb-4 pt-5 sm:px-6">
        <div>
          <h2 className="text-[16px] font-semibold tracking-[-0.01em]">Alerts</h2>
          <p className="mt-0.5 text-[13px] text-ink-muted">Decide what to keep. Your choices are saved and survive new uploads.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Segmented
            label="Which months"
            value={scope}
            onChange={setScope}
            options={[
              { value: "month", label: monthLabel(month, "long") },
              { value: "all", label: "All months" },
            ]}
          />
          <label className="flex items-center gap-2 text-[13px] text-ink-muted">
            <input type="checkbox" className="h-4 w-4 accent-cobalt" checked={showDismissed} onChange={(e) => setShowDismissed(e.target.checked)} />
            Show dismissed
          </label>
        </div>
      </div>
      {error && <p className="px-6 pb-3 text-[14px] text-spike">{error}</p>}

      {rows.length === 0 ? (
        <div className="border-t border-line px-6 py-14 text-center">
          <p className="text-[15px] font-medium">Nothing to review here</p>
          <p className="mt-1 text-[14px] text-ink-muted">
            {scope === "month" ? "No open alerts this month. Switch to All months to see earlier ones." : "Every alert has been handled."}
          </p>
        </div>
      ) : (
        <>
        <ul className="divide-y divide-line border-t border-line md:hidden">
          {rows.map((a) => (
            <li key={a.id} className={`px-5 py-4 ${a.status === "dismissed" ? "opacity-50" : ""}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <AlertBadge type={a.type} />
                  <div className="mt-2 font-medium">{a.vendor}</div>
                  <div className="text-[12.5px] text-ink-muted">{a.category}, {monthLabel(a.month, "long")}</div>
                </div>
                <div className="num text-right">
                  <div className="font-semibold">{formatUSD(a.amountCents, { compact: true })}</div>
                  {a.wasteCents > 0 && <div className="text-[12.5px] text-ink-muted">{formatUSD(a.wasteCents, { compact: true })} likely waste</div>}
                </div>
              </div>
              <p className="mt-2 text-[14px] leading-relaxed text-ink-muted">{alertReason(a.detail, a.amountCents)}</p>
              <div className="mt-3">{decision(a)}</div>
            </li>
          ))}
        </ul>
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[880px] text-[14px]">
            <thead>
              <tr className="border-y border-line bg-canvas/60 text-left text-[12.5px] text-ink-muted">
                <th className="px-6 py-2.5 font-medium">Alert</th>
                <th className="px-3 py-2.5 font-medium">Vendor</th>
                <th className="px-3 py-2.5 text-right font-medium">Spend</th>
                <th className="whitespace-nowrap px-3 py-2.5 text-right font-medium">Likely waste</th>
                <th className="px-3 py-2.5 font-medium">Why it was flagged</th>
                <th className="px-6 py-2.5 font-medium">Decision</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((a) => (
                <tr
                  key={a.id}
                  data-testid={`alert-${a.type}-${a.vendor}`}
                  className={`align-top transition-opacity ${a.status === "dismissed" ? "opacity-50" : ""}`}
                >
                  <td className="px-6 py-4">
                    <AlertBadge type={a.type} />
                    <div className="mt-1.5 text-[12.5px] text-ink-faint">{monthLabel(a.month, "long")}</div>
                  </td>
                  <td className="px-3 py-4">
                    <div className="font-medium">{a.vendor}</div>
                    <div className="text-[12.5px] text-ink-muted">{a.category}</div>
                  </td>
                  <td className="num px-3 py-4 text-right">{formatUSD(a.amountCents, { compact: true })}</td>
                  <td className="num px-3 py-4 text-right font-medium">{a.wasteCents ? formatUSD(a.wasteCents, { compact: true }) : <span className="text-ink-faint">None yet</span>}</td>
                  <td className="max-w-sm px-3 py-4 leading-relaxed text-ink-muted">{alertReason(a.detail, a.amountCents)}</td>
                  <td className="px-6 py-4">
                    {decision(a)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      )}
    </section>
  );
}
