import Link from "next/link";
import { redirect } from "next/navigation";
import AuthShell from "@/components/AuthShell";
import { getDb } from "@/lib/db";
import { requirePageUser } from "@/lib/session";
import { completeCardSetup, getStripe } from "@/lib/stripe";

export const dynamic = "force-dynamic";

export default async function VerifyCompletePage({ searchParams }: { searchParams: Promise<{ session_id?: string }> }) {
  const user = await requirePageUser({ verified: false });
  const { session_id } = await searchParams;
  const stripe = getStripe();
  if (!session_id || !stripe) redirect("/verify-card");

  let message: string;
  try {
    const result = await completeCardSetup(getDb(), stripe, session_id, user.id);
    message = result.ok ? "" : result.reason;
  } catch (err) {
    console.error("[spendwatch] card setup completion failed", err);
    message = "We couldn't confirm the card with Stripe.";
  }
  if (!message) redirect("/?welcome=1");

  return (
    <AuthShell title="Card not verified yet">
      <p className="text-sm text-neutral-700">{message}</p>
      <Link
        href="/verify-card"
        className="mt-4 block w-full rounded-lg bg-neutral-900 px-4 py-2.5 text-center text-sm font-medium text-white hover:bg-neutral-700"
      >
        Try again
      </Link>
    </AuthShell>
  );
}
