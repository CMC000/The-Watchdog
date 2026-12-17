import { redirect } from "next/navigation";
import AuthShell from "@/components/AuthShell";
import StartVerificationButton from "@/components/StartVerificationButton";
import LogoutButton from "@/components/LogoutButton";
import { hasVerifiedCard } from "@/lib/auth";
import { requirePageUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function VerifyCardPage({ searchParams }: { searchParams: Promise<{ canceled?: string }> }) {
  const user = await requirePageUser({ verified: false });
  if (hasVerifiedCard(user)) redirect("/");
  const { canceled } = await searchParams;
  return (
    <AuthShell title="Verify a payment card" subtitle={<>Signed in as {user.email}</>}>
      <ul className="mb-5 space-y-2 text-sm text-neutral-700">
        <li>✓ You will <strong>not be charged</strong>. The card is saved with Stripe to confirm you&apos;re a real user.</li>
        <li>✓ Card details are entered on Stripe&apos;s secure page and never reach SpendWatch&apos;s servers.</li>
        <li>✓ You can delete your account, data and saved card at any time.</li>
      </ul>
      {canceled && <p className="mb-4 text-sm text-neutral-600">Card setup was canceled. You can try again whenever you&apos;re ready.</p>}
      <StartVerificationButton />
      <div className="mt-4 text-center">
        <LogoutButton />
      </div>
    </AuthShell>
  );
}
