/**
 * Accounts and sessions. Passwords: scrypt (node:crypto) with a per-user salt.
 * Sessions: random 32-byte token in an httpOnly cookie; only its SHA-256 is stored.
 */
import crypto from "node:crypto";
import { and, eq, gt, lt } from "drizzle-orm";
import type { DB } from "./db";
import { sessions, users } from "./schema";

const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64, maxmem: 64 * 1024 * 1024 };

function scrypt(password: string, salt: Buffer, keylen: number, opts: crypto.ScryptOptions): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    crypto.scrypt(password, salt, keylen, opts, (err, key) => (err ? reject(err) : resolve(key))),
  );
}

export const SESSION_COOKIE = "sw_session";
export const SESSION_TTL_DAYS = 30;
export const MIN_PASSWORD_LENGTH = 10;

export type User = typeof users.$inferSelect;

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16);
  const hash = await scrypt(password, salt, SCRYPT.keylen, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p, maxmem: SCRYPT.maxmem });
  return ["scrypt", SCRYPT.N, SCRYPT.r, SCRYPT.p, salt.toString("base64"), hash.toString("base64")].join("$");
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algo, n, r, p, saltB64, hashB64] = stored.split("$");
  if (algo !== "scrypt" || !hashB64) return false;
  const expected = Buffer.from(hashB64, "base64");
  const actual = await scrypt(password, Buffer.from(saltB64, "base64"), expected.length, {
    N: Number(n),
    r: Number(r),
    p: Number(p),
    maxmem: SCRYPT.maxmem,
  });
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

// Used to keep login timing the same whether or not the email exists.
let dummyHash: Promise<string> | null = null;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export type SignupResult = { ok: true; user: User } | { ok: false; error: string };

export async function createUser(db: DB, rawEmail: string, password: string): Promise<SignupResult> {
  const email = normalizeEmail(rawEmail);
  if (!isValidEmail(email)) return { ok: false, error: "Enter a valid email address." };
  if (password.length < MIN_PASSWORD_LENGTH) {
    return { ok: false, error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.` };
  }
  if (password.length > 200) return { ok: false, error: "Password is too long." };
  const passwordHash = await hashPassword(password);
  try {
    const user = db.insert(users).values({ email, passwordHash, createdAt: new Date().toISOString() }).returning().get();
    return { ok: true, user };
  } catch (err) {
    if (err instanceof Error && /UNIQUE/.test(err.message)) {
      return { ok: false, error: "An account with this email already exists. Try logging in." };
    }
    throw err;
  }
}

/** Returns the user only if the email exists and the password matches. Similar timing either way. */
export async function authenticate(db: DB, rawEmail: string, password: string): Promise<User | null> {
  const user = db.select().from(users).where(eq(users.email, normalizeEmail(rawEmail))).get();
  if (!user) {
    dummyHash ??= hashPassword("not-a-real-password");
    await verifyPassword(password, await dummyHash);
    return null;
  }
  return (await verifyPassword(password, user.passwordHash)) ? user : null;
}

const sha256 = (s: string) => crypto.createHash("sha256").update(s).digest("hex");

export function createSession(db: DB, userId: number, now = new Date()): { token: string; expiresAt: Date } {
  const token = crypto.randomBytes(32).toString("base64url");
  const expiresAt = new Date(now.getTime() + SESSION_TTL_DAYS * 86_400_000);
  db.insert(sessions).values({ tokenHash: sha256(token), userId, expiresAt: expiresAt.toISOString() }).run();
  // Opportunistic cleanup of expired sessions.
  db.delete(sessions).where(lt(sessions.expiresAt, now.toISOString())).run();
  return { token, expiresAt };
}

export function getUserBySessionToken(db: DB, token: string | undefined, now = new Date()): User | null {
  if (!token) return null;
  const row = db
    .select({ user: users })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, sha256(token)), gt(sessions.expiresAt, now.toISOString())))
    .get();
  return row?.user ?? null;
}

export function endSessionByToken(db: DB, token: string | undefined) {
  if (token) db.delete(sessions).where(eq(sessions.tokenHash, sha256(token))).run();
}

/** Local-development escape hatch for the card gate. Never honoured in production. */
export function devSkipCard(): boolean {
  return process.env.SPENDWATCH_DEV_SKIP_CARD === "1" && process.env.NODE_ENV !== "production";
}

export function hasVerifiedCard(user: User): boolean {
  return Boolean(user.cardVerifiedAt) || devSkipCard();
}
