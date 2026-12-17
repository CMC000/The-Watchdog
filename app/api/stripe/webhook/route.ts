import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { getDb } from "@/lib/db";
import { completeCardSetup, getStripe } from "@/lib/stripe";

export const runtime = "nodejs";

/** Stripe → SpendWatch. Signature-verified; marks a user verified even if they closed the tab before the redirect. */
export async function POST(req: Request) {
  const stripe = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !secret) return NextResponse.json({ error: "Stripe is not configured" }, { status: 503 });

  const signature = req.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "Missing signature" }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(await req.text(), signature, secret);
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  if (event.type === "checkout.session.completed" && event.data.object.mode === "setup") {
    const result = await completeCardSetup(getDb(), stripe, event.data.object.id);
    if (!result.ok) console.warn("[spendwatch] webhook card setup not applied:", result.reason);
  }
  return NextResponse.json({ received: true });
}
