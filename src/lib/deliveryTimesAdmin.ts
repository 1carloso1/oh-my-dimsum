import type { DeliveryPoint } from "@/types";
import { deliveryPoints } from "@/lib/data/schedule";
import { keyOfDate } from "@/lib/deliveryDates";
import { capitalize } from "@/lib/utils";
import { normalizeTime } from "@/lib/deliveryTimes";

/** Cuántos días hacia adelante se pueden ajustar horarios por fecha. */
export const adjustHorizonDays = 35;

export type TimeChange =
  | { ok: true; pointId: string; day: string | null; /** null = quitar (vuelve al de siempre o al general) */ time: string | null }
  | { ok: false; error: string };

const dayRe = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Fecha "AAAA-MM-DD" → Date local a las 12:00 (evita saltos por horario de verano), o null si no es una fecha real. */
function parseKey(key: string): Date | null {
  const m = dayRe.exec(key);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12);
  return keyOfDate(d) === key ? d : null;
}

/**
 * Valida un cambio de horario que llega del navegador (nunca se confía en él): el punto debe existir, la hora ser
 * "HH:MM" (o vacía para quitarla) y, si es de una fecha, esa fecha ser de hoy en adelante (dentro del límite) y un día
 * en que ese punto entrega. `todayKey` es hoy en la zona horaria del negocio.
 */
export function validateTimeChange(input: { pointId: unknown; time: unknown; day?: unknown }, todayKey: string): TimeChange {
  const point = typeof input.pointId === "string" ? deliveryPoints.find((p) => p.id === input.pointId) : undefined;
  if (!point) return { ok: false, error: "Ese punto de entrega no existe." };

  let time: string | null = null;
  if (input.time !== "" && input.time != null) {
    time = normalizeTime(input.time);
    if (!time) return { ok: false, error: "La hora no es válida." };
  }

  if (input.day === undefined || input.day === null) return { ok: true, pointId: point.id, day: null, time };

  const day = typeof input.day === "string" ? parseKey(input.day) : null;
  const today = parseKey(todayKey);
  if (!day || !today) return { ok: false, error: "La fecha no es válida." };
  const diff = Math.round((day.getTime() - today.getTime()) / 86_400_000);
  if (diff < 0) return { ok: false, error: "Esa fecha ya pasó." };
  if (diff > adjustHorizonDays) return { ok: false, error: "Esa fecha todavía es muy lejana." };
  if (!point.weekdays.includes(day.getDay())) return { ok: false, error: "Ese punto no entrega ese día." };
  return { ok: true, pointId: point.id, day: keyOfDate(day), time };
}

const weekdayFmt = new Intl.DateTimeFormat("es-MX", { weekday: "long" });
const monthFmt = new Intl.DateTimeFormat("es-MX", { month: "short" });

export interface AdjustableDay {
  key: string;
  label: string;
}

/** Las próximas fechas en que `point` entrega (desde hoy, dentro del límite) para poder ajustarles la hora. */
export function adjustableDays(point: DeliveryPoint, todayKey: string): AdjustableDay[] {
  const today = parseKey(todayKey);
  if (!today) return [];
  const out: AdjustableDay[] = [];
  for (let i = 0; i <= adjustHorizonDays; i++) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i, 12);
    if (!point.weekdays.includes(d.getDay())) continue;
    out.push({
      key: keyOfDate(d),
      label: `${capitalize(weekdayFmt.format(d))} ${d.getDate()} ${monthFmt.format(d).replace(".", "")}`,
    });
  }
  return out;
}

interface Result {
  error: { message: string } | null;
}
interface Eq extends PromiseLike<Result> {
  eq(column: string, value: string): Eq;
}
/** Lo mínimo del cliente de Supabase que usa el guardado (para poder probarlo sin base de datos). */
export interface TimesWriter {
  from(table: string): {
    upsert(values: Record<string, unknown>, options: { onConflict: string }): PromiseLike<Result>;
    delete(): { eq(column: string, value: string): Eq };
  };
}

/** Guarda (o quita) la hora de siempre de un punto, o la de una fecha. */
export async function saveTimeChange(
  db: TimesWriter,
  change: Extract<TimeChange, { ok: true }>,
  who: string | null | undefined,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const fail = { ok: false as const, error: "No se pudo guardar el horario. ¿Ya corriste el SQL de horarios en Supabase?" };
  const table = change.day ? "delivery_day_times" : "delivery_point_times";
  if (change.time === null) {
    let q = db.from(table).delete().eq("point_id", change.pointId);
    if (change.day) q = q.eq("day", change.day);
    const { error } = await q;
    return error ? fail : { ok: true };
  }
  const row = {
    point_id: change.pointId,
    at: change.time,
    updated_by: who ?? null,
    updated_at: new Date().toISOString(),
    ...(change.day ? { day: change.day } : {}),
  };
  const { error } = await db.from(table).upsert(row, { onConflict: change.day ? "day,point_id" : "point_id" });
  return error ? fail : { ok: true };
}
