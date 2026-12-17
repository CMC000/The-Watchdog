import { describe, expect, it, vi } from "vitest";
import Stripe from "stripe";

vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_dummy");
vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_test_secret");
vi.stubEnv("SPENDWATCH_DB", ":memory:");

const post = async (body: string, signature?: string) => {
  const { POST } = await import("@/app/api/stripe/webhook/route");
  return POST(
    new Request("http://localhost/api/stripe/webhook", {
      method: "POST",
      body,
      headers: signature ? { "stripe-signature": signature } : {},
    }),
  );
};

describe("Stripe webhook", () => {
  const payload = JSON.stringify({ id: "evt_1", object: "event", type: "customer.created", data: { object: {} } });

  it("rejects missing and forged signatures", async () => {
    expect((await post(payload)).status).toBe(400);
    expect((await post(payload, "t=1,v1=deadbeef")).status).toBe(400);
  });

  it("accepts a correctly signed event", async () => {
    const header = new Stripe("sk_test_dummy").webhooks.generateTestHeaderString({ payload, secret: "whsec_test_secret" });
    expect((await post(payload, header)).status).toBe(200);
  });
});
