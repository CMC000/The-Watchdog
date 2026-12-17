import { redirect } from "next/navigation";
import AuthShell from "@/components/AuthShell";
import StartVerificationButton from "@/components/StartVerificationButton";
import LogoutButton from "@/components/LogoutButton";
import { hasVerifiedCard } from "@/lib/auth";
import { requirePageUser } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Verify a card" };

const POINTS = [
  { title: "No charge", body: "Stripe saves the card to confirm you're a real person. Nothing is billed." },
  { title: "Entered on Stripe", body: "Card details go straight to Stripe's secure page and never reach SpendWatch." },
  { title: "Yours to remove", body: "Delete your account, data and saved card at any time from Account." },
];

export default async function VerifyCardPage({ searchParams }: { searchParams: Promise<{ canceled?: string }> }) {
  const user = await requirePageUser({ verified: false });
  if (hasVerifiedCard(user)) redirect("/app");
  const { canceled } = await searchParams;
  return (
    <AuthShell
      step={2}
      title="Verify a payment card"
      subtitle={<>Signed in as <span className="font-medium text-ink">{user.email}</span></>}
      footer={
        <div className="flex items-center justify-between">
          <span>Wrong account?</span>
          <LogoutButton />
        </div>
      }
    >
      <ul className="mb-8 space-y-4">
        {POINTS.map((p) => (
          <li key={p.title} className="flex gap-3">
            <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-cobalt-tint text-cobalt">
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 8.5l3.2 3L13 4.5" />
              </svg>
            </span>
            <div>
              <div className="text-[15px] font-medium">{p.title}</div>
              <p className="text-[14px] leading-relaxed text-ink-muted">{p.body}</p>
            </div>
          </li>
        ))}
      </ul>
      {canceled && (
        <p className="mb-4 rounded-[10px] bg-canvas px-3.5 py-2.5 text-[14px] text-ink-muted" role="status">
          Card setup was canceled. Try again whenever you&apos;re ready.
        </p>
      )}
      <StartVerificationButton />
      <p className="mt-3 flex items-center justify-center gap-1.5 text-[13px] text-ink-faint">
        <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <rect x="3" y="7" width="10" height="7" rx="1.5" />
          <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
        </svg>
        Secure checkout powered by Stripe
      </p>
    </AuthShell>
  );
}
