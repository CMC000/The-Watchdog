import Logo from "@/components/brand/Logo";
import { ButtonLink } from "@/components/ui/Button";

export type NavLink = { href: string; label: string };

export default function SiteNav({ primary, secondary }: { primary: NavLink; secondary?: NavLink }) {
  return (
    <header className="sticky top-0 z-20 border-b border-line/70 bg-canvas/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
        <Logo />
        <nav className="flex items-center gap-1.5" aria-label="Main">
          <a href="#how" className="hidden rounded-md px-3 py-2 text-[14px] text-ink-muted hover:text-ink sm:block">
            How it works
          </a>
          <a href="#security" className="hidden rounded-md px-3 py-2 text-[14px] text-ink-muted hover:text-ink sm:block">
            Security
          </a>
          {secondary && (
            <ButtonLink href={secondary.href} variant="ghost">
              {secondary.label}
            </ButtonLink>
          )}
          <ButtonLink href={primary.href} className={secondary ? "ml-1" : "ml-2"}>
            {primary.label}
          </ButtonLink>
        </nav>
      </div>
    </header>
  );
}
