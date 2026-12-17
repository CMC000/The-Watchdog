import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { alerts } from "@/lib/schema";
import { ALERT_STATUSES, type AlertStatus } from "@/lib/types";

export const runtime = "nodejs";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = Number((await ctx.params).id);
  const body = (await req.json().catch(() => ({}))) as { status?: string };
  if (!Number.isInteger(id) || !ALERT_STATUSES.includes(body.status as AlertStatus)) {
    return NextResponse.json({ error: `status must be one of ${ALERT_STATUSES.join(", ")}` }, { status: 400 });
  }
  const res = getDb()
    .update(alerts)
    .set({ status: body.status!, updatedAt: new Date().toISOString() })
    .where(eq(alerts.id, id))
    .run();
  if (res.changes === 0) return NextResponse.json({ error: "Alert not found" }, { status: 404 });
  return NextResponse.json({ ok: true, id, status: body.status });
}
