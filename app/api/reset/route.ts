import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { resetUserData } from "@/lib/ingest";
import { requireApiUser } from "@/lib/session";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const auth = await requireApiUser(req);
  if (auth.error) return auth.error;
  resetUserData(getDb(), auth.user.id);
  return NextResponse.json({ ok: true });
}
