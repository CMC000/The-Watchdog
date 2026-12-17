import Logo from "@/components/brand/Logo";
import { ButtonLink } from "@/components/ui/Button";

export default function SiteNav({ signedIn }: { signedIn: boolean }) {
  return (
    <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
      <Logo />
      <nav className="flex items-center gap-1.5" aria-label="Main">
        <a href="#how" className="hidden rounded-md px-3 py-2 text-[14px] text-ink-muted hover:text-ink sm:block">
          How it works
        </a>
        <a href="#security" className="hidden rounded-md px-3 py-2 text-[14px] text-ink-muted hover:text-ink sm:block">
          Security
        </a>
        {signedIn ? (
          <ButtonLink href="/app" className="ml-2">
            Open dashboard
          </ButtonLink>
        ) : (
          <>
            <ButtonLink href="/login" variant="ghost">
              Log in
            </ButtonLink>
            <ButtonLink href="/signup" className="ml-1">
              Start free
            </ButtonLink>
          </>
        )}
      </nav>
    </header>
  );
}
