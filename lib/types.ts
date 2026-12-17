export const CATEGORIES = ["Cloud", "AI/LLM", "Productivity", "DevTools", "Other"] as const;
export type Category = (typeof CATEGORIES)[number];
export const SAAS_CATEGORIES: Category[] = ["Cloud", "AI/LLM", "Productivity", "DevTools"];

export type AlertType = "spike" | "duplicate" | "new_recurring";
export type AlertStatus = "open" | "dismissed" | "cancel";
export const ALERT_STATUSES: AlertStatus[] = ["open", "dismissed", "cancel"];

/** A normalized, categorized transaction (amount in cents, positive = charge). */
export interface Txn {
  date: string; // YYYY-MM-DD
  month: string; // YYYY-MM
  rawMerchant: string;
  vendor: string;
  category: Category;
  amountCents: number;
  cardholder: string;
}
