import { beforeAll, describe, expect, it, vi } from "vitest";
import { openDb, type DB } from "@/lib/db";
import { createUser, type User } from "@/lib/auth";
import { ingestRows, resetUserData } from "@/lib/ingest";
import { getDashboard } from "@/lib/queries";
import { generateDemoRows } from "@/lib/demo";

// Route handlers call getDb() and requireApiUser(); point both at this test's DB and user.
const state: { db?: DB; user?: User } = {};
vi.mock("@/lib/db", async (orig) => ({ ...(await orig<typeof import("@/lib/db")>()), getDb: () => state.db! }));
vi.mock("@/lib/session", () => ({ requireApiUser: async () => ({ user: state.user! }) }));

let ana: User, bob: User;

beforeAll(async () => {
  state.db = openDb(":memory:");
  const a = await createUser(state.db, "ana@example.com", "long enough pw");
  const b = await createUser(state.db, "bob@example.com", "long enough pw");
  if (!a.ok || !b.ok) throw new Error("setup");
  ana = a.user;
  bob = b.user;
  await ingestRows(state.db, ana.id, generateDemoRows(new Date("2026-12-17")), "demo.csv", { useLlm: false });
});

describe("per-user data isolation", () => {
  it("each user sees only their own transactions and alerts", async () => {
    const db = state.db!;
    expect(getDashboard(db, ana.id).txnCount).toBeGreaterThan(200);
    expect(getDashboard(db, ana.id).alerts.length).toBe(8);
    expect(getDashboard(db, bob.id).txnCount).toBe(0);
    expect(getDashboard(db, bob.id).alerts).toEqual([]);

    // Same rows for Bob are not "duplicates" of Ana's (dedupe is per user).
    const res = await ingestRows(db, bob.id, generateDemoRows(new Date("2026-12-17")).slice(0, 10), "x.csv", { useLlm: false });
    expect(res.inserted).toBe(10);
  });

  it("a user cannot change another user's alert status (404)", async () => {
    const { PATCH } = await import("@/app/api/alerts/[id]/route");
    const anaAlertId = getDashboard(state.db!, ana.id).alerts[0].id;
    const call = (user: User) => {
      state.user = user;
      return PATCH(
        new Request("http://localhost/api/alerts/" + anaAlertId, { method: "PATCH", body: JSON.stringify({ status: "dismissed" }) }),
        { params: Promise.resolve({ id: String(anaAlertId) }) },
      );
    };
    expect((await call(bob)).status).toBe(404);
    expect(getDashboard(state.db!, ana.id).alerts[0].status).toBe("open");
    expect((await call(ana)).status).toBe(200);
    expect(getDashboard(state.db!, ana.id).alerts.find((a) => a.id === anaAlertId)!.status).toBe("dismissed");
  });

  it("resetting one user's data leaves others untouched", () => {
    resetUserData(state.db!, bob.id);
    expect(getDashboard(state.db!, bob.id).txnCount).toBe(0);
    expect(getDashboard(state.db!, ana.id).txnCount).toBeGreaterThan(200);
  });

  it("deleting a user cascades to all their data", () => {
    state.db!.$client.prepare("DELETE FROM users WHERE id = ?").run(ana.id);
    const count = (t: string) =>
      (state.db!.$client.prepare(`SELECT COUNT(*) n FROM ${t} WHERE user_id = ?`).get(ana.id) as { n: number }).n;
    expect([count("transactions"), count("alerts"), count("merchant_cache")]).toEqual([0, 0, 0]);
  });
});
