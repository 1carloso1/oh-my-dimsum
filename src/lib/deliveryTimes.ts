import type { DeliveryPoint, Entrega } from "@/types";
import { capitalize } from "@/lib/utils";
import { deliveryPoints, entregaOtra, formatPlaces } from "@/lib/data/schedule";

/**
 * Horarios de entrega por punto, editables desde el panel.
 *  - `defaults`: la hora de siempre de cada punto ("15:00"), por id de punto (ver lib/data/schedule.ts).
 *  - `days`: ajustes para una fecha concreta: día "AAAA-MM-DD" → id de punto → hora.
 * Sin hora capturada se muestra el horario general de schedule.ts ("3 a 5 pm").
 */
export interface DeliveryTimes {
  defaults: Record<string, string>;
  days: Record<string, Record<string, string>>;
}

export const noTimes: DeliveryTimes = { defaults: {}, days: {} };

const timeRe = /^([01]\d|2[0-3]):([0-5]\d)$/;
const dayRe = /^\d{4}-\d{2}-\d{2}$/;

/** "15:00" o "15:00:00" (como la devuelve Postgres) → "15:00"; cualquier otra cosa → null. */
export function normalizeTime(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const short = value.length === 8 && value.endsWith(":00") ? value.slice(0, 5) : value;
  return timeRe.test(short) ? short : null;
}

const knownPoint = (id: string) => deliveryPoints.some((p) => p.id === id);

/** Convierte lo que llega de la base o de la red en horarios válidos (nunca se confía en la forma). */
export function parseDeliveryTimes(raw: unknown): DeliveryTimes {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const defaults: DeliveryTimes["defaults"] = {};
  const days: DeliveryTimes["days"] = {};
  if (r.defaults && typeof r.defaults === "object") {
    for (const [id, v] of Object.entries(r.defaults as Record<string, unknown>)) {
      const t = normalizeTime(v);
      if (t && knownPoint(id)) defaults[id] = t;
    }
  }
  if (r.days && typeof r.days === "object") {
    for (const [day, perPoint] of Object.entries(r.days as Record<string, unknown>)) {
      if (!dayRe.test(day) || !perPoint || typeof perPoint !== "object") continue;
      for (const [id, v] of Object.entries(perPoint as Record<string, unknown>)) {
        const t = normalizeTime(v);
        if (t && knownPoint(id)) (days[day] ??= {})[id] = t;
      }
    }
  }
  return { defaults, days };
}

/** Hora a la que se entrega en `pointId` ese día: el ajuste de la fecha, o la de siempre, o null si no hay. */
export function timeFor(times: DeliveryTimes, pointId: string, dayKey: string): string | null {
  return times.days[dayKey]?.[pointId] ?? times.defaults[pointId] ?? null;
}

/** "15:00" → "3:00 pm"; "00:30" → "12:30 am"; "12:00" → "12:00 pm". */
export function formatHour(time: string): string {
  const [h, m] = time.split(":").map(Number);
  const suffix = h >= 12 ? "pm" : "am";
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")} ${suffix}`;
}

/** Cómo se dice el horario de un punto en un día: "a las 3:00 pm" o, sin hora capturada, el general ("3 a 5 pm"). */
export function hoursText(point: DeliveryPoint | undefined, dayKey: string, times: DeliveryTimes): string {
  const t = point ? timeFor(times, point.id, dayKey) : null;
  return t ? `a las ${formatHour(t)}` : (point?.hours ?? "");
}

const lista = new Intl.ListFormat("es", { style: "long", type: "conjunction" });

const pointId = (city: string, place: string) => deliveryPoints.find((p) => p.city === city && p.label === place)?.id ?? "";

const pointOf = (city: string, place: string) => deliveryPoints.find((p) => p.city === city && p.label === place);

/** "3 a 5 pm" → minutos del día [900, 1020]; "10 am a 2 pm" también. Null si el texto no tiene esa forma. */
export function parseHoursRange(hours: string): [number, number] | null {
  const m = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:a|-|–)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/i.exec(hours.trim());
  if (!m) return null;
  const to = toMinutes(Number(m[4]), Number(m[5] ?? 0), m[6].toLowerCase());
  let from = toMinutes(Number(m[1]), Number(m[2] ?? 0), (m[3] ?? m[6]).toLowerCase());
  // "10 a 2 pm": sin am/pm en la primera hora, si queda después de la segunda es de la mañana
  if (!m[3] && from > to) from -= 12 * 60;
  return from < 0 || from > to ? null : [from, to];
}

function toMinutes(h: number, min: number, suffix: string): number {
  if (h < 1 || h > 12 || min > 59) return -1;
  return ((h % 12) + (suffix === "pm" ? 12 : 0)) * 60 + min;
}

