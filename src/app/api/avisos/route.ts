import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { runScheduledAlerts } from "@/lib/push/server";

export const dynamic = "force-dynamic";

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Avisos programados (recordatorio antes de la hora y atrasado). Lo llama un cron cada pocos minutos con
 * `Authorization: Bearer <CRON_SECRET>`; sin ese secreto no hace nada. Ver docs/notificaciones.md.
 */
async function handle(request: Request) {
  if (!process.env.CRON_SECRET) {
    return NextResponse.json({ ok: false, reason: "sin CRON_SECRET en el servidor" }, { status: 503 });
  }
  if (!authorized(request)) return NextResponse.json({ ok: false }, { status: 401 });
  try {
    const result = await runScheduledAlerts();
    return NextResponse.json(result, { status: result.ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Avisos programados:", error instanceof Error ? error.message : error);
    return NextResponse.json({ ok: false, reason: "error" }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
