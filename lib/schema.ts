import { sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core";

export const transactions = sqliteTable(
  "transactions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    date: text("date").notNull(),
    month: text("month").notNull(),
    rawMerchant: text("raw_merchant").notNull(),
    vendor: text("vendor").notNull(),
    category: text("category").notNull(),
    amountCents: integer("amount_cents").notNull(),
    cardholder: text("cardholder").notNull(),
    sourceFile: text("source_file").notNull(),
    dedupeHash: text("dedupe_hash").notNull().unique(),
  },
  (t) => [index("idx_txn_month").on(t.month), index("idx_txn_vendor").on(t.vendor)],
);

export const alerts = sqliteTable("alerts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  alertKey: text("alert_key").notNull().unique(),
  type: text("type").notNull(),
  vendor: text("vendor").notNull(),
  category: text("category").notNull(),
  month: text("month").notNull(),
  amountCents: integer("amount_cents").notNull(),
  wasteCents: integer("waste_cents").notNull(),
  detail: text("detail").notNull(),
  status: text("status").notNull().default("open"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const merchantCache = sqliteTable("merchant_cache", {
  rawKey: text("raw_key").primaryKey(),
  vendor: text("vendor").notNull(),
  category: text("category").notNull(),
  source: text("source").notNull(),
});
