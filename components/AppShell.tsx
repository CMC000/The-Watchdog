import Logo from "@/components/brand/Logo";
import UserMenu from "@/components/UserMenu";
import type { User } from "@/lib/auth";

export default function AppShell({ user, actions, children }: { user: User; actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-line bg-surface/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
          <Logo href="/app" compact />
          <div className="flex items-center gap-3">
            {actions}
            <UserMenu email={user.email} cardBrand={user.cardBrand} cardLast4={user.cardLast4} />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-10">{children}</main>
    </div>
  );
}
