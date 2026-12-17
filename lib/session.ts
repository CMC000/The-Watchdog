/** Request-bound helpers (Next.js cookies/headers). Kept apart from lib/auth.ts so that stays unit-testable. */
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { getDb } from "./db";
import { createSession, endSessionByToken, getUserBySessionToken, hasVerifiedCard, SESSION_COOKIE, type User } from "./auth";

export async function getCurrentUser(): Promise<User | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return getUserBySessionToken(getDb(), token);
}

export async function startSession(userId: number) {
  const { token, expiresAt } = createSession(getDb(), userId);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function endSession() {
  const jar = await cookies();
  endSessionByToken(getDb(), jar.get(SESSION_COOKIE)?.value);
  jar.set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
}

/** For pages: redirects to /login or /verify-card when not allowed. */
export async function requirePageUser(opts: { verified: boolean }): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (opts.verified && !hasVerifiedCard(user)) redirect("/verify-card");
  return user;
}

/** Public base URL used for Stripe redirect URLs. APP_URL is required in production. */
export async function getAppUrl(): Promise<string> {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/+$/, "");
  if (process.env.NODE_ENV === "production") throw new Error("APP_URL must be set in production");
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host") ?? "localhost:3000"}`;
}

function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // non-browser clients; browsers always send Origin on POST/PATCH fetches
  const expected = process.env.APP_URL ? new URL(process.env.APP_URL).host : req.headers.get("host");
  try {
    return new URL(origin).host === expected;
  } catch {
    return false;
  }
}

/** For API routes: returns the user, or a ready-made 401/403 response. */
export async function requireApiUser(
  req: Request,
  opts: { verified: boolean } = { verified: true },
): Promise<{ user: User; error?: undefined } | { user?: undefined; error: NextResponse }> {
  if (req.method !== "GET" && !sameOrigin(req)) {
    return { error: NextResponse.json({ error: "Cross-origin request rejected" }, { status: 403 }) };
  }
  const user = await getCurrentUser();
  if (!user) return { error: NextResponse.json({ error: "Not signed in" }, { status: 401 }) };
  if (opts.verified && !hasVerifiedCard(user)) {
    return { error: NextResponse.json({ error: "Verify a payment card to use SpendWatch" }, { status: 403 }) };
  }
  return { user };
}
