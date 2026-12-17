"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { AlertRow } from "@/lib/queries";
import type { AlertStatus, AlertType } from "@/lib/types";
import { alertReason, monthLabel } from "@/lib/format";
import { formatUSD } from "@/lib/money";

const TYPE_META: Record<AlertType, { label: string; cls: string; icon: string }> = {
  spike: { label: "Spike", cls: "bg-red-50 text-red-800 ring-red-200", icon: "▲" },
  duplicate: { label: "Shadow / Duplicate", cls: "bg-amber-50 text-amber-900 ring-amber-200", icon: "⧉" },
  new_recurring: { label: "New recurring", cls: "bg-sky-50 text-sky-900 ring-sky-200", icon: "✚" },
};

const STATUS_OPTIONS: { value: AlertStatus; label: string }[] = [
  { value: "open", label: "Open" },
  { value: "dismissed", label: "Dismiss" },
  { value: "cancel", label: "Mark for cancellation" },
];

export default function AlertsTable({ alerts, month }: { alerts: AlertRow[]; month: string }) {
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
    const res = await fetch(`/api/alerts/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) {
      setError("Could not save status. Try again.");
      setOptimistic((o) => {
        const { [id]: _, ...rest } = o;
        return rest;
      });
      return;
    }
    startTransition(() => router.refresh());
  }

  return (
    <section className="rounded-xl border border-neutral-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 p-5">
        <div>
          <h2 className="font-medium">Active alerts</h2>
          <p className="text-xs text-neutral-500">
            Deterministic rules: spend &gt;25% MoM or &gt;$500 over its 3-month average · same vendor on 2+ cardholders in a month · first-seen vendor over $50.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <div className="inline-flex rounded-md border border-neutral-300 p-0.5">
            {(["month", "all"] as const).map((s) => (
              <button
                key={s}
                onClick={() => setScope(s)}
                aria-pressed={scope === s}
                className={`rounded px-2.5 py-1 ${scope === s ? "bg-neutral-900 text-white" : "text-neutral-700 hover:bg-neutral-100"}`}
              >
                {s === "month" ? monthLabel(month, "long") : "All months"}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-1.5 text-neutral-700">
            <input type="checkbox" checked={showDismissed} onChange={(e) => setShowDismissed(e.target.checked)} />
            Show dismissed
          </label>
        </div>
      </div>
      {error && <p className="px-5 pt-3 text-sm text-red-700">{error}</p>}

      {rows.length === 0 ? (
        <p className="p-8 text-center text-sm text-neutral-500">No alerts for this view. 🎉</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-neutral-500">
                <th className="px-5 py-2 font-medium">Type</th>
                <th className="px-3 py-2 font-medium">Vendor</th>
                <th className="px-3 py-2 font-medium">Month</th>
                <th className="px-3 py-2 text-right font-medium">Spend</th>
                <th className="whitespace-nowrap px-3 py-2 text-right font-medium">Est. waste</th>
                <th className="px-3 py-2 font-medium">Why</th>
                <th className="px-5 py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => {
                const meta = TYPE_META[a.type];
                return (
                  <tr
                    key={a.id}
                    data-testid={`alert-${a.type}-${a.vendor}`}
                    className={`border-t border-neutral-100 align-top ${a.status === "dismissed" ? "opacity-50" : ""}`}
                  >
                    <td className="px-5 py-3">
                      <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs ring-1 ${meta.cls}`}>
                        <span aria-hidden>{meta.icon}</span>
                        {meta.label}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-medium">{a.vendor}</div>
                      <div className="text-xs text-neutral-500">{a.category}</div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">{monthLabel(a.month)}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{formatUSD(a.amountCents)}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{a.wasteCents ? formatUSD(a.wasteCents) : "—"}</td>
                    <td className="max-w-md px-3 py-3 text-neutral-700">{alertReason(a.detail, a.amountCents)}</td>
                    <td className="px-5 py-3">
                      <div className="inline-flex rounded-md border border-neutral-300 p-0.5 text-xs" role="radiogroup" aria-label={`Status for ${a.vendor}`}>
                        {STATUS_OPTIONS.map((o) => (
                          <button
                            key={o.value}
                            role="radio"
                            aria-checked={a.status === o.value}
                            disabled={pending && a.status === o.value}
                            onClick={() => a.status !== o.value && setStatus(a.id, o.value)}
                            className={`whitespace-nowrap rounded px-2 py-1 ${
                              a.status === o.value
                                ? o.value === "cancel"
                                  ? "bg-red-700 text-white"
                                  : "bg-neutral-900 text-white"
                                : "text-neutral-700 hover:bg-neutral-100"
                            }`}
                          >
                            {o.label}
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
