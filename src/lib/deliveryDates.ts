import type { DeliveryPoint, Entrega } from "@/types";
import { capitalize } from "@/lib/utils";
import {
  LOCAL_POINT_ID,
  OTHER_POINT_ID,
  deliveryPoints,
  entregaAnticipacionDias,
  entregaFechasPorDia,
  entregaVentaLocal,
  entregas,
  zonaHoraria,
} from "@/lib/data/schedule";
import type { LocalSaleDay } from "@/lib/localSale";

export interface DeliveryDate {
  /** "AAAA-MM-DD" en hora local. */
  key: string;
  /** "Jueves 10 dic". */
  label: string;
  /** Día de la semana (0 = domingo … 6 = sábado). */
  weekday: number;
  /** Solo en HOY cuando hay venta local activa: con el lugar donde se vende ("" si no se escribió). */
  special?: { place: string; /** Hora final de la venta local ("20:00"), si se puso. */ endsAt?: string };
}

const weekdayFmt = new Intl.DateTimeFormat("es-MX", { weekday: "long" });
const monthFmt = new Intl.DateTimeFormat("es-MX", { month: "short" });

const pad = (n: number) => String(n).padStart(2, "0");
export const keyOfDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/**
 * La fecha y hora de `now` vistas en la zona horaria del negocio, como un Date "local" (para calcular días sin
 * depender de la zona del navegador o del servidor, que en Vercel es UTC).
 */
export function nowInZone(timeZone: string = zonaHoraria, now: Date = new Date()): Date {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(now);
  const n = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return new Date(n("year"), n("month") - 1, n("day"), n("hour"), n("minute"), n("second"));
}

/**
 * Fechas de entrega que se ofrecen a partir de `now` (hora local del navegador): por cada día de entrega
 * de `schedules`, sus próximas `perDay` fechas (por defecto solo la más cercana), en orden de fecha.
 * `leadDays` = días de anticipación: 1 → hoy ya no cuenta, la primera es mañana o después.
 */
export function upcomingDeliveryDates(
  now: Date,
  schedules: Entrega[] = entregas,
  leadDays: number = entregaAnticipacionDias,
  perDay: number = entregaFechasPorDia,
): DeliveryDate[] {
  const weekdays = [...new Set(schedules.flatMap((s) => s.weekdays))];
  const result: DeliveryDate[] = [];
  for (const weekday of weekdays) {
    let found = 0;
    // 7 días por semana: dentro de leadDays + 7 siempre cae cada día de la semana
    for (let offset = leadDays; found < perDay && offset < leadDays + 7 * perDay + 7; offset++) {
      const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
      if (date.getDay() !== weekday) continue;
      found++;
      result.push({
        key: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
        label: `${capitalize(weekdayFmt.format(date))} ${date.getDate()} ${monthFmt.format(date).replace(".", "")}`,
        weekday,
      });
    }
  }
  return result.sort((a, b) => a.key.localeCompare(b.key));
}

/**
 * Fechas de entrega a ofrecer: las de siempre y, si hay venta local activa HOY, la fecha de hoy al principio.
 * `now` ya viene en la zona horaria del negocio (ver `nowInZone`); una venta de otro día no se ofrece.
 */
export function deliveryDatesFor(now: Date, sale: LocalSaleDay | null): DeliveryDate[] {
  const regular = upcomingDeliveryDates(now);
  if (!sale || sale.day !== keyOfDate(now)) return regular;
  const label = `${capitalize(weekdayFmt.format(now))} ${now.getDate()} ${monthFmt.format(now).replace(".", "")}`;
  return [
    { key: sale.day, label: `${entregaVentaLocal.dayPrefix} · ${label}`, weekday: now.getDay(), special: sale.endsAt ? { place: sale.place, endsAt: sale.endsAt } : { place: sale.place } },
    ...regular,
  ];
}

/**
 * Fechas que aplican a un punto: solo las de sus días, más hoy si hay venta local (aplica a cualquier punto, sea
 * el día que sea). Sin punto fijo (aún sin elegir u "otra ubicación") se ofrecen todas.
 */
export function datesForPoint(dates: DeliveryDate[], point: DeliveryPoint | undefined): DeliveryDate[] {
  return point ? dates.filter((d) => d.special || point.weekdays.includes(d.weekday)) : dates;
}

/**
 * Fechas que aplican a la opción elegida en el selector: recoger en la venta local solo ofrece hoy; "otra ubicación"
 * no ofrece hoy (necesita confirmarse con tiempo); un punto fijo, sus días más hoy; sin elegir, todas.
 */
export function datesForPointId(dates: DeliveryDate[], pointId: string): DeliveryDate[] {
  if (pointId === LOCAL_POINT_ID) return dates.filter((d) => d.special);
  if (pointId === OTHER_POINT_ID) return dates.filter((d) => !d.special);
  return datesForPoint(dates, deliveryPoints.find((p) => p.id === pointId));
}
