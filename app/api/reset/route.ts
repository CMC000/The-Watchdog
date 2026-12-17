import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { resetAll } from "@/lib/ingest";

export const runtime = "nodejs";

export async function POST() {
  resetAll(getDb());
  return NextResponse.json({ ok: true });
}
