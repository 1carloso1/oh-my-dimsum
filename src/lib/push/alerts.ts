import { deliveryPoints } from "@/lib/data/schedule";
import { timeFor, type DeliveryTimes } from "@/lib/deliveryTimes";
import { lateMessage, localLateMessage, localReminderMessage, pointOfPlace, reminderMessage, type PushMessage } from "./message";

/** Estados de un pedido que todavía falta entregar. */
const pendingStatuses = ["nueva", "preparando", "lista"];

export interface AlertConfig {
  /** Cuántos minutos antes de la hora se avisa. */
  reminderMin: number;
  /** Minutos de tolerancia después de la hora antes de decir "atrasado". */
  lateToleranceMin: number;
  /** Cada cuántos minutos se repite el aviso de atrasado mientras siga habiendo pedidos... */
  lateRepeatMin: number;
  /** ...y cuántas veces como máximo. */
  lateMaxAlerts: number;
}

export const alertConfig: AlertConfig = { reminderMin: 30, lateToleranceMin: 10, lateRepeatMin: 30, lateMaxAlerts: 3 };

export interface DueOrder {
  deliveryDay: string | null;
  /** Lugar tal como se guarda ("Sam's Club (Guadalupe, Zac.)"). */
  deliveryPoint: string | null;
  status: string;
  /** "AAAA-MM-DD" (hora del negocio) en que se hizo el pedido. */
  createdDay?: string | null;
}

export interface Alert {
  /** Clave única del aviso (sirve para no mandarlo dos veces). */
  key: string;
  message: PushMessage;
}

export interface AlertOptions extends Partial<AlertConfig> {
  /** Hora final de la venta local de hoy ("20:00"); sin ella los pedidos de venta local no generan avisos. */
  localEnd?: string | null;
}

/**
 * Qué avisos tocan en este momento. `now` ya viene en la hora del negocio (ver `nowInZone`).
 *  · Recordatorio: faltan `reminderMin` minutos o menos para la hora y hay pedidos por entregar.
 *  · Atrasado: ya pasó la hora más la tolerancia y siguen pedidos sin entregar (se repite cada `lateRepeatMin`, hasta
 *    `lateMaxAlerts` veces).
 * Se cuenta por punto fijo (con su hora de siempre o la ajustada del día) y, aparte, la venta local: los pedidos
 * hechos HOY para hoy (solo se pueden hacer con venta local activa) se cuentan contra su hora final, sin importar el punto.
 * Los pedidos de hoy sin hora (punto sin capturar, o venta local sin hora final) no generan avisos.
 */
export function computeAlerts(now: Date, orders: DueOrder[], times: DeliveryTimes, options: AlertOptions = {}): Alert[] {
  const cfg: AlertConfig = { ...alertConfig, ...options };
  const pad = (n: number) => String(n).padStart(2, "0");
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const minutesOf = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

  const pending = new Map<string, number>();
  let localPending = 0;
  for (const o of orders) {
    if (o.deliveryDay !== today || !pendingStatuses.includes(o.status)) continue;
    if (o.createdDay === today) {
      localPending++;
      continue;
    }
    const point = pointOfPlace(o.deliveryPoint);
    if (point) pending.set(point.id, (pending.get(point.id) ?? 0) + 1);
  }

  // Misma regla para todo: antes de la hora (recordatorio) o pasada la tolerancia (atrasado, con repeticiones)
  const due = (time: string, n: number, id: string, remind: () => PushMessage, late: (key: string) => PushMessage): Alert | null => {
    if (n === 0) return null;
    const at = minutesOf(time);
    if (nowMin >= at - cfg.reminderMin && nowMin < at) {
      const key = `recordatorio:${today}:${id}:${time}`;
      return { key, message: { ...remind(), tag: key } };
    }
    if (nowMin >= at + cfg.lateToleranceMin) {
      const round = Math.floor((nowMin - at - cfg.lateToleranceMin) / cfg.lateRepeatMin);
      if (round < cfg.lateMaxAlerts) {
        const key = `atrasado:${today}:${id}:${time}:${round}`;
        return { key, message: { ...late(key), tag: key } };
      }
    }
    return null;
  };

  const alerts: Alert[] = [];
  for (const point of deliveryPoints) {
    const time = timeFor(times, point.id, today);
    if (!time || !point.weekdays.includes(now.getDay())) continue;
    const n = pending.get(point.id) ?? 0;
    const alert = due(
      time,
      n,
      point.id,
      () => reminderMessage(point.label, time, n, ""),
      (key) => lateMessage(point.label, time, n, key),
    );
    if (alert) alerts.push(alert);
  }

  if (options.localEnd) {
    const end = options.localEnd;
    const alert = due(
      end,
      localPending,
      "venta-local",
      () => localReminderMessage(end, localPending, ""),
      (key) => localLateMessage(end, localPending, key),
    );
    if (alert) alerts.push(alert);
  }
  return alerts;
}
