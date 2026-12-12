import { summarizeProduction, activeStatuses, isLocal, type OrderRow, type ProductionSummary } from "@/lib/panel/orders";
import { addDays } from "@/lib/cocina/queue";

/**
 * Cierre del día: qué se vendió, cómo se cobró y qué quedó pendiente. Lógica pura (sin pantalla ni base de datos).
 *
 * "Día de negocio" de un pedido: las ventas locales cuentan el día que se hicieron (se cobran en el momento) y los
 * pedidos en línea el día que se entregan (es cuando se llevan y, si es en efectivo, se cobra).
 */
export function businessDay(o: Pick<OrderRow, "source" | "orderDate" | "deliveryDay">): string {
  return isLocal(o) ? o.orderDate : (o.deliveryDay ?? o.orderDate);
}

export function ordersOfDay(orders: OrderRow[], day: string): OrderRow[] {
  return orders.filter((o) => businessDay(o) === day);
}

const dayRe = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Valida el día pedido en la dirección (`?dia=AAAA-MM-DD`); si no es una fecha real, regresa `fallback`. */
export function parseDay(raw: unknown, fallback: string): string {
  if (typeof raw !== "string") return fallback;
  const m = dayRe.exec(raw);
  if (!m) return fallback;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  const real = date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d;
  return real ? raw : fallback;
}

export interface TopProduct {
  itemId: string;
  name: string;
  quantity: number;
  revenue: number;
}

/** Productos más vendidos por cantidad (empata por ingreso y luego por nombre). */
export function topProducts(orders: OrderRow[], limit = 5): TopProduct[] {
  const map = new Map<string, TopProduct>();
  for (const o of orders) {
    if (o.status === "cancelada") continue;
    for (const item of o.items) {
      const entry = map.get(item.itemId) ?? { itemId: item.itemId, name: item.name, quantity: 0, revenue: 0 };
      entry.quantity += item.quantity;
      entry.revenue += item.quantity * item.price;
      map.set(item.itemId, entry);
    }
  }
  return [...map.values()]
    .sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue || a.name.localeCompare(b.name, "es"))
    .slice(0, limit);
}

export interface Closing {
  day: string;
  /** Pedidos que cuentan (sin cancelados) y lo que suman. */
  count: number;
  total: number;
  cash: number;
  transferConfirmed: number;
  transferPending: number;
  byOrigin: {
    local: { count: number; total: number };
    /** Todo lo que no es venta local: los pedidos de la página y los de WhatsApp. */
    online: { count: number; total: number };
    /** De los pedidos en línea, cuántos se capturaron por WhatsApp (ya están incluidos en `online`). */
    whatsapp: { count: number; total: number };
  };
  /** Lo que se preparó: piezas por tipo y el resto de productos. */
  production: ProductionSummary;
  totalPieces: number;
  top: TopProduct[];
  cancelled: { count: number; total: number };
  /** Pedidos del día que siguen sin entregarse (están incluidos en los totales de arriba). */
  open: OrderRow[];
}

export function summarizeClosing(orders: OrderRow[], day: string, topLimit = 5): Closing {
  const dayOrders = ordersOfDay(orders, day);
  const counted = dayOrders.filter((o) => o.status !== "cancelada");
  const cancelled = dayOrders.filter((o) => o.status === "cancelada");
  const sum = (list: OrderRow[]) => list.reduce((s, o) => s + o.total, 0);
  const production = summarizeProduction(counted);
  const local = counted.filter(isLocal);
  const whatsapp = counted.filter((o) => o.source === "whatsapp");
  const online = counted.filter((o) => !isLocal(o));

  return {
    day,
    count: counted.length,
    total: sum(counted),
    cash: sum(counted.filter((o) => o.paymentMethod === "efectivo")),
    transferConfirmed: sum(counted.filter((o) => o.paymentMethod === "transferencia" && o.paymentStatus === "confirmado")),
    transferPending: sum(counted.filter((o) => o.paymentMethod === "transferencia" && o.paymentStatus !== "confirmado")),
    byOrigin: {
      local: { count: local.length, total: sum(local) },
      online: { count: online.length, total: sum(online) },
      whatsapp: { count: whatsapp.length, total: sum(whatsapp) },
    },
    production,
    totalPieces: production.pieces.reduce((s, p) => s + p.count, 0),
    top: topProducts(counted, topLimit),
    cancelled: { count: cancelled.length, total: sum(cancelled) },
    open: counted.filter((o) => activeStatuses.includes(o.status)).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  };
}

/** Día anterior y siguiente para la navegación; el siguiente es null si ya se llegó a hoy (el día no ha terminado). */
export function neighborDays(day: string, today: string): { prev: string; next: string | null } {
  const next = addDays(day, 1);
  return { prev: addDays(day, -1), next: next > today ? null : next };
}
