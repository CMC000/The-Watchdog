import { sqliteTable, text, integer, index, uniqueIndex } from "drizzle-orm/sqlite-core";

export const users = sqliteTable("users", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  stripeCustomerId: text("stripe_customer_id"),
  paymentMethodId: text("payment_method_id"),
  cardBrand: text("card_brand"),
  cardLast4: text("card_last4"),
  cardVerifiedAt: text("card_verified_at"),
  createdAt: text("created_at").notNull(),
});

export const sessions = sqliteTable("sessions", {
  tokenHash: text("token_hash").primaryKey(),
  userId: integer("user_id").notNull(),
  expiresAt: text("expires_at").notNull(),
});

export const transactions = sqliteTable(
  "transactions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id").notNull(),
    date: text("date").notNull(),
    month: text("month").notNull(),
    rawMerchant: text("raw_merchant").notNull(),
    vendor: text("vendor").notNull(),
    category: text("category").notNull(),
    amountCents: integer("amount_cents").notNull(),
    cardholder: text("cardholder").notNull(),
    sourceFile: text("source_file").notNull(),
    dedupeHash: text("dedupe_hash").notNull(),
  },
  (t) => [uniqueIndex("uq_txn_user_hash").on(t.userId, t.dedupeHash), index("idx_txn_user_month").on(t.userId, t.month)],
);

export const alerts = sqliteTable(
  "alerts",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id").notNull(),
    alertKey: text("alert_key").notNull(),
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
  },
  (t) => [uniqueIndex("uq_alert_user_key").on(t.userId, t.alertKey)],
);

export const merchantCache = sqliteTable(
  "merchant_cache",
  {
    userId: integer("user_id").notNull(),
    rawKey: text("raw_key").notNull(),
    vendor: text("vendor").notNull(),
    category: text("category").notNull(),
    source: text("source").notNull(),
  },
  (t) => [uniqueIndex("uq_cache_user_key").on(t.userId, t.rawKey)],
);
