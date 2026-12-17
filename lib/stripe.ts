/**
 * Card-verification gate via Stripe Checkout in `setup` mode: Stripe's hosted page collects
 * the card and saves it to a Stripe customer ($0, no charge). Our server never sees card
 * numbers; it stores only the customer id, payment-method id, brand and last 4 digits.
 */
import Stripe from "stripe";
import { eq } from "drizzle-orm";
import type { DB } from "./db";
import { users } from "./schema";
import type { User } from "./auth";

let client: Stripe | null = null;

/** Returns null when STRIPE_SECRET_KEY is not configured (the gate then stays closed). */
export function getStripe(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  client ??= new Stripe(key, { appInfo: { name: "SpendWatch", version: "0.2.0" } });
  return client;
}

export async function startCardSetup(db: DB, stripe: Stripe, user: User, appUrl: string): Promise<string> {
  let customerId = user.stripeCustomerId;
  if (!customerId) {
    const customer = await stripe.customers.create(
      { email: user.email, metadata: { spendwatch_user_id: String(user.id) } },
      { idempotencyKey: `spendwatch-customer-${user.id}` },
    );
    customerId = customer.id;
    db.update(users).set({ stripeCustomerId: customerId }).where(eq(users.id, user.id)).run();
  }
  const session = await stripe.checkout.sessions.create({
    mode: "setup",
    currency: "usd",
    customer: customerId,
    allowed_payment_method_types: ["card"], // card only: the gate reads card brand/last 4
    client_reference_id: String(user.id),
    metadata: { spendwatch_user_id: String(user.id) },
    success_url: `${appUrl}/verify-card/complete?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${appUrl}/verify-card?canceled=1`,
  });
  if (!session.url) throw new Error("Stripe did not return a Checkout URL");
  return session.url;
}

export type CompleteResult =
  | { ok: true; userId: number; brand: string | null; last4: string | null }
  | { ok: false; reason: string };

const idOf = (v: string | { id: string } | null | undefined) => (typeof v === "string" ? v : v?.id ?? null);

/**
 * Re-fetches the Checkout Session from Stripe (never trusts the browser or webhook payload
 * alone) and marks the owning user verified. Idempotent. When `expectedUserId` is given
 * (the redirect page), the session must belong to that signed-in user.
 */
export async function completeCardSetup(
  db: DB,
  stripe: Stripe,
  sessionId: string,
  expectedUserId?: number,
): Promise<CompleteResult> {
  if (!/^cs_[A-Za-z0-9_]+$/.test(sessionId)) return { ok: false, reason: "Invalid session id" };
  const session = await stripe.checkout.sessions.retrieve(sessionId, { expand: ["setup_intent.payment_method"] });

  if (session.mode !== "setup") return { ok: false, reason: "Not a card setup session" };
  if (session.status !== "complete") return { ok: false, reason: "Card setup was not completed" };

  const userId = Number(session.client_reference_id);
  if (!Number.isInteger(userId)) return { ok: false, reason: "Session has no SpendWatch user" };
  if (expectedUserId !== undefined && userId !== expectedUserId) {
    return { ok: false, reason: "This card setup belongs to a different account" };
  }
  const user = db.select().from(users).where(eq(users.id, userId)).get();
  if (!user) return { ok: false, reason: "Account not found" };
  if (!user.stripeCustomerId || idOf(session.customer) !== user.stripeCustomerId) {
    return { ok: false, reason: "Stripe customer does not match this account" };
  }

  const si = session.setup_intent;
  if (!si || typeof si === "string" || si.status !== "succeeded") {
    return { ok: false, reason: "Card was not confirmed by Stripe" };
  }
  const pm = si.payment_method;
  const paymentMethodId = idOf(pm);
  if (!paymentMethodId) return { ok: false, reason: "No card was saved" };
  const card = typeof pm === "object" && pm ? pm.card : null;

  db.update(users)
    .set({
      paymentMethodId,
      cardBrand: card?.brand ?? null,
      cardLast4: card?.last4 ?? null,
      cardVerifiedAt: user.cardVerifiedAt ?? new Date().toISOString(),
    })
    .where(eq(users.id, userId))
    .run();
  return { ok: true, userId, brand: card?.brand ?? null, last4: card?.last4 ?? null };
}

/** Best effort: removes the customer (and its saved card) from Stripe when an account is deleted. */
export async function deleteStripeCustomer(stripe: Stripe | null, customerId: string | null) {
  if (!stripe || !customerId) return;
  try {
    await stripe.customers.del(customerId);
  } catch (err) {
    console.warn("[spendwatch] Could not delete Stripe customer", customerId, err instanceof Error ? err.message : err);
  }
}
