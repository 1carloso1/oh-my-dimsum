import { deliveryPoints } from "@/lib/data/schedule";
import { timeFor, type DeliveryTimes } from "@/lib/deliveryTimes";
import { lateMessage, pointOfPlace, reminderMessage, type PushMessage } from "./message";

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
}

export interface Alert {
  /** Clave única del aviso (sirve para no mandarlo dos veces). */
  key: string;
  message: PushMessage;
}

/**
 * Qué avisos tocan en este momento. `now` ya viene en la hora del negocio (ver `nowInZone`).
 *  · Recordatorio: faltan `reminderMin` minutos o menos para la hora de un punto y hay pedidos por entregar.
 *  · Atrasado: ya pasó la hora más la tolerancia y siguen pedidos sin entregar (se repite cada `lateRepeatMin`, hasta
 *    `lateMaxAlerts` veces).
 * Solo cuentan los pedidos de HOY en puntos fijos que entregan hoy y que ya tienen hora (de siempre o ajustada).
 */
export function computeAlerts(now: Date, orders: DueOrder[], times: DeliveryTimes, cfg: AlertConfig = alertConfig): Alert[] {
  const pad = (n: number) => String(n).padStart(2, "0");
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const nowMin = now.getHours() * 60 + now.getMinutes();

  const pending = new Map<string, number>();
  for (const o of orders) {
    if (o.deliveryDay !== today || !pendingStatuses.includes(o.status)) continue;
    const point = pointOfPlace(o.deliveryPoint);
    if (point) pending.set(point.id, (pending.get(point.id) ?? 0) + 1);
  }

  const alerts: Alert[] = [];
  for (const point of deliveryPoints) {
    const n = pending.get(point.id) ?? 0;
    const time = timeFor(times, point.id, today);
    if (n === 0 || !time || !point.weekdays.includes(now.getDay())) continue;
    const at = Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

    if (nowMin >= at - cfg.reminderMin && nowMin < at) {
      const key = `recordatorio:${today}:${point.id}:${time}`;
      alerts.push({ key, message: reminderMessage(point.label, time, n, key) });
    } else if (nowMin >= at + cfg.lateToleranceMin) {
      const round = Math.floor((nowMin - at - cfg.lateToleranceMin) / cfg.lateRepeatMin);
      if (round < cfg.lateMaxAlerts) {
        const key = `atrasado:${today}:${point.id}:${time}:${round}`;
        alerts.push({ key, message: lateMessage(point.label, time, n, key) });
      }
    }
  }
  return alerts;
}