const clock = (mins: number) => `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;

/** "15:00","20:00" → "3 a 8 pm"; "09:30","14:00" → "9:30 am a 2 pm"; la misma hora → "3 pm". */
export function formatRange(from: string, to: string): string {
  const short = (t: string) => formatHour(t).replace(":00", "");
  if (from === to) return short(from);
  const [a, b] = [short(from), short(to)];
  const suffix = (x: string) => x.slice(-2);
  return suffix(a) === suffix(b) ? `${a.slice(0, -3)} a ${b}` : `${a} a ${b}`;
}

/**
 * Los puntos de una zona agrupados por su hora de siempre: ["Office Depot y Sam's Club (3:00 pm)", "OXXO de la
 * Isabelica (5:00 pm)"]. Mientras no haya ninguna hora capturada van sin paréntesis; si ya hay alguna, los puntos sin
 * hora llevan el horario general ("Sam's Club (3 a 5 pm)").
 */
export function placeGroups(city: string, places: string[], times: DeliveryTimes): string[] {
  const anyTime = Object.keys(times.defaults).length > 0;
  const groups = new Map<string, { names: string[]; order: number }>();
  for (const place of places) {
    const p = pointOf(city, place);
    const t = (p && times.defaults[p.id]) || "";
    const label = t ? formatHour(t) : anyTime && p ? p.hours : "";
    // Orden: por hora de llegada (la del punto o, sin ella, la de inicio del horario general); sin horario al final
    const order = t ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3)) : (p && parseHoursRange(p.hours)?.[0]) || 24 * 60;
    const g = groups.get(label) ?? { names: [], order };
    g.names.push(place);
    groups.set(label, g);
  }
  return [...groups]
    .sort(([, a], [, b]) => a.order - b.order)
    .map(([label, g]) => (label ? `${formatPlaces(g.names)} (${label})` : formatPlaces(g.names)));
}

/**
 * Horario de un bloque de entregas: de la hora más próxima a la más lejana entre sus puntos ("3 a 8 pm"). Un punto sin
 * hora capturada cuenta con el horario general del bloque ("3 a 5 pm"). Sin ninguna hora capturada, el general tal cual.
 */
export function scheduleHours(e: Entrega, times: DeliveryTimes): string {
  const points = e.zones.flatMap((z) => z.places.map((p) => pointOf(z.city, p)));
  if (!points.some((p) => p && times.defaults[p.id])) return e.hours;
  const general = parseHoursRange(e.hours);
  const mins: number[] = [];
  for (const p of points) {
    const t = p && times.defaults[p.id];
    if (t) mins.push(Number(t.slice(0, 2)) * 60 + Number(t.slice(3)));
    else if (general) mins.push(...general);
    else return e.hours; // horario general que no se sabe leer: mejor no inventar un rango
  }
  return formatRange(clock(Math.min(...mins)), clock(Math.max(...mins)));
}

/** Un texto por horario para el inicio: "jueves y sábados, 3:00 pm y 5:00 pm" (o "…, 3 a 5 pm" sin horas capturadas). */
export function resumenConHoras(entregas: Entrega[], times: DeliveryTimes): string[] {
  return entregas.map((e) => `${e.days}, ${scheduleHours(e, times).replace(/ /g, " ")}`);
}

/** Respuesta de la FAQ "¿Dónde realizas entregas?" con la hora de cada punto. */
export function entregasParaFaqConHoras(entregas: Entrega[], times: DeliveryTimes): string {
  const fijos = entregas
    .map((e) => {
      const horario = `${capitalize(e.days)}, de ${scheduleHours(e, times)}.`;
      const zonas = e.zones.map((z) => `${z.city}: ${placeGroups(z.city, z.places, times).join("; ")}.`).join("\n");
      return `${horario}\n${zonas}`;
    })
    .join("\n\n");
  return entregaOtra ? `${fijos}\n${entregaOtra.label}: ${entregaOtra.detail}.` : fijos;
}

// ───────── Lectura desde Supabase ─────────

interface Query extends PromiseLike<{ data: unknown; error: { message: string } | null }> {
  gte(column: string, value: string): Query;
}
/** Lo mínimo del cliente de Supabase que se usa aquí (para poder probarlo sin base de datos). */
export interface DeliveryTimesReader {
  from(table: string): { select(columns: string): Query };
}

/**
 * Lee las horas de siempre y los ajustes de hoy en adelante. Si las tablas no existen todavía (falta correr el SQL de
 * horarios) o la consulta falla, regresa sin horarios y el mensaje del error, para que la página siga con el general.
 */
export async function readDeliveryTimes(
  db: DeliveryTimesReader,
  fromDay: string,
): Promise<{ times: DeliveryTimes; error: string | null }> {
  const [pointRows, dayRows] = await Promise.all([
    db.from("delivery_point_times").select("point_id, at"),
    db.from("delivery_day_times").select("day, point_id, at").gte("day", fromDay),
  ]);
  const error = pointRows.error?.message ?? dayRows.error?.message ?? null;
  if (error) return { times: noTimes, error };

  const defaults: Record<string, string> = {};
  for (const row of Array.isArray(pointRows.data) ? pointRows.data : []) {
    const r = row as Record<string, unknown>;
    if (typeof r.point_id === "string") defaults[r.point_id] = String(r.at ?? "");
  }
  const days: Record<string, Record<string, string>> = {};
  for (const row of Array.isArray(dayRows.data) ? dayRows.data : []) {
    const r = row as Record<string, unknown>;
    if (typeof r.day === "string" && typeof r.point_id === "string") (days[r.day] ??= {})[r.point_id] = String(r.at ?? "");
  }
  return { times: parseDeliveryTimes({ defaults, days }), error: null };
}
