import { redirect } from "next/navigation";
import AuthShell from "@/components/AuthShell";
import { ButtonLink } from "@/components/ui/Button";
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
  if (!message) redirect("/app?welcome=1");

  return (
    <AuthShell step={2} title="Card not verified yet" subtitle={message}>
      <ButtonLink href="/verify-card" size="lg" className="w-full">
        Try again
      </ButtonLink>
    </AuthShell>
  );
}
