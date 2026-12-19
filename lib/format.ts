import type { AlertDetail } from "./anomalies";
import { formatUSD } from "./money";

export function monthLabel(month: string, style: "short" | "long" = "short"): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleString("en-US", {
    month: style === "short" ? "short" : "long",
    year: style === "short" ? "2-digit" : "numeric",
    timeZone: "UTC",
  });
}

export function alertReason(d: AlertDetail, amountCents: number): string {
  switch (d.kind) {
    case "spike": {
      const parts: string[] = [];
      if (d.momPct !== null) parts.push(`${d.momPct > 0 ? "+" : ""}${d.momPct}% MoM (from ${formatUSD(d.prevCents)})`);
      parts.push(`${formatUSD(amountCents - d.avgCents)} above 3-mo avg of ${formatUSD(d.avgCents)}`);
      return parts.join("; ");
    }
    case "duplicate":
      return `${d.cardholders.length} cardholders paying separately: ${d.cardholders
        .map((c) => `${c.name} (${formatUSD(c.cents)})`)
        .join(", ")}`;
    case "new_recurring":
      return `First seen ${d.firstDate} · ${d.charges} charge${d.charges === 1 ? "" : "s"} by ${d.cardholders.join(", ")}`;
  }
}

/**
 * Chart series. Each is at least 3:1 against white so bars stay readable, and none reuses an alert
 * colour (red spike, amber duplicate, teal new).
 */
export const CATEGORY_COLORS = {
  Cloud: "#257de0",
  "AI/LLM": "#e0601c",
  Productivity: "#00987a",
  DevTools: "#8a5cd0",
} as const;
