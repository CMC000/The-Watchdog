import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { generateDemoRows } from "@/lib/demo";
import { ingestRows, resetUserData } from "@/lib/ingest";
import { requireApiUser } from "@/lib/session";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const auth = await requireApiUser(req);
  if (auth.error) return auth.error;
  const db = getDb();
  resetUserData(db, auth.user.id);
  // Demo is rules-only so it is fully deterministic regardless of LLM config.
  const result = await ingestRows(db, auth.user.id, generateDemoRows(), "demo-data.csv", { useLlm: false });
  return NextResponse.json(result);
}
