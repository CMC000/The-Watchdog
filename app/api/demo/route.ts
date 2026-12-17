import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { generateDemoRows } from "@/lib/demo";
import { ingestRows, resetAll } from "@/lib/ingest";

export const runtime = "nodejs";

export async function POST() {
  const db = getDb();
  resetAll(db);
  // Demo is rules-only so it is fully deterministic regardless of LLM config.
  const result = await ingestRows(db, generateDemoRows(), "demo-data.csv", { useLlm: false });
  return NextResponse.json(result);
}
