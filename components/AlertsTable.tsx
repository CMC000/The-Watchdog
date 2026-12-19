"use client";
import { Fragment, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { AlertRow, Evidence } from "@/lib/engine";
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

function Chevron({ open }: { open: boolean }) {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden className={`shrink-0 text-ink-muted transition-transform ${open ? "rotate-90" : ""}`}>
      <path d="M4.5 3 7.5 6l-3 3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Statement amounts always show cents, so the lines add up exactly to the alert's figure. */
const exact = (cents: number) => (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });

function evidenceCaption(e: Evidence, vendor: string, month: string) {
  const n = e.count;
  return `${n} card transaction${n === 1 ? "" : "s"} for ${vendor} in ${monthLabel(month, "long")}${n > e.lines.length ? `, first ${e.lines.length} shown` : ""}. Merchant names are as they appear on the statement.`;
}

/** The raw card lines behind an alert, so anyone can check the math. */
function EvidenceTrace({ id, alert }: { id: string; alert: AlertRow }) {
  const e = alert.evidence;
  if (!e) return null;
  return (
    <div id={id} className="bg-surface-subtle">
      <p className="text-[12.5px] text-ink-muted">{evidenceCaption(e, alert.vendor, alert.month)}</p>
      <table className="mt-2 w-full font-mono text-[12.5px]">
        <caption className="sr-only">Transactions behind the {alert.vendor} alert</caption>
        <thead>
          <tr className="text-left font-sans text-[12px] text-ink-muted">
            <th className="py-1 pr-4 font-normal">Date</th>
            <th className="py-1 pr-4 font-normal">Merchant</th>
            <th className="py-1 pr-4 font-normal">Cardholder</th>
            <th className="py-1 text-right font-normal">Amount</th>
          </tr>
        </thead>
        <tbody>
          {e.lines.map((l, i) => (
            <tr key={i} className="border-t border-line/70">
              <td className="whitespace-nowrap py-1.5 pr-4">{l.date}</td>
              <td className="py-1.5 pr-4 [overflow-wrap:anywhere]">{l.rawMerchant}</td>
              <td className="py-1.5 pr-4">{l.cardholder}</td>
              <td className="whitespace-nowrap py-1.5 text-right tabular-nums">{exact(l.amountCents)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Phone layout of the same lines: one compact block per charge. */
function EvidenceList({ id, alert }: { id: string; alert: AlertRow }) {
  const e = alert.evidence;
  if (!e) return null;
  return (
    <div id={id} className="mt-3 rounded-[10px] bg-surface-subtle px-3 py-2.5">
      <p className="text-[12.5px] text-ink-muted">{evidenceCaption(e, alert.vendor, alert.month)}</p>
      <ul className="mt-1.5 divide-y divide-line/70 font-mono text-[12.5px]">
        {e.lines.map((l, i) => (
          <li key={i} className="py-1.5">
            <div className="flex justify-between gap-3">
              <span>{l.date}</span>
              <span className="tabular-nums">{exact(l.amountCents)}</span>
            </div>
            <div className="text-ink-muted [overflow-wrap:anywhere]">
              {l.rawMerchant}, {l.cardholder}
            </div>
          </li>
        ))}
      </ul>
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

export type AlertScope = "month" | "all";

export default function AlertsTable({
  alerts,
  month,
  onStatusChange = saveViaApi,
  scope: scopeProp,
  onScopeChange,
  selectedId,
  onSelect,
}: {
  alerts: AlertRow[];
  month: string;
  /** Persists a decision. Defaults to the server API; the browser demo saves locally. */
  onStatusChange?: (id: number, status: AlertStatus) => Promise<boolean>;
  /** Optional outside control of the month / all-months switch. */
  scope?: AlertScope;
  onScopeChange?: (scope: AlertScope) => void;
  /** The alert whose transactions are open; it is also highlighted in the chart. */
  selectedId?: number | null;
  onSelect?: (alert: AlertRow | null) => void;
}) {
  const router = useRouter();
  const [ownScope, setOwnScope] = useState<AlertScope>("month");
  const scope = scopeProp ?? ownScope;
  const setScope = (s: AlertScope) => (onScopeChange ? onScopeChange(s) : setOwnScope(s));
  const [ownSelected, setOwnSelected] = useState<number | null>(null);
  const openId = selectedId !== undefined ? selectedId : ownSelected;
  const toggle = (a: AlertRow) => {
    const next = openId === a.id ? null : a;
    setOwnSelected(next?.id ?? null);
    onSelect?.(next);
  };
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
              {a.evidence && (
                <button
                  type="button"
                  onClick={() => toggle(a)}
                  aria-expanded={openId === a.id}
                  aria-controls={`evidence-m-${a.id}`}
                  className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-medium text-cobalt hover:text-cobalt-hover"
                >
                  <Chevron open={openId === a.id} />
                  {openId === a.id ? "Hide transactions" : `Show ${a.evidence.count} transaction${a.evidence.count === 1 ? "" : "s"}`}
                </button>
              )}
              {openId === a.id && <EvidenceList id={`evidence-m-${a.id}`} alert={a} />}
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
                <Fragment key={a.id}>
                <tr
                  data-testid={`alert-${a.type}-${a.vendor}`}
                  onClick={(e) => {
                    // The decision buttons and the vendor toggle handle their own clicks.
                    if ((e.target as HTMLElement).closest("button")) return;
                    if (a.evidence) toggle(a);
                  }}
                  className={`align-top transition-[opacity,background-color] ${a.evidence ? "cursor-pointer hover:bg-surface-subtle" : ""} ${
                    openId === a.id ? "border-b-0 bg-surface-subtle" : ""
                  } ${a.status === "dismissed" ? "opacity-50" : ""}`}
                >
                  <td className="px-6 py-4">
                    <AlertBadge type={a.type} />
                    <div className="mt-1.5 text-[12.5px] text-ink-faint">{monthLabel(a.month, "long")}</div>
                  </td>
                  <td className="px-3 py-4">
                    {a.evidence ? (
                      <button
                        type="button"
                        onClick={() => toggle(a)}
                        aria-expanded={openId === a.id}
                        aria-controls={`evidence-${a.id}`}
                        className="-mx-1 inline-flex items-center gap-1.5 rounded-[6px] px-1 text-left font-medium hover:text-cobalt"
                      >
                        <Chevron open={openId === a.id} />
                        {a.vendor}
                        <span className="sr-only">: {openId === a.id ? "hide" : "show"} transactions</span>
                      </button>
                    ) : (
                      <div className="font-medium">{a.vendor}</div>
                    )}
                    <div className={`text-[12.5px] text-ink-muted ${a.evidence ? "pl-[18px]" : ""}`}>{a.category}</div>
                  </td>
                  <td className="num px-3 py-4 text-right">{formatUSD(a.amountCents, { compact: true })}</td>
                  <td className="num px-3 py-4 text-right font-medium">{a.wasteCents ? formatUSD(a.wasteCents, { compact: true }) : <span className="text-ink-faint">None yet</span>}</td>
                  <td className="max-w-sm px-3 py-4 leading-relaxed text-ink-muted">{alertReason(a.detail, a.amountCents)}</td>
                  <td className="px-6 py-4">
                    {decision(a)}
                  </td>
                </tr>
                {openId === a.id && (
                  <tr className="bg-surface-subtle">
                    <td colSpan={6} className="px-6 pb-5 pt-0">
                      <EvidenceTrace id={`evidence-${a.id}`} alert={a} />
                    </td>
                  </tr>
                )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
        </>
      )}
    </section>
  );
}
