import { describe, expect, it } from "vitest";
import { computeAlerts } from "@/lib/anomalies";
import { generateDemoRows } from "@/lib/demo";
import { buildDashboard, dedupeKeys, normalizeRows, type AlertRow } from "@/lib/engine";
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
