import type { OrderDetails, PaymentMethod } from "@/types";
import { formatHour, hoursText, noTimes, type DeliveryTimes } from "@/lib/deliveryTimes";
import { paymentMethods } from "@/lib/data/payments";
import { LOCAL_POINT_ID, OTHER_POINT_ID, deliveryPoints, entregaOtra, entregaVentaLocal } from "@/lib/data/schedule";
import { datesForPointId, type DeliveryDate } from "@/lib/deliveryDates";

export const emptyDetails: OrderDetails = { name: "", dayKey: "", pointId: "", otherPlace: "", payment: "", note: "" };

export const limits = { name: 60, otherPlace: 120, note: 300 } as const;

export type DetailField = "name" | "dayKey" | "pointId" | "otherPlace" | "payment";
export type DetailErrors = Partial<Record<DetailField, string>>;

/** Campos obligatorios para enviar el pedido. `dates` = fechas que se están ofreciendo (el día debe aplicar al punto elegido). */
export function validateDetails(details: OrderDetails, dates: DeliveryDate[]): DetailErrors {
  const errors: DetailErrors = {};
  if (details.name.trim().length < 2) errors.name = "Escribe tu nombre";
  if (!datesForPointId(dates, details.pointId).some((d) => d.key === details.dayKey)) errors.dayKey = "Elige un día de entrega";
  // "Recoger en la venta local" solo existe mientras hay venta local activa hoy
  const knownPoint =
    details.pointId === OTHER_POINT_ID ||
    deliveryPoints.some((p) => p.id === details.pointId) ||
    (details.pointId === LOCAL_POINT_ID && dates.some((d) => d.special));
  if (!knownPoint) errors.pointId = "Elige un punto de entrega";
  else if (details.pointId === OTHER_POINT_ID && details.otherPlace.trim().length < 3) {
    errors.otherPlace = "Escribe dónde te lo llevamos";
  }
  if (!paymentMethods.some((m) => m.id === details.payment)) errors.payment = "Elige cómo vas a pagar";
  return errors;
}

/** Limpia lo que viene de localStorage: nunca se confía en su forma. */
export function sanitizeDetails(raw: unknown): OrderDetails {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const text = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
  const pointId = text(r.pointId, 80);
  return {
    name: text(r.name, limits.name),
    dayKey: /^\d{4}-\d{2}-\d{2}$/.test(text(r.dayKey, 10)) ? text(r.dayKey, 10) : "",
    pointId:
      pointId === OTHER_POINT_ID || pointId === LOCAL_POINT_ID || deliveryPoints.some((p) => p.id === pointId) ? pointId : "",
    otherPlace: text(r.otherPlace, limits.otherPlace),
    payment: paymentMethods.some((m) => m.id === r.payment) ? (r.payment as PaymentMethod) : "",
    note: text(r.note, limits.note),
  };
}

/** Textos ya listos para el mensaje de WhatsApp. */
export interface OrderMessageInfo {
  name: string;
  /** "Jueves 10 dic, 3 a 5 pm" */
  delivery: string;
  /** "Sam's Club (Guadalupe, Zac.)" o "Otra ubicación: … (sujeto a …)" */
  place: string;
  /** Igual que `place` pero sin la aclaración de disponibilidad (es lo que se guarda en la base de datos). */
  placeShort: string;
  payment: string;
  note: string;
  /** true con "otra ubicación": el total no incluye el costo extra. */
  extraCost: boolean;
}

/** Convierte los datos elegidos en textos. Devuelve null si falta algo obligatorio. */
export function describeOrderInfo(
  details: OrderDetails,
  dates: DeliveryDate[],
  times: DeliveryTimes = noTimes,
): OrderMessageInfo | null {
  if (Object.keys(validateDetails(details, dates)).length > 0) return null;
  const date = dates.find((d) => d.key === details.dayKey)!;
  const other = details.pointId === OTHER_POINT_ID;
  const local = details.pointId === LOCAL_POINT_ID;
  const point = deliveryPoints.find((p) => p.id === details.pointId);
  // Hoy (venta local): el horario no es el fijo de los puntos, se acuerda por WhatsApp.
  const noFixedHours = other || date.special !== undefined;
  // Con hora final de la venta: recoger en la venta es "hasta las X"; en un punto, "después de las X"
  const endsAt = date.special?.endsAt;
  const specialHours = endsAt
    ? local
      ? `${date.label}, hasta las ${formatHour(endsAt)}`
      : `${date.label}, después de las ${formatHour(endsAt)} (horario por confirmar)`
    : null;
  const localPlace = [entregaVentaLocal.label, date.special?.place].filter(Boolean).join(": ");
  const placeShort = local
    ? localPlace
    : other
      ? `${entregaOtra?.label ?? "Otra ubicación"}: ${details.otherPlace.trim()}`
      : `${point!.label} (${point!.city})`;
  return {
    name: details.name.trim(),
    delivery: specialHours ?? (noFixedHours ? `${date.label} (horario por confirmar)` : `${date.label}, ${hoursText(point, date.key, times)}`),
    place: other ? `${placeShort} (${entregaOtra?.detail ?? "por confirmar"})` : placeShort,
    placeShort,
    payment: paymentMethods.find((m) => m.id === details.payment)!.label,
    note: details.note.trim(),
    extraCost: other,
  };
}
