import Link from "next/link";
import type { ComputedAlert } from "@/lib/anomalies";
import type { DemoPreview } from "@/lib/demoPreview";
import { formatUSD } from "@/lib/money";
import { monthLabel } from "@/lib/format";
import { ALERT_META, AlertBadge } from "@/components/AlertType";
import { ButtonLink } from "@/components/ui/Button";
import Logo from "@/components/brand/Logo";

/* ---------- What it catches: real examples from the demo ledger ---------- */

function evidence(a: ComputedAlert): { title: string; lines: [string, string][]; outcome: string } {
  const month = monthLabel(a.month, "long").split(" ")[0];
  const d = a.detail;
  if (d.kind === "spike") {
    return {
      title: `${a.vendor} went from ${formatUSD(d.prevCents, { compact: true })} to ${formatUSD(a.amountCents, { compact: true })} in a month.`,
      lines: [
        ["3-month average", formatUSD(d.avgCents, { compact: true })],
        ["Last month", formatUSD(d.prevCents, { compact: true })],
        [month, formatUSD(a.amountCents, { compact: true })],
      ],
      outcome: `${formatUSD(a.wasteCents, { compact: true })} more than last month`,
    };
  }
  if (d.kind === "duplicate") {
    return {
      title: `${a.vendor} is paid for on ${d.cardholders.length} different cards.`,
      lines: d.cardholders.map((c) => [c.name, formatUSD(c.cents)] as [string, string]),
      outcome: `${formatUSD(a.wasteCents)} a month could be one team plan`,
    };
  }
  return {
    title: `${a.vendor} appeared for the first time in ${month}.`,
    lines: [
      ["First charge", d.firstDate],
      ["Paid by", d.cardholders.join(", ")],
      ["Amount", formatUSD(a.amountCents)],
    ],
    outcome: "Worth a quick check before it renews",
  };
}

