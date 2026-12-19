import type { DemoPreview } from "@/lib/demoPreview";
import SiteNav, { type NavLink } from "@/components/landing/SiteNav";
import ProductShot from "@/components/landing/ProductShot";
import { Catches, ClosingCta, HowItWorks, SiteFooter, Trust, type TrustItem } from "@/components/landing/Sections";
import { ButtonLink } from "@/components/ui/Button";

/** The marketing page, shared by the server app (sign-up flow) and the GitHub Pages demo. */
export default function LandingPage({
  demo,
  primary,
  secondary,
  note,
  trust,
  footerLinks,
}: {
  demo: DemoPreview;
  primary: NavLink;
  secondary?: NavLink;
  note?: string;
  trust?: TrustItem[];
  footerLinks: { href: string; label: string; external?: boolean }[];
}) {
  return (
    <div className="relative overflow-hidden">
      {/* soft cobalt light behind the hero; decorative only */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[720px] bg-[radial-gradient(60%_50%_at_70%_0%,#dfe7fd_0%,rgba(243,246,251,0)_70%)]"
      />
      <SiteNav primary={primary} secondary={secondary} />
      <main>
        <section className="mx-auto max-w-6xl px-5 pb-16 pt-12 sm:px-8 sm:pt-20">
          <h1 className="display max-w-[15ch] text-[44px] sm:text-[64px]">Stop paying twice for the same software.</h1>
          <p className="mt-6 max-w-[56ch] text-[18px] leading-relaxed text-ink-muted sm:text-[19px]">
            SpendWatch reads your corporate card exports and flags runaway AI and cloud bills, duplicate seats and surprise
            subscriptions, so you know exactly what to cancel.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <ButtonLink href={primary.href} size="lg">
              {primary.label}
            </ButtonLink>
            <ButtonLink href="#product" size="lg" variant="secondary">
              See a sample report
            </ButtonLink>
            {note && <span className="text-[14px] text-ink-muted sm:ml-2">{note}</span>}
          </div>
        </section>

        <section id="product" className="mx-auto max-w-6xl scroll-mt-6 px-3 pb-8 sm:px-8" aria-label="Sample SpendWatch report">
          <ProductShot demo={demo} />
          <p className="mt-4 text-center text-[13px] text-ink-faint">Sample data from a 25-person startup. Every number is computed by the same rules you get.</p>
        </section>

        <Catches demo={demo} />
        <HowItWorks />
        <Trust items={trust} />
        <ClosingCta cta={primary} note={note} />
      </main>
      <SiteFooter links={footerLinks} />
    </div>
  );
}
