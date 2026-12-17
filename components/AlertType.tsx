import type { AlertType } from "@/lib/types";

export const ALERT_META: Record<AlertType, { label: string; text: string; tint: string; rule: string }> = {
  spike: {
    label: "Spike",
    text: "text-spike",
    tint: "bg-spike-tint",
    rule: "Spend jumps more than 25% on last month, or more than $500 above its 3-month average.",
  },
  duplicate: {
    label: "Duplicate seats",
    text: "text-dup",
    tint: "bg-dup-tint",
    rule: "The same tool is paid for on two or more people's cards in the same month.",
  },
  new_recurring: {
    label: "New subscription",
    text: "text-new",
    tint: "bg-new-tint",
    rule: "A vendor you have never paid before shows up with more than $50 of spend.",
  },
};

export function AlertIcon({ type, className = "" }: { type: AlertType; className?: string }) {
  const common = { width: 14, height: 14, viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true, className };
  if (type === "spike") return <svg {...common}><path d="M2 12h3l2-3 2 2 5-7" /><path d="M10.5 4H14v3.5" /></svg>;
  if (type === "duplicate") return <svg {...common}><rect x="2" y="5" width="9" height="9" rx="2" /><path d="M5 2.5h6.5A2.5 2.5 0 0 1 14 5v6.5" /></svg>;
  return <svg {...common}><circle cx="8" cy="8" r="6" /><path d="M8 5v6M5 8h6" /></svg>;
}

export function AlertBadge({ type }: { type: AlertType }) {
  const m = ALERT_META[type];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[12.5px] font-medium ${m.tint} ${m.text}`}>
      <AlertIcon type={type} />
      {m.label}
    </span>
  );
}
