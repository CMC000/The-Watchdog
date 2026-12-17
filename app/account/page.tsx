import Link from "next/link";
import AppShell from "@/components/AppShell";
import DeleteAccountForm from "@/components/DeleteAccountForm";
import LogoutButton from "@/components/LogoutButton";
import { requirePageUser } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Account" };

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 px-6 py-4 sm:grid-cols-[12rem_1fr] sm:gap-6">
      <dt className="text-[14px] text-ink-muted">{label}</dt>
      <dd className="text-[15px] font-medium">{children}</dd>
    </div>
  );
}

export default async function AccountPage() {
  const user = await requirePageUser({ verified: false });
  const since = new Date(user.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
  return (
    <AppShell user={user}>
      <div className="mx-auto max-w-3xl">
        <Link href="/app" className="rounded-md text-[14px] font-medium text-cobalt hover:text-cobalt-hover hover:underline">
          Back to dashboard
        </Link>
        <h1 className="display mt-4 text-[32px]">Account and card</h1>

        <section className="mt-8 rounded-[14px] border border-line bg-surface" aria-labelledby="profile-title">
          <div className="flex items-center justify-between gap-4 border-b border-line px-6 py-4">
            <h2 id="profile-title" className="text-[16px] font-semibold tracking-[-0.01em]">
              Profile
            </h2>
            <LogoutButton />
          </div>
          <dl className="divide-y divide-line">
            <Row label="Email">{user.email}</Row>
            <Row label="Verified card">
              {user.cardVerifiedAt ? (
                <span className="inline-flex items-center gap-2">
                  <span className="capitalize">{user.cardBrand ?? "Card"}</span>
                  <span className="num text-ink-muted">ending {user.cardLast4 ?? "????"}</span>
                  <span className="rounded-full bg-new-tint px-2 py-0.5 text-[12px] font-medium text-new">Verified</span>
                </span>
              ) : (
                <Link href="/verify-card" className="text-cobalt hover:underline">
                  Not verified yet. Verify a card
                </Link>
              )}
            </Row>
            <Row label="Member since">{since}</Row>
          </dl>
        </section>

        <section className="mt-6 rounded-[14px] border border-spike/25 bg-surface" aria-labelledby="danger-title">
          <div className="px-6 py-5">
            <h2 id="danger-title" className="text-[16px] font-semibold tracking-[-0.01em] text-spike">
              Delete account
            </h2>
            <p className="mt-1 max-w-xl text-[14px] leading-relaxed text-ink-muted">
              Removes your transactions, alerts and login, and deletes your saved card from Stripe. This can&apos;t be undone.
            </p>
            <div className="mt-5">
              <DeleteAccountForm />
            </div>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
