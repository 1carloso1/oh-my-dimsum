import { deliveryPoints } from "@/lib/data/schedule";
import { formatHour } from "@/lib/deliveryTimes";
import { capitalize } from "@/lib/utils";

/** Lo que se muestra en la notificación del sistema. */
export interface PushMessage {
  title: string;
  body: string;
  /** A dónde lleva al tocarla. */
  url: string;
  /** Misma etiqueta = la nueva reemplaza a la anterior en vez de apilarse. */
  tag: string;
}

const weekdayFmt = new Intl.DateTimeFormat("es-MX", { weekday: "long", timeZone: "UTC" });
const monthFmt = new Intl.DateTimeFormat("es-MX", { month: "short", timeZone: "UTC" });

/** "2026-12-17" → "Jueves 17 dic". Cualquier otra cosa se regresa tal cual. */
export function dayLabel(key: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!m) return key;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12));
  return `${capitalize(weekdayFmt.format(d))} ${Number(m[3])} ${monthFmt.format(d).replace(".", "")}`;
}

/** El punto fijo al que corresponde el lugar guardado en el pedido ("Sam's Club (Guadalupe, Zac.)"), si es uno. */
export function pointOfPlace(place: string | null | undefined) {
  return deliveryPoints.find((p) => `${p.label} (${p.city})` === place);
}

const pedidos = (n: number) => `${n} ${n === 1 ? "pedido" : "pedidos"}`;
const porEntregar = (n: number) => `${pedidos(n)} por entregar`;

export interface NewOrderInfo {
  number: number;
  name: string;
  total: number;
  deliveryDay: string;
  /** Lugar tal como se guarda en el pedido. */
  place: string;
  /** Hora de entrega de ese punto ese día ("15:00"), si ya se capturó. */
  time?: string | null;
}

const money = (n: number) => `$${n.toLocaleString("es-MX")}`;

export function newOrderMessage(o: NewOrderInfo): PushMessage {
  const point = pointOfPlace(o.place);
  const where = `${point ? point.label : o.place}${o.time ? `, ${formatHour(o.time)}` : ""}`;
  return {
    title: `Pedido nuevo #${o.number}`,
    body: `${o.name} · ${money(o.total)} · ${dayLabel(o.deliveryDay)}, ${where}`,
    url: "/panel",
    tag: `pedido-${o.number}`,
  };
}

export function reminderMessage(label: string, time: string, pending: number, key: string): PushMessage {
  return {
    title: `Hoy a las ${formatHour(time)}: ${label}`,
    body: `${porEntregar(pending)}.`,
    url: "/panel",
    tag: key,
  };
}

export function lateMessage(label: string, time: string, pending: number, key: string): PushMessage {
  return {
    title: `Atrasado: ${label}`,
    body: `Era a las ${formatHour(time)} y faltan ${porEntregar(pending)}.`,
    url: "/panel",
    tag: key,
  };
}

/** Venta local: faltan pocos minutos para la hora final y hay pedidos de hoy por entregar. */
export function localReminderMessage(endsAt: string, pending: number, key: string): PushMessage {
  return { title: `Venta local: termina a las ${formatHour(endsAt)}`, body: `${porEntregar(pending)}.`, url: "/panel", tag: key };
}

/** Venta local: ya pasó la hora final y siguen pedidos de hoy sin entregar. */
export function localLateMessage(endsAt: string, pending: number, key: string): PushMessage {
  return {
    title: "Atrasado: venta local",
    body: `Terminaba a las ${formatHour(endsAt)} y faltan ${porEntregar(pending)}.`,
    url: "/panel",
    tag: key,
  };
}
