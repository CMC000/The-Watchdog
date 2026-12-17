import Logo from "@/components/brand/Logo";
import { AlertBadge } from "@/components/AlertType";
import { getDemoPreview } from "@/lib/demoPreview";
import type { ComputedAlert } from "@/lib/anomalies";
import { formatUSD } from "@/lib/money";

function Steps({ current }: { current: 1 | 2 | 3 }) {
  const steps = ["Account", "Verify card", "Explore"];
  return (
    <ol className="mb-8 flex items-center gap-2 text-[13px]" aria-label="Sign-up progress">
      {steps.map((s, i) => {
        const n = i + 1;
        const done = n < current;
        const active = n === current;
        return (
          <li key={s} className="flex items-center gap-2" aria-current={active ? "step" : undefined}>
            <span
              className={`grid h-6 w-6 place-items-center rounded-full text-[12px] font-semibold ${
                done ? "bg-cobalt text-white" : active ? "bg-cobalt-tint text-cobalt ring-1 ring-cobalt" : "bg-line text-ink-muted"
              }`}
            >
              {done ? (
                <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M3 8.5l3.2 3L13 4.5" />
                </svg>
              ) : (
                n
              )}
            </span>
            <span className={`whitespace-nowrap ${active ? "font-medium text-ink" : "text-ink-muted"}`}>
              {s}
              {done && <span className="sr-only"> (done)</span>}
            </span>
            {n < steps.length && <span className="mx-1 h-px w-5 bg-line-strong sm:w-8" aria-hidden="true" />}
          </li>
        );
      })}
    </ol>
  );
}

function note(a: ComputedAlert): string {
  const d = a.detail;
  if (d.kind === "spike") return d.prevCents > 0 ? `up ${Math.round(((a.amountCents - d.prevCents) / d.prevCents) * 100)}% on last month` : "well above its average";
  if (d.kind === "duplicate") return `paid on ${d.cardholders.length} different cards`;
  return "first charge this month";
}

function SidePanel() {
  const demo = getDemoPreview();
  const seen = new Set<string>();
  const rows = demo.alerts.filter((a) => !seen.has(a.type) && seen.add(a.type));
  return (
    <aside className="relative hidden overflow-hidden bg-cobalt-deep lg:flex lg:flex-col lg:justify-center lg:px-14 xl:px-20">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{ background: "radial-gradient(60% 50% at 70% 20%, rgb(47 91 234 / 0.9), transparent 70%)" }}
      />
      <div className="relative max-w-md">
        <p className="display text-[34px] text-white">Every card, every tool, one honest list.</p>
        <p className="mt-4 text-[16px] leading-relaxed text-white/75">
          Upload a card export and SpendWatch shows you what jumped, what you pay for twice and what quietly started billing.
        </p>
        <ul className="mt-10 space-y-2.5" aria-label="Alerts from the sample data">
          {rows.map((r) => (
            <li key={r.key} className="flex items-center gap-4 rounded-[14px] bg-white px-4 py-3.5 shadow-[var(--shadow-pop)]">
              <AlertBadge type={r.type} />
              <div className="min-w-0 flex-1">
                <div className="text-[14px] font-medium text-ink">{r.vendor}</div>
                <div className="text-[12.5px] text-ink-muted">{note(r)}</div>
              </div>
              <div className="num text-[14px] font-semibold text-ink">{formatUSD(r.amountCents, { compact: true })}</div>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}

export default function AuthShell({
  title,
  subtitle,
  step,
  children,
  footer,
}: {
  title: string;
  subtitle?: React.ReactNode;
  step?: 1 | 2 | 3;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="grid min-h-screen bg-surface lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <main className="flex flex-col px-6 py-8 sm:px-12">
        <Logo />
        <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-12">
          {step && <Steps current={step} />}
          <h1 className="display text-[32px]">{title}</h1>
          {subtitle && <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 text-[14px] text-ink-muted">{footer}</div>}
        </div>
      </main>
      <SidePanel />
    </div>
  );
}
