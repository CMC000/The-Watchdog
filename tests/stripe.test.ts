import { describe, expect, it, vi } from "vitest";
import type Stripe from "stripe";
import { eq } from "drizzle-orm";
import { openDb, type DB } from "@/lib/db";
import { createUser, hasVerifiedCard } from "@/lib/auth";
import { users } from "@/lib/schema";
import { completeCardSetup, startCardSetup } from "@/lib/stripe";

async function setup() {
  const db = openDb(":memory:");
  const res = await createUser(db, "ana@example.com", "long enough pw");
  if (!res.ok) throw new Error("setup");
  db.update(users).set({ stripeCustomerId: "cus_ana" }).where(eq(users.id, res.user.id)).run();
  return { db, userId: res.user.id };
}

function session(over: Record<string, unknown> = {}) {
  return {
    id: "cs_test_123",
    mode: "setup",
    status: "complete",
    customer: "cus_ana",
    client_reference_id: "1",
    setup_intent: { id: "seti_1", status: "succeeded", payment_method: { id: "pm_1", card: { brand: "visa", last4: "4242" } } },
    ...over,
  };
}

const fakeStripe = (s: unknown) =>
  ({ checkout: { sessions: { retrieve: vi.fn().mockResolvedValue(s) } } }) as unknown as Stripe;

const getUser = (db: DB, id: number) => db.select().from(users).where(eq(users.id, id)).get()!;

describe("completeCardSetup", () => {
  it("marks the user verified and stores only brand/last4/ids", async () => {
    const { db, userId } = await setup();
    const res = await completeCardSetup(db, fakeStripe(session()), "cs_test_123", userId);
    expect(res).toEqual({ ok: true, userId, brand: "visa", last4: "4242" });
    const u = getUser(db, userId);
    expect(u).toMatchObject({ paymentMethodId: "pm_1", cardBrand: "visa", cardLast4: "4242" });
    expect(hasVerifiedCard(u)).toBe(true);
    // idempotent: keeps the first verification time
    const first = u.cardVerifiedAt;
    await completeCardSetup(db, fakeStripe(session()), "cs_test_123");
    expect(getUser(db, userId).cardVerifiedAt).toBe(first);
  });

  it.each([
    ["incomplete session", { status: "open" }],
    ["payment-mode session", { mode: "payment" }],
    ["setup intent not succeeded", { setup_intent: { id: "seti_1", status: "requires_action", payment_method: "pm_1" } }],
    ["customer mismatch", { customer: "cus_mallory" }],
    ["no user reference", { client_reference_id: null }],
  ])("rejects %s", async (_, over) => {
    const { db, userId } = await setup();
    const res = await completeCardSetup(db, fakeStripe(session(over)), "cs_test_123", userId);
    expect(res.ok).toBe(false);
    expect(hasVerifiedCard(getUser(db, userId))).toBe(false);
  });

  it("rejects a session that belongs to another signed-in user", async () => {
    const { db, userId } = await setup();
    const res = await completeCardSetup(db, fakeStripe(session()), "cs_test_123", userId + 1);
    expect(res).toMatchObject({ ok: false, reason: expect.stringMatching(/different account/) });
  });

  it("rejects malformed session ids without calling Stripe", async () => {
    const { db } = await setup();
    const stripe = fakeStripe(session());
    expect((await completeCardSetup(db, stripe, "../../etc", 1)).ok).toBe(false);
    expect(stripe.checkout.sessions.retrieve).not.toHaveBeenCalled();
  });
});

describe("startCardSetup", () => {
  it("creates a customer once and a $0 card-only setup Checkout Session", async () => {
    const db = openDb(":memory:");
    const res = await createUser(db, "bob@example.com", "long enough pw");
    if (!res.ok) throw new Error("setup");
    const create = vi.fn().mockResolvedValue({ url: "https://checkout.stripe.com/c/pay/cs_test_x" });
    const stripe = {
      customers: { create: vi.fn().mockResolvedValue({ id: "cus_bob" }) },
      checkout: { sessions: { create } },
    } as unknown as Stripe;
    const url = await startCardSetup(db, stripe, res.user, "https://app.example.com");
    expect(url).toMatch(/^https:\/\/checkout\.stripe\.com/);
    expect(getUser(db, res.user.id).stripeCustomerId).toBe("cus_bob");
    expect(create.mock.calls[0][0]).toMatchObject({
      mode: "setup",
      customer: "cus_bob",
      allowed_payment_method_types: ["card"],
      client_reference_id: String(res.user.id),
      success_url: "https://app.example.com/verify-card/complete?session_id={CHECKOUT_SESSION_ID}",
    });
    await startCardSetup(db, stripe, getUser(db, res.user.id), "https://app.example.com");
    expect(stripe.customers.create).toHaveBeenCalledTimes(1);
  });
});
