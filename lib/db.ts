import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import * as schema from "./schema";

export const SCHEMA_VERSION = 2;

// v2: accounts + per-user data. Every data table carries user_id and cascades on user delete.
const DDL_V2 = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  stripe_customer_id TEXT,
  payment_method_id TEXT,
  card_brand TEXT,
  card_last4 TEXT,
  card_verified_at TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  month TEXT NOT NULL,
  raw_merchant TEXT NOT NULL,
  vendor TEXT NOT NULL,
  category TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  cardholder TEXT NOT NULL,
  source_file TEXT NOT NULL,
  dedupe_hash TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_txn_user_hash ON transactions(user_id, dedupe_hash);
CREATE INDEX IF NOT EXISTS idx_txn_user_month ON transactions(user_id, month);
CREATE TABLE IF NOT EXISTS alerts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  alert_key TEXT NOT NULL,
  type TEXT NOT NULL,
  vendor TEXT NOT NULL,
  category TEXT NOT NULL,
  month TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  waste_cents INTEGER NOT NULL,
  detail TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_alert_user_key ON alerts(user_id, alert_key);
CREATE TABLE IF NOT EXISTS merchant_cache (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  raw_key TEXT NOT NULL,
  vendor TEXT NOT NULL,
  category TEXT NOT NULL,
  source TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_cache_user_key ON merchant_cache(user_id, raw_key);
`;

export type DB = BetterSQLite3Database<typeof schema> & { $client: Database.Database };

function migrate(sqlite: Database.Database) {
  const version = sqlite.pragma("user_version", { simple: true }) as number;
  if (version >= SCHEMA_VERSION) return;
  sqlite.transaction(() => {
    if (version < 2) {
      // v0.1 tables were single-user (no user_id) and held only local demo/test data.
      sqlite.exec("DROP TABLE IF EXISTS transactions; DROP TABLE IF EXISTS alerts; DROP TABLE IF EXISTS merchant_cache;");
    }
    sqlite.exec(DDL_V2);
    sqlite.pragma(`user_version = ${SCHEMA_VERSION}`);
  })();
}

export function openDb(file: string): DB {
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const sqlite = new Database(file);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  migrate(sqlite);
  return drizzle(sqlite, { schema }) as DB;
}

// Reuse one connection across hot reloads in dev.
const g = globalThis as unknown as { __spendwatchDb?: DB };

export function getDb(): DB {
  if (!g.__spendwatchDb) {
    const file = process.env.SPENDWATCH_DB || path.join(process.cwd(), "data", "spendwatch.db");
    g.__spendwatchDb = openDb(file);
  }
  return g.__spendwatchDb;
}
