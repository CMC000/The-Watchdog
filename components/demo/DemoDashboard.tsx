"use client";
/**
 * The dashboard for the GitHub Pages build. Same engine and components as the server app,
 * but transactions and decisions live in this browser's localStorage. Nothing is uploaded.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CsvMappingError, parseCsv } from "@/lib/csv";
import { computeAlerts } from "@/lib/anomalies";
import { generateDemoRows } from "@/lib/demo";
import { buildDashboard, dedupeKeys, normalizeRows, type AlertRow } from "@/lib/engine";
import { monthLabel } from "@/lib/format";
import type { AlertStatus, Txn } from "@/lib/types";
import DemoShell from "@/components/demo/DemoShell";
import Toolbar, { type ToolbarActions, type UploadResult } from "@/components/Toolbar";
import KpiCards from "@/components/KpiCards";
import SpendChart from "@/components/SpendChart";
import AlertsTable from "@/components/AlertsTable";
import MonthSelect from "@/components/MonthSelect";

const STORAGE_KEY = "spendwatch-demo-v1";
const MAX_BYTES = 10 * 1024 * 1024;

interface DemoState {
  txns: Txn[];
  keys: string[]; // dedupe key of each stored transaction, so re-uploads are skipped
  statuses: Record<string, AlertStatus>; // alert key -> decision
}

const EMPTY: DemoState = { txns: [], keys: [], statuses: {} };

function load(): DemoState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY;
    const s = JSON.parse(raw) as DemoState;
    return Array.isArray(s.txns) && Array.isArray(s.keys) && s.statuses ? s : EMPTY;
  } catch {
    return EMPTY;
  }
}

function save(s: DemoState) {
  try {
    if (s.txns.length === 0) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    // Private browsing or a full quota: the demo still works for this visit.
  }
}

export default function DemoDashboard() {
  const [state, setState] = useState<DemoState>(EMPTY);
  const [ready, setReady] = useState(false);
  const [month, setMonth] = useState<string | undefined>();
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    setState(load());
    setReady(true);
  }, []);

  const commit = useCallback((next: DemoState) => {
    stateRef.current = next;
    setState(next);
    save(next);
  }, []);

  const { rows, keyById } = useMemo(() => {
    const computed = computeAlerts(state.txns);
    const rows: AlertRow[] = computed.map((a, i) => ({
      id: i,
      type: a.type,
      vendor: a.vendor,
      category: a.category,
      month: a.month,
      amountCents: a.amountCents,
      wasteCents: a.wasteCents,
      status: state.statuses[a.key] ?? "open",
      detail: a.detail,
    }));
    return { rows, keyById: computed.map((a) => a.key) };
  }, [state]);

  const data = useMemo(() => buildDashboard(state.txns, rows, month), [state.txns, rows, month]);

  const actions = useMemo<ToolbarActions>(
    () => ({
      async upload(files) {
        let next = stateRef.current;
        const results: UploadResult[] = [];
        for (const file of files) {
          if (file.size > MAX_BYTES) {
            results.push({ file: file.name, error: "File larger than 10 MB" });
            continue;
          }
          try {
            const parsed = parseCsv(await file.text());
            const seen = new Set(next.keys);
            const keys = dedupeKeys(parsed.rows);
            const fresh = parsed.rows.filter((_, i) => !seen.has(keys[i]));
            const freshKeys = keys.filter((k) => !seen.has(k));
            next = { ...next, txns: [...next.txns, ...normalizeRows(fresh)], keys: [...next.keys, ...freshKeys] };
            results.push({
              file: file.name,
              mapping: parsed.mapping as unknown as Record<string, string | undefined>,
              inserted: fresh.length,
              duplicatesSkipped: parsed.rows.length - fresh.length,
              creditsSkipped: parsed.creditsSkipped,
              rejectedCount: parsed.rejected.length,
            });
          } catch (err) {
            results.push(
              err instanceof CsvMappingError
                ? { file: file.name, error: err.message, headersFound: err.headers }
                : { file: file.name, error: "Could not process this file" },
            );
          }
        }
        commit(next);
        return results;
      },
      async loadDemo() {
        const parsed = generateDemoRows();
        const txns = normalizeRows(parsed);
        commit({ txns, keys: dedupeKeys(parsed), statuses: {} });
        setMonth(undefined);
        return `Loaded ${txns.length} sample transactions and found ${computeAlerts(txns).length} alerts.`;
      },
      async reset() {
        commit(EMPTY);
        setMonth(undefined);
        return "All transactions and decisions cleared from this browser.";
      },
    }),
    [commit],
  );

  const onStatusChange = useCallback(
    async (id: number, status: AlertStatus) => {
      const key = keyById[id];
      if (!key) return false;
      const cur = stateRef.current;
      commit({ ...cur, statuses: { ...cur.statuses, [key]: status } });
      return true;
    },
    [keyById, commit],
  );

  const empty = data.txnCount === 0;
  const label = empty ? "" : monthLabel(data.month, "long");

  return (
    <DemoShell actions={ready && !empty && <MonthSelect months={data.months} value={data.month} onChange={setMonth} />}>
      <div>
        <h1 className="display text-[28px] sm:text-[32px]">{empty ? "Try SpendWatch" : `Spend review, ${label}`}</h1>
        <p className="mt-1.5 max-w-[65ch] text-[15px] text-ink-muted">
          {empty
            ? "Load the sample data or drop in your own card export. Everything runs in this browser, and nothing is uploaded."
            : `${data.txnCount.toLocaleString("en-US")} transactions across ${data.months.length} months. Stored only in this browser.`}
        </p>
      </div>

      {ready && (
        <>
          <div className="mt-6">
            <Toolbar
              llmEnabled={false}
              hasData={!empty}
              actions={actions}
              resetConfirm="Clear all transactions and decisions from this browser?"
            />
          </div>
          {!empty && (
            <div className="mt-6 space-y-6">
              <KpiCards monthLabel={label} {...data.kpis} />
              <SpendChart data={data.chart} selectedMonth={data.month} />
              <AlertsTable alerts={data.alerts} month={data.month} onStatusChange={onStatusChange} />
            </div>
          )}
        </>
      )}
    </DemoShell>
  );
}