export function Catches({ demo }: { demo: DemoPreview }) {
  const items = [demo.examples.spike, demo.examples.duplicate, demo.examples.newRecurring].filter(Boolean) as ComputedAlert[];
  return (
    <section className="mx-auto max-w-6xl px-5 py-24 sm:px-8" aria-labelledby="catches-title">
      <div className="max-w-2xl">
        <h2 id="catches-title" className="display text-[34px] sm:text-[44px]">
          Three patterns that quietly inflate the card bill.
        </h2>
        <p className="mt-4 text-[17px] leading-relaxed text-ink-muted">
          Each alert comes from a fixed rule you can read, not a guess. Here is what SpendWatch found in a sample startup&apos;s last six months.
        </p>
      </div>
      <div className="mt-12 divide-y divide-line rounded-[14px] border border-line bg-surface">
        {items.map((a) => {
          const e = evidence(a);
          return (
            <article key={a.key} className="grid gap-6 p-6 sm:p-8 md:grid-cols-[1fr_minmax(0,22rem)] md:gap-12">
              <div>
                <AlertBadge type={a.type} />
                <h3 className="mt-4 text-[20px] font-semibold tracking-[-0.01em]">{e.title}</h3>
                <p className="mt-2 max-w-md text-[15px] leading-relaxed text-ink-muted">{ALERT_META[a.type].rule}</p>
              </div>
              <div className="self-center rounded-[10px] bg-canvas p-4">
                <dl className="space-y-2 text-[14px]">
                  {e.lines.map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-4">
                      <dt className="text-ink-muted">{k}</dt>
                      <dd className="num font-medium">{v}</dd>
                    </div>
                  ))}
                </dl>
                <p className={`mt-3 border-t border-line pt-3 text-[13.5px] font-medium ${ALERT_META[a.type].text}`}>{e.outcome}</p>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

/* ---------- How it works: a real three-step sequence ---------- */

const STEPS = [
  { title: "Export your card transactions", body: "Download a CSV from Brex, Ramp, Stripe or your bank. Any export with a date, merchant and amount works." },
  { title: "Drop the file in", body: "SpendWatch matches the columns, cleans up merchant names and skips anything you have already uploaded." },
  { title: "Review and act", body: "Dismiss what is expected and mark the rest for cancellation. Your decisions are saved for next month." },
];

export function HowItWorks() {
  return (
    <section id="how" className="border-y border-line bg-surface" aria-labelledby="how-title">
      <div className="mx-auto max-w-6xl px-5 py-24 sm:px-8">
        <h2 id="how-title" className="display max-w-xl text-[34px] sm:text-[44px]">
          From statement to savings in three steps.
        </h2>
        <ol className="mt-12 grid gap-10 md:grid-cols-3 md:gap-8">
          {STEPS.map((s, i) => (
            <li key={s.title} className="relative">
              <span className="num grid h-9 w-9 place-items-center rounded-full bg-cobalt-tint text-[15px] font-semibold text-cobalt">{i + 1}</span>
              <h3 className="mt-5 text-[18px] font-semibold tracking-[-0.01em]">{s.title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">{s.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ---------- Security ---------- */

export type TrustItem = { title: string; body: string; icon: React.ReactNode };

export const SERVER_TRUST: TrustItem[] = [
  {
    title: "Card details stay with Stripe",
    body: "You verify a card on Stripe's own page. SpendWatch never sees the number, and you are not charged.",
    icon: <path d="M4 7h16v10H4zM4 10h16" />,
  },
  {
    title: "A private workspace",
    body: "Your uploads, alerts and decisions are visible only to your account.",
    icon: <path d="M7 11V8a5 5 0 0 1 10 0v3M5 11h14v9H5z" />,
  },
  {
    title: "Delete everything, any time",
    body: "One click removes your account, every transaction and your saved card.",
    icon: <path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13" />,
  },
  {
    title: "Math you can check",
    body: "Totals and alerts come from plain, documented rules. AI only helps name unfamiliar merchants, and only if enabled.",
    icon: <path d="M5 5h14v14H5zM9 9h6M9 13h6M9 17h3" />,
  },
];

/** Claims for the GitHub Pages demo, where nothing is uploaded and there are no accounts. */
export const DEMO_TRUST: TrustItem[] = [
  {
    title: "Nothing leaves your browser",
    body: "Your CSV is read and analysed on your own computer. No file, row or total is sent anywhere.",
    icon: <path d="M3 5h18v11H3zM8 20h8M12 16v4" />,
  },
  {
    title: "No account needed",
    body: "Open the demo and start. There is no sign-up and no card.",
    icon: <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20a8 8 0 0 1 16 0" />,
  },
  {
    title: "Clear it any time",
    body: "Your data and decisions are kept only in this browser. Reset removes them in one click.",
    icon: <path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13" />,
  },
  {
    title: "Math you can check",
    body: "Totals and alerts come from plain, documented rules, and the code is open on GitHub.",
    icon: <path d="M5 5h14v14H5zM9 9h6M9 13h6M9 17h3" />,
  },
];

export function Trust({ items = SERVER_TRUST }: { items?: TrustItem[] }) {
  return (
    <section id="security" className="mx-auto max-w-6xl px-5 py-24 sm:px-8" aria-labelledby="trust-title">
      <div className="grid gap-12 md:grid-cols-[minmax(0,22rem)_1fr]">
        <div>
          <h2 id="trust-title" className="display text-[34px] sm:text-[44px]">
            Built to be trusted with your statements.
          </h2>
          <p className="mt-4 text-[17px] leading-relaxed text-ink-muted">Finance data is sensitive. SpendWatch keeps as little as it can and shows its working.</p>
        </div>
        <ul className="grid gap-x-10 gap-y-9 sm:grid-cols-2">
          {items.map((t) => (
            <li key={t.title}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="text-cobalt" aria-hidden>
                {t.icon}
              </svg>
              <h3 className="mt-3 text-[16px] font-semibold">{t.title}</h3>
              <p className="mt-1.5 text-[15px] leading-relaxed text-ink-muted">{t.body}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ---------- Closing + footer ---------- */

export function ClosingCta({ cta, note }: { cta: { href: string; label: string }; note?: string }) {
  return (
    <section className="mx-auto max-w-6xl px-5 pb-24 sm:px-8">
      <div className="relative overflow-hidden rounded-[20px] bg-cobalt-deep px-6 py-14 text-white sm:px-14 sm:py-16">
        <svg className="pointer-events-none absolute -right-10 bottom-0 h-full w-[60%] opacity-25" viewBox="0 0 400 200" preserveAspectRatio="none" aria-hidden>
          <path d="M0 170h80l30-30 35 25 55-90 30 45 60-40 40 20h70" fill="none" stroke="#fff" strokeWidth="3" strokeLinejoin="round" />
        </svg>
        <div className="relative max-w-xl">
          <h2 className="display text-[34px] sm:text-[44px]">Find your first duplicate subscription today.</h2>
          <p className="mt-4 text-[17px] leading-relaxed text-white/75">It takes one CSV. If you just want to look around, the sample data is one click away.</p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <ButtonLink
              href={cta.href}
              size="lg"
              variant="secondary"
              className="border-transparent !bg-white hover:!bg-white/90"
            >
              {cta.label}
            </ButtonLink>
            {note && <span className="text-[14px] text-white/70">{note}</span>}
          </div>
        </div>
      </div>
    </section>
  );
}

export function SiteFooter({ links }: { links: { href: string; label: string; external?: boolean }[] }) {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-8 text-[14px] text-ink-muted sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <Logo />
        <div className="flex gap-6">
          {links.map((l) =>
            l.external ? (
              <a key={l.href} href={l.href} className="hover:text-ink">
                {l.label}
              </a>
            ) : (
              <Link key={l.href} href={l.href} className="hover:text-ink">
                {l.label}
              </Link>
            ),
          )}
          <span>© {new Date().getFullYear()} SpendWatch</span>
        </div>
      </div>
    </footer>
  );
}
