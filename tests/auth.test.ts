import { describe, expect, it } from "vitest";
import { openDb } from "@/lib/db";
import {
  authenticate,
  createSession,
  createUser,
  endSessionByToken,
  getUserBySessionToken,
  hashPassword,
  verifyPassword,
} from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";

describe("passwords", () => {
  it("hashes with a random salt and verifies", async () => {
    const a = await hashPassword("correct horse battery");
    const b = await hashPassword("correct horse battery");
    expect(a).not.toBe(b);
    expect(a.startsWith("scrypt$")).toBe(true);
    expect(await verifyPassword("correct horse battery", a)).toBe(true);
    expect(await verifyPassword("wrong password!!", a)).toBe(false);
    expect(await verifyPassword("x", "garbage")).toBe(false);
  });
});

describe("accounts", () => {
  it("creates users, normalises email, rejects duplicates and weak passwords", async () => {
    const db = openDb(":memory:");
    const ok = await createUser(db, "  Ana@Example.COM ", "long enough pw");
    expect(ok.ok && ok.user.email).toBe("ana@example.com");
    expect(await createUser(db, "ana@example.com", "another long pw")).toMatchObject({ ok: false });
    expect(await createUser(db, "bob@example.com", "short")).toMatchObject({ ok: false });
    expect(await createUser(db, "not-an-email", "long enough pw")).toMatchObject({ ok: false });
  });

  it("authenticates only with the right password", async () => {
    const db = openDb(":memory:");
    await createUser(db, "ana@example.com", "long enough pw");
    expect((await authenticate(db, "ANA@example.com", "long enough pw"))?.email).toBe("ana@example.com");
    expect(await authenticate(db, "ana@example.com", "wrong password")).toBeNull();
    expect(await authenticate(db, "nobody@example.com", "long enough pw")).toBeNull();
  });
});

describe("sessions", () => {
  it("looks up by token, expires, and can be ended", async () => {
    const db = openDb(":memory:");
    const res = await createUser(db, "ana@example.com", "long enough pw");
    if (!res.ok) throw new Error("setup");
    const now = new Date("2026-12-01T00:00:00Z");
    const { token } = createSession(db, res.user.id, now);
    expect(getUserBySessionToken(db, token, now)?.id).toBe(res.user.id);
    expect(getUserBySessionToken(db, token + "x", now)).toBeNull();
    expect(getUserBySessionToken(db, undefined, now)).toBeNull();
    expect(getUserBySessionToken(db, token, new Date("2027-01-15T00:00:00Z"))).toBeNull(); // > 30 days
    endSessionByToken(db, token);
    expect(getUserBySessionToken(db, token, now)).toBeNull();
  });

  it("stores only a hash of the token", async () => {
    const db = openDb(":memory:");
    const res = await createUser(db, "ana@example.com", "long enough pw");
    if (!res.ok) throw new Error("setup");
    const { token } = createSession(db, res.user.id);
    const rows = db.$client.prepare("SELECT token_hash FROM sessions").all() as { token_hash: string }[];
    expect(rows[0].token_hash).not.toContain(token);
  });
});

describe("rate limiter", () => {
  it("allows N hits per window", () => {
    const t = 1_000_000;
    for (let i = 0; i < 5; i++) expect(rateLimit("k", 5, 1000, t + i).ok).toBe(true);
    expect(rateLimit("k", 5, 1000, t + 10).ok).toBe(false);
    expect(rateLimit("k", 5, 1000, t + 2000).ok).toBe(true);
  });
});
