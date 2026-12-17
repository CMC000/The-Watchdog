import { describe, expect, it } from "vitest";
import { computeAlerts } from "@/lib/anomalies";
import { generateDemoRows } from "@/lib/demo";
import { matchVendorRule, fallbackVendorName } from "@/lib/vendors";
import type { Category, Txn } from "@/lib/types";

const t = (month: string, vendor: string, dollars: number, cardholder = "A", category: Category = "AI/LLM"): Txn => ({
  date: `${month}-05`,
  month,
  rawMerchant: vendor.toUpperCase(),
  vendor,
  category,
  amountCents: Math.round(dollars * 100),
  cardholder,
});

const ofType = (txns: Txn[], type: string) => computeAlerts(txns).filter((a) => a.type === type);

describe("spike alert", () => {
  it("does not flag exactly +25% MoM", () => {
    expect(ofType([t("2026-01", "X", 400), t("2026-02", "X", 500)], "spike")).toHaveLength(0);
  });
  it("flags > +25% MoM", () => {
    const [a] = ofType([t("2026-01", "X", 400), t("2026-02", "X", 500.01)], "spike");
    expect(a.month).toBe("2026-02");
    expect(a.detail).toMatchObject({ triggeredBy: ["mom"] });
  });
  it("ignores tiny % changes under the $50 noise floor", () => {
    expect(ofType([t("2026-01", "X", 10), t("2026-02", "X", 15)], "spike")).toHaveLength(0);
  });
  it("flags > $500 above the 3-month rolling average even when MoM < 25%", () => {
    // avg(4000, 4000, 4400) = 4133.33 ; 5000 - 4133.33 > 500 ; MoM = 13.6%
    const txns = [t("2026-01", "X", 4000), t("2026-02", "X", 4000), t("2026-03", "X", 4400), t("2026-04", "X", 5000)];
    const spikes = ofType(txns, "spike");
    expect(spikes).toHaveLength(1);
    expect(spikes[0].detail).toMatchObject({ triggeredBy: ["avg"], avgCents: 413333 });
    expect(spikes[0].wasteCents).toBe(500000 - 440000);
  });
  it("does not flag exactly $500 above average", () => {
    const txns = [t("2026-01", "X", 4000), t("2026-02", "X", 4000), t("2026-03", "X", 4000), t("2026-04", "X", 4500)];
    expect(ofType(txns, "spike")).toHaveLength(0);
  });
  it("treats missing months as $0 in the rolling window", () => {
    const txns = [t("2026-01", "X", 900), t("2026-04", "X", 900), t("2026-03", "Y", 1, "A", "Cloud")];
    // 2026-04: prev(03)=0, window(01,02,03)=900/3=300 -> 900-300 = 600 > 500
    expect(ofType(txns, "spike").map((a) => a.month)).toEqual(["2026-04"]);
  });
});

describe("shadow / duplicate alert", () => {
  it("flags 2+ cardholders on one vendor in a month; waste = all but the top payer", () => {
    const txns = [t("2026-01", "Figma", 45, "Priya"), t("2026-01", "Figma", 15, "Dana"), t("2026-01", "Figma", 15, "Taylor")];
    const [a] = ofType(txns, "duplicate");
    expect(a.wasteCents).toBe(3000);
    expect(a.detail).toMatchObject({ cardholders: [{ name: "Priya" }, { name: "Dana" }, { name: "Taylor" }] });
  });
  it("ignores Unknown cardholder and single-cardholder vendors", () => {
    expect(ofType([t("2026-01", "Figma", 45, "Priya"), t("2026-01", "Figma", 15, "Unknown")], "duplicate")).toHaveLength(0);
  });
  it("only compares within the same month", () => {
    expect(ofType([t("2026-01", "Figma", 45, "Priya"), t("2026-02", "Figma", 15, "Dana")], "duplicate")).toHaveLength(0);
  });
});

describe("new recurring alert", () => {
  it("flags first appearance > $50 after the dataset's first month", () => {
    const txns = [t("2026-01", "AWS", 100, "A", "Cloud"), t("2026-02", "ElevenLabs", 99)];
    expect(ofType(txns, "new_recurring").map((a) => a.vendor)).toEqual(["ElevenLabs"]);
  });
  it("does not flag $50 exactly, or vendors in the first month", () => {
    const txns = [t("2026-01", "AWS", 100, "A", "Cloud"), t("2026-02", "Cheap", 50)];
    expect(ofType(txns, "new_recurring")).toHaveLength(0);
  });
  it("excludes the Other category entirely", () => {
    const txns = [t("2026-01", "AWS", 100, "A", "Cloud"), t("2026-02", "Uber", 500, "A", "Other"), t("2026-02", "Uber", 50, "B", "Other")];
    expect(computeAlerts(txns)).toHaveLength(0);
  });
});

describe("demo dataset", () => {
  const ref = new Date("2026-12-17T12:00:00Z");
  const rows = generateDemoRows(ref);
  const txns: Txn[] = rows.map((r) => {
    const res = matchVendorRule(r.rawMerchant) ?? { vendor: fallbackVendorName(r.rawMerchant), category: "Other" as Category };
    return { ...r, month: r.date.slice(0, 7), vendor: res.vendor, category: res.category };
  });
  const alerts = computeAlerts(txns);

  it("is deterministic and spans 6 months", () => {
    expect(generateDemoRows(ref)).toEqual(rows);
    expect(new Set(txns.map((x) => x.month)).size).toBe(6);
    expect(rows.length).toBeGreaterThan(200);
  });
  it("contains exactly one spike: OpenAI in the final month", () => {
    const spikes = alerts.filter((a) => a.type === "spike");
    expect(spikes.map((a) => `${a.vendor}|${a.month}`)).toEqual(["OpenAI|2026-11"]);
    expect(spikes[0].detail).toMatchObject({ triggeredBy: ["mom", "avg"] });
  });
  it("contains Figma and Notion duplicates (3 redundant subscriptions) for the last 3 months", () => {
    const dups = alerts.filter((a) => a.type === "duplicate");
    expect(new Set(dups.map((a) => a.vendor))).toEqual(new Set(["Figma", "Notion"]));
    const nov = dups.filter((a) => a.month === "2026-11");
    const redundant = nov.reduce((n, a) => n + (a.detail.kind === "duplicate" ? a.detail.cardholders.length - 1 : 0), 0);
    expect(redundant).toBe(3);
    expect(dups).toHaveLength(6);
  });
  it("flags ElevenLabs as new recurring", () => {
    expect(alerts.filter((a) => a.type === "new_recurring").map((a) => `${a.vendor}|${a.month}`)).toEqual(["ElevenLabs|2026-10"]);
  });
});
