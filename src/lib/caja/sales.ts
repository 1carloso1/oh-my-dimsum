import { isLocal, type OrderRow } from "@/lib/panel/orders";

export interface SalesSummary {
  /** Ventas que cuentan (sin canceladas). */
  count: number;
  total: number;
  /** Efectivo cobrado. */
  cash: number;
  /** Transferencias ya confirmadas. */
  transferConfirmed: number;
  /** Transferencias que todavía hay que confirmar en el banco. */
  transferPending: number;
}

export function summarizeSales(orders: OrderRow[]): SalesSummary {
  const s: SalesSummary = { count: 0, total: 0, cash: 0, transferConfirmed: 0, transferPending: 0 };
  for (const o of orders) {
    if (o.status === "cancelada") continue;
    s.count += 1;
    s.total += o.total;
    if (o.paymentMethod === "efectivo") s.cash += o.total;
    else if (o.paymentStatus === "confirmado") s.transferConfirmed += o.total;
    else s.transferPending += o.total;
  }
  return s;
}

/** "AAAA-MM-DD" de una fecha ya llevada a la zona del negocio (ver nowInZone). */
export function dateKey(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/**
 * Orden de las ventas por entregar: primero las locales (hay un cliente esperando frente a la caja) y luego
 * las de la página; dentro de cada grupo, la más antigua arriba.
 */
export function sortActiveSales(orders: OrderRow[]): OrderRow[] {
  return [...orders].sort((a, b) => Number(isLocal(b)) - Number(isLocal(a)) || a.createdAt.localeCompare(b.createdAt));
}
