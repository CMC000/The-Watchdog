"use client";
import { useCallback, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useDropzone } from "react-dropzone";

type UploadResult = {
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

export default function Toolbar({ llmEnabled, hasData }: { llmEnabled: boolean; hasData: boolean }) {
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
    const form = new FormData();
    files.forEach((f) => form.append("file", f));
    try {
      const res = await fetch("/api/upload", { method: "POST", body: form });
      const json = await res.json();
      setResults(json.results ?? [{ file: "upload", error: json.error ?? "Upload failed" }]);
      refresh();
    } catch {
      setResults([{ file: "upload", error: "Network error" }]);
    } finally {
      setBusy(null);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "text/csv": [".csv"], "application/vnd.ms-excel": [".csv"], "text/plain": [".csv", ".txt"] },
    multiple: true,
    disabled: busy !== null,
  });

  async function loadDemo() {
    if (hasData && !confirm("Loading demo data replaces all current transactions and alert statuses. Continue?")) return;
    setBusy("demo");
    setResults(null);
    const res = await fetch("/api/demo", { method: "POST" });
    const json = await res.json();
    setMessage(res.ok ? `Loaded ${json.inserted} demo transactions · ${json.alerts.total} alerts computed.` : "Failed to load demo data.");
    setBusy(null);
    refresh();
  }

  async function reset() {
    if (!confirm("Delete all transactions and alerts?")) return;
    setBusy("reset");
    setResults(null);
    await fetch("/api/reset", { method: "POST" });
    setMessage("All data cleared.");
    setBusy(null);
    refresh();
  }

  return (
    <section className="space-y-3">
      <div className="flex flex-col gap-3 md:flex-row">
        <div
          {...getRootProps()}
          className={`flex flex-1 cursor-pointer items-center justify-center rounded-xl border-2 border-dashed px-6 py-6 text-center text-sm transition ${
            isDragActive ? "border-blue-500 bg-blue-50" : "border-neutral-300 bg-white hover:border-neutral-400"
          }`}
        >
          <input {...getInputProps()} aria-label="Upload CSV" />
          {busy === "upload" ? (
            <span>Processing…</span>
          ) : (
            <span>
              <strong>Drop card CSV exports here</strong> or click to browse
              <span className="block text-xs text-neutral-500">
                Brex, Ramp, Stripe or bank exports · columns are auto-mapped · re-uploads are de-duplicated
                {llmEnabled ? " · LLM fallback on for unknown merchants" : ""}
              </span>
            </span>
          )}
        </div>
        <div className="flex gap-2 md:flex-col">
          <button
            onClick={loadDemo}
            disabled={busy !== null}
            className="flex-1 rounded-lg bg-neutral-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-neutral-700 disabled:opacity-50"
          >
            {busy === "demo" ? "Loading…" : "Load Demo Data"}
          </button>
          <button
            onClick={reset}
            disabled={busy !== null || !hasData}
            className="flex-1 rounded-lg border border-neutral-300 bg-white px-4 py-2.5 text-sm text-neutral-700 hover:bg-neutral-50 disabled:opacity-50"
          >
            Reset
          </button>
        </div>
      </div>

      {message && <p className="text-sm text-neutral-700" role="status">{message}</p>}
      {results && (
        <ul className="space-y-1 text-sm" role="status">
          {results.map((r, i) => (
            <li key={i} className={r.error ? "text-red-700" : "text-neutral-700"}>
              <strong>{r.file}:</strong>{" "}
              {r.error ? (
                <>
                  {r.error}
                  {r.headersFound && <> (found headers: {r.headersFound.join(", ") || "none"})</>}
                </>
              ) : (
                <>
                  {r.inserted} imported, {r.duplicatesSkipped} duplicates skipped, {r.creditsSkipped} refunds/credits ignored
                  {r.rejectedCount ? `, ${r.rejectedCount} unreadable rows` : ""}
                  {r.llmResolved ? `, ${r.llmResolved} merchants classified by LLM` : ""}
                  <span className="text-neutral-500">
                    {" "}· mapped{" "}
                    {Object.entries(r.mapping ?? {})
                      .filter(([, v]) => v)
                      .map(([k, v]) => `${k}←"${v}"`)
                      .join(", ")}
                  </span>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
