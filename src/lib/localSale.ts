import { deliveryCities } from "@/lib/data/schedule";
import { normalizeTime } from "@/lib/deliveryTimes";

/**
 * Venta local: un día en que se vende en persona y también se aceptan pedidos en línea "para hoy"
 * (recoger en la venta o entregar en un punto al terminar). Se activa desde el panel (tabla `local_sale_days`).
 */
export interface LocalSaleDay {
  /** "AAAA-MM-DD" del día de la venta (hoy en la zona horaria del negocio). */
  day: string;
  /** Lugar donde se vende; "" si no se escribió. */
  place: string;
  /** Zona de los puntos de entrega donde cae la venta (una de `deliveryCities`); "" = "Otra". */
  city?: string;
  /** Hora final de la venta ("20:00"); "" o ausente si no se puso (entonces el horario es "por confirmar"). */
  endsAt?: string;
}

export const localSaleLimits = { place: 80 } as const;

const dayRe = /^\d{4}-\d{2}-\d{2}$/;

/** Convierte lo que llega de la base o de la red en una venta local válida, o null (nunca se confía en la forma). */
export function parseLocalSale(raw: unknown): LocalSaleDay | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.day !== "string" || !dayRe.test(r.day)) return null;
  const place = typeof r.place === "string" ? r.place.trim().slice(0, localSaleLimits.place) : "";
  const city = typeof r.city === "string" && deliveryCities.includes(r.city.trim()) ? r.city.trim() : "";
  const endsAt = normalizeTime(r.ends_at ?? r.endsAt) ?? "";
  // Sin hora no se agrega la clave: así la venta local de antes se ve exactamente igual
  return endsAt ? { day: r.day, place, city, endsAt } : { day: r.day, place, city };
}

/** Respuesta de `GET /api/venta-local`: `{ sale: { day, place } | null }`. */
export function parseLocalSaleResponse(json: unknown): LocalSaleDay | null {
  if (!json || typeof json !== "object") return null;
  return parseLocalSale((json as { sale?: unknown }).sale);
}

/** Estado que se muestra en el panel y la caja. */
export type LocalSaleStatus =
  | { state: "off" }
  | { state: "on"; place: string; city: string; since: string; endsAt: string }
  /** No se pudo consultar (casi siempre: falta correr el SQL de venta local). */
  | { state: "unavailable" };

/** Lee la fila de hoy de `local_sale_days` (con la sesión del personal) y dice si la venta local está activa. */
export function parseLocalSaleStatus(data: unknown, error: unknown): LocalSaleStatus {
  if (error) return { state: "unavailable" };
  const row = Array.isArray(data) ? data[0] : data;
  if (!row || typeof row !== "object") return { state: "off" };
  const r = row as Record<string, unknown>;
  if (r.ended_at) return { state: "off" };
  const sale = parseLocalSale(r);
  if (!sale) return { state: "off" };
  return {
    state: "on",
    place: sale.place,
    city: sale.city ?? "",
    since: typeof r.started_at === "string" ? r.started_at : "",
    endsAt: sale.endsAt ?? "",
  };
}
