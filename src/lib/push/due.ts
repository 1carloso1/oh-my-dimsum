import { computeAlerts, type DueOrder } from "./alerts";
import type { DeliveryTimes } from "@/lib/deliveryTimes";
import type { PushMessage } from "./message";

export interface DueDeps {
  /** Hora del negocio ahora (ver `nowInZone`). */
  now: () => Date;
  loadTimes: (todayKey: string) => Promise<DeliveryTimes>;
  /** Pedidos de entrega de hoy (cualquier estado; aquí se filtran). */
  loadOrders: (todayKey: string) => Promise<DueOrder[]>;
  /** Hora final de la venta local de hoy ("20:00"), si se puso. */
  loadLocalEnd: (todayKey: string) => Promise<string | null>;
  /** Reserva el aviso: true solo la primera vez que se pide esa clave. */
  claim: (key: string) => Promise<boolean>;
  notify: (message: PushMessage) => Promise<unknown>;
}

const keyOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Corre una vuelta de avisos programados: calcula los que tocan, reserva cada uno y lo manda. */
export async function runDueAlerts(deps: DueDeps): Promise<{ due: number; sent: number }> {
  const now = deps.now();
  const today = keyOf(now);
  const [times, orders, localEnd] = await Promise.all([deps.loadTimes(today), deps.loadOrders(today), deps.loadLocalEnd(today)]);
  const alerts = computeAlerts(now, orders, times, { localEnd });
  let sent = 0;
  for (const alert of alerts) {
    // Se reserva ANTES de mandar: si dos vueltas del cron se empalman, solo una lo envía.
    if (!(await deps.claim(alert.key))) continue;
    await deps.notify(alert.message);
    sent++;
  }
  return { due: alerts.length, sent };
}
