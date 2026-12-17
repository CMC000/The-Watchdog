import crypto from "node:crypto";
import { eq, inArray, sql } from "drizzle-orm";
import type { DB } from "./db";
import { alerts, merchantCache, transactions } from "./schema";
import type { ParsedRow } from "./csv";
import { fallbackVendorName, matchVendorRule, merchantCacheKey, type Resolution } from "./vendors";
import { classifyMerchants } from "./llm";
import { computeAlerts, monthOf } from "./anomalies";
import type { Category, Txn } from "./types";

/** Resolution order: rules dictionary -> merchant_cache -> optional LLM -> "Other". */
export async function resolveMerchants(
  db: DB,
  rawMerchants: string[],
  opts: { useLlm?: boolean } = {},
): Promise<{ map: Map<string, Resolution>; llmResolved: number; unknown: number }> {
  const map = new Map<string, Resolution>();
  const unknownKeys = new Map<string, string>(); // cacheKey -> one sample raw string

  for (const raw of new Set(rawMerchants)) {
    const rule = matchVendorRule(raw);
    if (rule) map.set(raw, rule);
    else unknownKeys.set(merchantCacheKey(raw), raw);
  }

  let llmResolved = 0;
  if (unknownKeys.size) {
    const keys = [...unknownKeys.keys()];
    const cached = new Map(
      db.select().from(merchantCache).where(inArray(merchantCache.rawKey, keys)).all().map((r) => [r.rawKey, r]),
    );
    const misses = keys.filter((k) => !cached.has(k) || (cached.get(k)!.source === "unknown" && opts.useLlm !== false));
    const llm = opts.useLlm === false ? new Map() : await classifyMerchants(misses);
    for (const k of misses) {
      const hit = llm.get(k);
      const row = hit
        ? { rawKey: k, vendor: hit.vendor, category: hit.category, source: "llm" }
        : { rawKey: k, vendor: fallbackVendorName(unknownKeys.get(k)!), category: "Other", source: "unknown" };
      if (hit) llmResolved++;
      db.insert(merchantCache).values(row).onConflictDoUpdate({ target: merchantCache.rawKey, set: row }).run();
      cached.set(k, row);
    }
    for (const raw of rawMerchants) {
      if (map.has(raw)) continue;
      const c = cached.get(merchantCacheKey(raw))!;
      map.set(raw, { vendor: c.vendor, category: c.category as Category, source: c.source as Resolution["source"] });
    }
  }
  const unknown = [...map.values()].filter((r) => r.source === "unknown").length;
  return { map, llmResolved, unknown };
}

export function dedupeHash(r: ParsedRow, occurrence: number): string {
  return crypto
    .createHash("sha1")
    .update(`${r.date}|${r.rawMerchant}|${r.amountCents}|${r.cardholder}|${occurrence}`)
    .digest("hex");
}

export async function ingestRows(db: DB, rows: ParsedRow[], sourceFile: string, opts: { useLlm?: boolean } = {}) {
  const { map, llmResolved } = await resolveMerchants(db, rows.map((r) => r.rawMerchant), opts);
  let inserted = 0;
  const seen = new Map<string, number>(); // identical rows within one file are legit (e.g. 2 seats same day)
  db.$client.transaction(() => {
    for (const r of rows) {
      const base = `${r.date}|${r.rawMerchant}|${r.amountCents}|${r.cardholder}`;
      const occ = seen.get(base) ?? 0;
      seen.set(base, occ + 1);
      const res = map.get(r.rawMerchant)!;
      const result = db
        .insert(transactions)
        .values({
          date: r.date,
          month: monthOf(r.date),
          rawMerchant: r.rawMerchant,
          vendor: res.vendor,
          category: res.category,
          amountCents: r.amountCents,
          cardholder: r.cardholder,
          sourceFile,
          dedupeHash: dedupeHash(r, occ),
        })
        .onConflictDoNothing()
        .run();
      inserted += result.changes;
    }
  })();
  const alertsSummary = recomputeAlerts(db);
  return { inserted, duplicatesSkipped: rows.length - inserted, llmResolved, alerts: alertsSummary };
}

export function loadTxns(db: DB): Txn[] {
  return db
    .select()
    .from(transactions)
    .all()
    .map((t) => ({
      date: t.date,
      month: t.month,
      rawMerchant: t.rawMerchant,
      vendor: t.vendor,
      category: t.category as Category,
      amountCents: t.amountCents,
      cardholder: t.cardholder,
    }));
}

/**
 * Re-runs the deterministic engine over all stored transactions and upserts alerts by
 * alert_key. User-set statuses (dismissed / cancel) are preserved; open alerts that no
 * longer reproduce are removed.
 */
export function recomputeAlerts(db: DB) {
  const computed = computeAlerts(loadTxns(db));
  const now = new Date().toISOString();
  const keys = new Set(computed.map((a) => a.key));
  let created = 0;
  db.$client.transaction(() => {
    for (const a of computed) {
      const values = {
        alertKey: a.key,
        type: a.type,
        vendor: a.vendor,
        category: a.category,
        month: a.month,
        amountCents: a.amountCents,
        wasteCents: a.wasteCents,
        detail: JSON.stringify(a.detail),
        status: "open",
        createdAt: now,
        updatedAt: now,
      };
      const existing = db.select({ id: alerts.id }).from(alerts).where(eq(alerts.alertKey, a.key)).get();
      if (existing) {
        db.update(alerts)
          .set({ amountCents: a.amountCents, wasteCents: a.wasteCents, detail: values.detail, category: a.category })
          .where(eq(alerts.id, existing.id))
          .run();
      } else {
        db.insert(alerts).values(values).run();
        created++;
      }
    }
    const stale = db
      .select({ id: alerts.id, key: alerts.alertKey })
      .from(alerts)
      .where(eq(alerts.status, "open"))
      .all()
      .filter((r) => !keys.has(r.key))
      .map((r) => r.id);
    if (stale.length) db.delete(alerts).where(inArray(alerts.id, stale)).run();
  })();
  return { total: computed.length, created };
}

export function resetAll(db: DB) {
  db.$client.exec("DELETE FROM transactions; DELETE FROM alerts; DELETE FROM merchant_cache;");
  db.run(sql`DELETE FROM sqlite_sequence`);
}
