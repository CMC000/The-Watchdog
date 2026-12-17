import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { CsvMappingError, parseCsv } from "@/lib/csv";
import { ingestRows } from "@/lib/ingest";
import { llmEnabled } from "@/lib/llm";
import { requireApiUser } from "@/lib/session";

export const runtime = "nodejs";

const MAX_BYTES = 10 * 1024 * 1024;

export async function POST(req: Request) {
  const auth = await requireApiUser(req);
  if (auth.error) return auth.error;
  const form = await req.formData();
  const files = form.getAll("file").filter((f): f is File => f instanceof File);
  if (files.length === 0) return NextResponse.json({ error: "No file uploaded (field name: file)" }, { status: 400 });

  const results = [];
  for (const file of files) {
    if (file.size > MAX_BYTES) {
      results.push({ file: file.name, error: "File larger than 10 MB" });
      continue;
    }
    try {
      const parsed = parseCsv(await file.text());
      const ingest = await ingestRows(getDb(), auth.user.id, parsed.rows, file.name);
      results.push({
        file: file.name,
        mapping: parsed.mapping,
        rowsParsed: parsed.rows.length,
        creditsSkipped: parsed.creditsSkipped,
        rejected: parsed.rejected.slice(0, 20),
        rejectedCount: parsed.rejected.length,
        ...ingest,
      });
    } catch (err) {
      if (err instanceof CsvMappingError) {
        results.push({ file: file.name, error: err.message, headersFound: err.headers });
      } else {
        console.error(err);
        results.push({ file: file.name, error: "Could not process this file" });
      }
    }
  }
  const status = results.every((r) => "error" in r) ? 400 : 200;
  return NextResponse.json({ results, llmFallback: llmEnabled() }, { status });
}
