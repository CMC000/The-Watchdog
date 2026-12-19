import Logo from "@/components/brand/Logo";
import { REPO_URL } from "@/lib/site";

/** Top bar for the in-browser demo: no account, so a plain status pill replaces the user menu. */
export default function DemoShell({ actions, children }: { actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-line bg-surface/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-5 sm:px-8">
          <Logo href="/" compact />
          <div className="flex items-center gap-3">
            {actions}
            <span className="hidden items-center gap-1.5 rounded-full bg-new-tint px-3 py-1 text-[13px] font-medium text-[#0b5f57] md:inline-flex">
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                <rect x="3" y="7" width="10" height="7" rx="1.5" />
                <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
              </svg>
              Demo, runs in your browser
            </span>
            <a href={REPO_URL} className="hidden rounded-md text-[14px] font-medium text-ink-muted hover:text-ink sm:inline">
              View on GitHub
            </a>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-10">{children}</main>
    </div>
  );
}
