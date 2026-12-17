"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { users } from "@/lib/schema";
import { authenticate, createUser, normalizeEmail, verifyPassword } from "@/lib/auth";
import { clearRateLimit, rateLimit } from "@/lib/ratelimit";
import { endSession, getAppUrl, getCurrentUser, startSession } from "@/lib/session";
import { deleteStripeCustomer, getStripe, startCardSetup } from "@/lib/stripe";

/** `email` is echoed back so the field survives React's post-submit form reset. */
export type FormState = { error?: string; email?: string } | undefined;

const WINDOW_MS = 15 * 60 * 1000;

async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
}

export async function signupAction(_: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "");
  const password = String(form.get("password") ?? "");
  const limited = rateLimit(`signup:${await clientIp()}`, 5, WINDOW_MS);
  if (!limited.ok) return { email, error: `Too many attempts. Try again in ${Math.ceil(limited.retryAfterSec / 60)} min.` };

  const result = await createUser(getDb(), email, password);
  if (!result.ok) return { email, error: result.error };
  await startSession(result.user.id);
  redirect("/verify-card");
}

export async function loginAction(_: FormState, form: FormData): Promise<FormState> {
  const email = normalizeEmail(String(form.get("email") ?? ""));
  const password = String(form.get("password") ?? "");
  const key = `login:${await clientIp()}:${email}`;
  const limited = rateLimit(key, 5, WINDOW_MS);
  if (!limited.ok) return { email, error: `Too many attempts. Try again in ${Math.ceil(limited.retryAfterSec / 60)} min.` };

  const user = await authenticate(getDb(), email, password);
  if (!user) return { email, error: "Email or password is incorrect." };
  clearRateLimit(key);
  await startSession(user.id);
  redirect("/app");
}

export async function logoutAction() {
  await endSession();
  redirect("/login");
}

export async function startVerificationAction(): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const stripe = getStripe();
  if (!stripe) return { error: "Card verification is not configured on this server (STRIPE_SECRET_KEY is missing)." };
  let url: string;
  try {
    url = await startCardSetup(getDb(), stripe, user, await getAppUrl());
  } catch (err) {
    console.error("[spendwatch] could not start Stripe Checkout", err);
    return { error: "Could not reach Stripe. Please try again." };
  }
  redirect(url);
}

export async function deleteAccountAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const password = String(form.get("password") ?? "");
  if (!(await verifyPassword(password, user.passwordHash))) return { error: "Password is incorrect." };

  await deleteStripeCustomer(getStripe(), user.stripeCustomerId);
  // Transactions, alerts, merchant cache and sessions cascade (foreign_keys = ON).
  getDb().delete(users).where(eq(users.id, user.id)).run();
  await endSession();
  redirect("/signup?deleted=1");
}
