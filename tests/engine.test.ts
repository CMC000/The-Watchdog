import { describe, expect, it } from "vitest";
import { computeAlerts } from "@/lib/anomalies";
import { generateDemoRows } from "@/lib/demo";
import { alertEvidence, buildDashboard, dedupeKeys, EVIDENCE_LIMIT, normalizeRows, type AlertRow } from "@/lib/engine";
import { getDemoPreview } from "@/lib/demoPreview";

const REF = new Date("2026-12-15T12:00:00Z");

function demoDashboard(statuses: Record<string, AlertRow["status"]> = {}) {
  const txns = normalizeRows(generateDemoRows(REF));
  const alerts: AlertRow[] = computeAlerts(txns).map((a, i) => ({ ...a, id: i, status: statuses[a.key] ?? "open" }));
  return { txns, dash: buildDashboard(txns, alerts) };
}

describe("normalizeRows", () => {
  it("categorises known vendors with the rules dictionary", () => {
    const [t] = normalizeRows([{ date: "2026-11-03", rawMerchant: "OPENAI *API", amountCents: 1200, cardholder: "Ana" }]);
    expect(t).toMatchObject({ vendor: "OpenAI", category: "AI/LLM", month: "2026-11" });
  });
  it("puts unknown merchants in Other with a cleaned-up name", () => {
    const [t] = normalizeRows([{ date: "2026-11-03", rawMerchant: "SQ *BLUE BOTTLE COFFEE 123", amountCents: 450, cardholder: "Ana" }]);
    expect(t.category).toBe("Other");
    expect(t.vendor.length).toBeGreaterThan(0);
  });
});

describe("dedupeKeys", () => {
  it("keeps identical rows within one file apart, and is stable across re-uploads", () => {
    const row = { date: "2026-11-03", rawMerchant: "FIGMA", amountCents: 1500, cardholder: "Ana" };
    const first = dedupeKeys([row, row]);
    expect(new Set(first).size).toBe(2);
    expect(dedupeKeys([row, row])).toEqual(first);
  });
});

describe("buildDashboard", () => {
  it("matches the landing-page preview numbers for the demo data", () => {
    const { dash } = demoDashboard();
    const preview = getDemoPreview(REF);
    expect(dash.month).toBe(preview.month);
    expect(dash.kpis.saasSpendCents).toBe(preview.saasSpendCents);
    expect(dash.kpis.prevSaasSpendCents).toBe(preview.prevSaasSpendCents);
    expect(dash.kpis.flaggedWasteCents).toBe(preview.flaggedWasteCents);
    expect(dash.kpis.activeAlerts).toBe(3);
    expect(dash.txnCount).toBe(296);
  });
  it("excludes dismissed alerts from flagged waste and counts cancellations", () => {
    const base = demoDashboard().dash;
    const figma = base.alerts.find((a) => a.month === base.month && a.vendor === "Figma")!;
    const key = computeAlerts(normalizeRows(generateDemoRows(REF))).find((a) => a.month === figma.month && a.vendor === "Figma" && a.type === figma.type)!.key;
    const cancelled = demoDashboard({ [key]: "cancel" }).dash;
    expect(cancelled.kpis.cancelWasteCents).toBe(figma.wasteCents);
    expect(cancelled.kpis.activeAlerts).toBe(2);
    const dismissed = demoDashboard({ [key]: "dismissed" }).dash;
    expect(dismissed.kpis.flaggedWasteCents).toBe(base.kpis.flaggedWasteCents - figma.wasteCents);
  });
  it("falls back to the latest month when the requested one is unknown", () => {
    const txns = normalizeRows(generateDemoRows(REF));
    expect(buildDashboard(txns, [], "1999-01").month).toBe("2026-11");
    expect(buildDashboard(txns, [], "2026-09").month).toBe("2026-09");
  });
});

describe("alertEvidence", () => {
  const t = (date: string, rawMerchant: string, amountCents: number, cardholder: string) =>
    normalizeRows([{ date, rawMerchant, amountCents, cardholder }])[0];

  it("returns only that vendor's charges in that month, by date", () => {
    const txns = [
      t("2026-11-20", "OPENAI *API", 9000, "Ana"),
      t("2026-11-02", "OPENAI *API", 4000, "Ben"),
      t("2026-10-15", "OPENAI *API", 3000, "Ana"),
      t("2026-11-05", "FIGMA", 1500, "Ana"),
    ];
    const ev = alertEvidence(txns, { type: "spike", vendor: "OpenAI", month: "2026-11" });
    expect(ev.count).toBe(2);
    expect(ev.lines.map((l) => [l.date, l.amountCents, l.cardholder])).toEqual([
      ["2026-11-02", 4000, "Ben"],
      ["2026-11-20", 9000, "Ana"],
    ]);
    expect(ev.lines[0].rawMerchant).toBe("OPENAI *API");
  });

  it("groups duplicate-seat evidence by cardholder", () => {
    const txns = [
      t("2026-11-01", "FIGMA", 1500, "Zoe"),
      t("2026-11-03", "FIGMA", 1500, "Ana"),
      t("2026-11-09", "FIGMA", 1500, "Zoe"),
    ];
    const ev = alertEvidence(txns, { type: "duplicate", vendor: "Figma", month: "2026-11" });
    expect(ev.lines.map((l) => `${l.cardholder} ${l.date}`)).toEqual(["Ana 2026-11-03", "Zoe 2026-11-01", "Zoe 2026-11-09"]);
  });

  it("caps the lines shown but reports the full count", () => {
    const txns = Array.from({ length: EVIDENCE_LIMIT + 5 }, (_, i) => t(`2026-11-${String((i % 28) + 1).padStart(2, "0")}`, "OPENAI *API", 100, "Ana"));
    const ev = alertEvidence(txns, { type: "spike", vendor: "OpenAI", month: "2026-11" });
    expect(ev.lines).toHaveLength(EVIDENCE_LIMIT);
    expect(ev.count).toBe(EVIDENCE_LIMIT + 5);
  });

  it("is attached to every dashboard alert, and adds up to the alert's spend", () => {
    const { dash } = demoDashboard();
    for (const a of dash.alerts) {
      expect(a.evidence!.count).toBeGreaterThan(0);
      expect(a.evidence!.lines.reduce((s, l) => s + l.amountCents, 0)).toBe(a.amountCents);
    }
  });
});
