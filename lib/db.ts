import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import * as schema from "./schema";

const DDL = `
CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  month TEXT NOT NULL,
  raw_merchant TEXT NOT NULL,
  vendor TEXT NOT NULL,
  category TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  cardholder TEXT NOT NULL,
  source_file TEXT NOT NULL,
  dedupe_hash TEXT NOT NULL UNIQUE
);
CREATE INDEX IF NOT EXISTS idx_txn_month ON transactions(month);
CREATE INDEX IF NOT EXISTS idx_txn_vendor ON transactions(vendor);
CREATE TABLE IF NOT EXISTS alerts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  alert_key TEXT NOT NULL UNIQUE,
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
CREATE TABLE IF NOT EXISTS merchant_cache (
  raw_key TEXT PRIMARY KEY,
  vendor TEXT NOT NULL,
  category TEXT NOT NULL,
  source TEXT NOT NULL
);
`;

export type DB = BetterSQLite3Database<typeof schema> & { $client: Database.Database };

export function openDb(file: string): DB {
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const sqlite = new Database(file);
  sqlite.pragma("journal_mode = WAL");
  sqlite.exec(DDL);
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
