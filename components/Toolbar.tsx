"use client";
import { useCallback, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useDropzone } from "react-dropzone";
import { Button } from "@/components/ui/Button";

export type UploadResult = {
  file: string;
  error?: string;
  headersFound?: string[];
  mapping?: Record<string, string | undefined>;
  inserted?: number;
  duplicatesSkipped?: number;
  creditsSkipped?: number;
  rejectedCount?: number;
  llmResolved?: number;
};

function UploadIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M5 15v3a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-3" />
    </svg>
  );
}

function summary(r: UploadResult): string {
  const parts = [`${r.inserted} imported`];
  if (r.duplicatesSkipped) parts.push(`${r.duplicatesSkipped} already uploaded`);
  if (r.creditsSkipped) parts.push(`${r.creditsSkipped} refunds ignored`);
  if (r.rejectedCount) parts.push(`${r.rejectedCount} rows unreadable`);
  if (r.llmResolved) parts.push(`${r.llmResolved} merchants named by AI`);
  return parts.join(", ");
}

/** Where the data lives. The server app uses the API; the GitHub Pages demo keeps everything in the browser. */
export interface ToolbarActions {
  upload(files: File[]): Promise<UploadResult[]>;
  /** Returns the message to show. */
  loadDemo(): Promise<string>;
  reset(): Promise<string>;
}

const apiActions: ToolbarActions = {
  async upload(files) {
    const form = new FormData();
    files.forEach((f) => form.append("file", f));
    try {
      const res = await fetch("/api/upload", { method: "POST", body: form });
      const json = await res.json();
      return json.results ?? [{ file: "Upload", error: json.error ?? "Upload failed. Try again." }];
    } catch {
      return [{ file: "Upload", error: "Network error. Check your connection and try again." }];
    }
  },
  async loadDemo() {
    const res = await fetch("/api/demo", { method: "POST" });
    if (!res.ok) return "Could not load the sample data. Try again.";
    const json = await res.json();
    return `Loaded ${json.inserted} sample transactions and found ${json.alerts.total} alerts.`;
  },
  async reset() {
    await fetch("/api/reset", { method: "POST" });
    return "All transactions and alerts deleted.";
  },
};

export default function Toolbar({
  llmEnabled,
  hasData,
  actions = apiActions,
  resetConfirm = "Delete all your transactions and alerts?",
  heading,
  controls,
  children,
}: {
  llmEnabled: boolean;
  hasData: boolean;
  actions?: ToolbarActions;
  resetConfirm?: string;
  /** Page title block, shown left of the actions in one header row. */
  heading: ReactNode;
  /** Extra controls placed before the actions, such as the month picker. */
  controls?: ReactNode;
  /** The dashboard. With data loaded, a file dropped anywhere over it is imported. */
  children?: ReactNode;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<null | "upload" | "demo" | "reset">(null);
  const [results, setResults] = useState<UploadResult[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const refresh = () => startTransition(() => router.refresh());

  const onDrop = useCallback(async (files: File[]) => {
    if (!files.length) return;
    setBusy("upload");
    setMessage(null);
    try {
      setResults(await actions.upload(files));
      refresh();
    } finally {
      setBusy(null);
    }
  }, [actions]); // eslint-disable-line react-hooks/exhaustive-deps

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop,
    accept: { "text/csv": [".csv"], "application/vnd.ms-excel": [".csv"], "text/plain": [".csv", ".txt"] },
    multiple: true,
    noClick: true,
    // With data, the whole dashboard is the drop target; it must not become a keyboard stop.
    noKeyboard: hasData,
    disabled: busy !== null,
  });

  async function loadDemo() {
    if (hasData && !confirm("Loading the sample data replaces your current transactions and alert decisions. Continue?")) return;
    setBusy("demo");
    setResults(null);
    setMessage(await actions.loadDemo());
    setBusy(null);
    refresh();
  }

  async function reset() {
    if (!confirm(resetConfirm)) return;
    setBusy("reset");
    setResults(null);
    setMessage(await actions.reset());
    setBusy(null);
    refresh();
  }

  const dropHint = `Brex, Ramp, Stripe or bank CSVs. Columns are detected automatically${llmEnabled ? ", and unfamiliar merchants are named by AI" : ""}.`;

  const feedback = (message || results) && (
    <div className="mt-4 space-y-1.5">
      {message && (
        <p className="text-[14px] text-ink-muted" role="status">
          {message}
        </p>
      )}
      {results && (
        <ul className="space-y-1.5 text-[14px]" role="status">
          {results.map((r, i) => (
            <li key={i} className={r.error ? "text-spike" : "text-ink-muted"}>
              <span className="font-medium text-ink">{r.file}:</span>{" "}
              {r.error ? (
                <>
                  {r.error}
                  {r.headersFound && <> Found columns: {r.headersFound.join(", ") || "none"}.</>}
                </>
              ) : (
                <>
                  {summary(r)}.{" "}
                  <span className="text-ink-faint">
                    Matched{" "}
                    {Object.entries(r.mapping ?? {})
                      .filter(([, v]) => v)
                      .map(([k, v]) => `${k} to "${v}"`)
                      .join(", ")}
                    .
                  </span>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  if (hasData) {
    return (
      <div {...getRootProps({ tabIndex: -1 })} className="relative outline-none">
        <input {...getInputProps()} aria-label="Upload CSV files" />
        <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
          <div className="min-w-0">{heading}</div>
          <div className="flex flex-wrap items-center gap-2">
            {controls}
            <Button variant="secondary" onClick={open} disabled={busy !== null} title={dropHint}>
              <UploadIcon />
              {busy === "upload" ? "Importing…" : "Import CSV"}
            </Button>
            <Button variant="ghost" onClick={loadDemo} disabled={busy !== null}>
              {busy === "demo" ? "Loading…" : "Reload sample data"}
            </Button>
            <Button variant="ghost" onClick={reset} disabled={busy !== null}>
              Reset
            </Button>
          </div>
        </header>
        {feedback}
        <div className="mt-6">{children}</div>
        {isDragActive && (
          <div className="pointer-events-none fixed inset-3 z-50 grid place-items-center rounded-[20px] border-2 border-dashed border-cobalt bg-cobalt-tint/85 backdrop-blur-sm">
            <div className="text-center">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-[12px] bg-surface text-cobalt">
                <UploadIcon />
              </span>
              <p className="mt-4 text-[20px] font-semibold tracking-[-0.01em]">Drop to import</p>
              <p className="mt-1 text-[14px] text-ink-muted">{dropHint}</p>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div>
      <header>{heading}</header>
      <div
        {...getRootProps()}
        className={`mt-6 rounded-[14px] border border-dashed px-6 py-14 text-center transition-colors ${
          isDragActive ? "border-cobalt bg-cobalt-tint" : "border-line-strong bg-surface"
        }`}
      >
        <input {...getInputProps()} aria-label="Upload CSV files" />
        <div className="mx-auto max-w-md">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-[12px] bg-cobalt-tint text-cobalt">
            <UploadIcon />
          </span>
          <h2 className="mt-5 text-[20px] font-semibold tracking-[-0.01em]">
            {busy === "upload" ? "Importing…" : isDragActive ? "Drop to import" : "Drop your card export here"}
          </h2>
          <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">{dropHint}</p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Button onClick={loadDemo} disabled={busy !== null} size="lg">
              {busy === "demo" ? "Loading…" : "Load Demo Data"}
            </Button>
            <Button variant="secondary" size="lg" onClick={open} disabled={busy !== null}>
              Choose CSV files
            </Button>
          </div>
        </div>
      </div>
      {feedback}
    </div>
  );
}
