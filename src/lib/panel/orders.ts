import { pieceTypes } from "@/lib/data/pieceTypes";
import { zonaHoraria } from "@/lib/data/schedule";
import { capitalize } from "@/lib/utils";

export type OrderStatus = "nueva" | "preparando" | "lista" | "entregada" | "cancelada";

export interface OrderItemRow {
  itemId: string;
  name: string;
  price: number;
  quantity: number;
  split: Record<string, number> | null;
}

export interface OrderRow {
  id: string;
  number: number;
  orderDate: string;
  source: "web" | "caja";
  status: OrderStatus;
  paymentMethod: "efectivo" | "transferencia";
  paymentStatus: "pendiente" | "confirmado";
  total: number;
  customerName: string;
  note: string;
  /** "AAAA-MM-DD" o null (pedidos de caja). */
  deliveryDay: string | null;
  deliveryPoint: string;
  deliveryIsOther: boolean;
  createdAt: string;
  items: OrderItemRow[];
}

/** Consulta de Supabase que alimenta esta pantalla (los nombres de columna van en snake_case). */
export const ordersSelect =
  "id, number, order_date, source, status, payment_method, payment_status, total, customer_name, note, " +
  "delivery_day, delivery_point, delivery_is_other, created_at, " +
  "order_items(item_id, name_snapshot, price_snapshot, quantity, split)";

const statuses: OrderStatus[] = ["nueva", "preparando", "lista", "entregada", "cancelada"];
/** Pedidos que todavía hay que preparar o entregar. */
export const activeStatuses: OrderStatus[] = ["nueva", "preparando", "lista"];

const str = (v: unknown) => (typeof v === "string" ? v : "");
const int = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

/** Convierte lo que devuelve Supabase en filas limpias; lo que no tenga la forma esperada se descarta. */
export function parseOrderRows(data: unknown): OrderRow[] {
  if (!Array.isArray(data)) return [];
  const rows: OrderRow[] = [];
  for (const raw of data) {
    if (!raw || typeof raw !== "object") continue;
    const r = raw as Record<string, unknown>;
    if (typeof r.id !== "string" || !statuses.includes(r.status as OrderStatus)) continue;
    const items = (Array.isArray(r.order_items) ? r.order_items : []).flatMap((i): OrderItemRow[] => {
      if (!i || typeof i !== "object") return [];
      const it = i as Record<string, unknown>;
      const split =
        it.split && typeof it.split === "object" && !Array.isArray(it.split)
          ? (it.split as Record<string, number>)
          : null;
      return [
        {
          itemId: str(it.item_id),
          name: str(it.name_snapshot),
          price: int(it.price_snapshot),
          quantity: int(it.quantity),
          split,
        },
      ];
    });
    rows.push({
      id: r.id,
      number: int(r.number),
      orderDate: str(r.order_date),
      source: r.source === "caja" ? "caja" : "web",
      status: r.status as OrderStatus,
      paymentMethod: r.payment_method === "transferencia" ? "transferencia" : "efectivo",
      paymentStatus: r.payment_status === "confirmado" ? "confirmado" : "pendiente",
      total: int(r.total),
      customerName: str(r.customer_name),
      note: str(r.note),
      deliveryDay: typeof r.delivery_day === "string" ? r.delivery_day : null,
      deliveryPoint: str(r.delivery_point),
      deliveryIsOther: r.delivery_is_other === true,
      createdAt: str(r.created_at),
      items,
    });
  }
  return rows;
}

/** Qué hay que preparar: piezas por tipo (según el reparto) y el resto de productos por nombre. */
export interface ProductionSummary {
  pieces: { id: string; label: string; count: number }[];
  others: { name: string; count: number }[];
}

export function summarizeProduction(orders: OrderRow[]): ProductionSummary {
  const pieces = new Map<string, number>();
  const others = new Map<string, number>();
  for (const order of orders) {
    if (order.status === "cancelada") continue;
    for (const item of order.items) {
      if (item.split) {
        for (const [type, count] of Object.entries(item.split)) {
          pieces.set(type, (pieces.get(type) ?? 0) + count * item.quantity);
        }
      } else {
        others.set(item.name, (others.get(item.name) ?? 0) + item.quantity);
      }
    }
  }
  // Los tipos conocidos salen en el orden de pieceTypes; cualquier otro, al final
  const known = pieceTypes.map((t) => t.id);
  const ids = [...known.filter((id) => pieces.has(id)), ...[...pieces.keys()].filter((id) => !known.includes(id))];
  return {
    pieces: ids.map((id) => ({
      id,
      label: pieceTypes.find((t) => t.id === id)?.plural ?? id,
      count: pieces.get(id)!,
    })),
    others: [...others].map(([name, count]) => ({ name, count })).sort((a, b) => a.name.localeCompare(b.name, "es")),
  };
}

/** Pedidos cuyo contenido todavía hay que preparar (una vez "lista" ya está hecha). */
const toPrepareStatuses: OrderStatus[] = ["nueva", "preparando"];

export interface DayGroup {
  /** "AAAA-MM-DD" o null = sin día de entrega (caja). */
  day: string | null;
  orders: OrderRow[];
  /** Cuántos pedidos cuentan (sin cancelados) y cuánto suman. */
  count: number;
  total: number;
  /** Lo que falta preparar (solo pedidos nuevos o en preparación). */
  production: ProductionSummary;
}

/**
 * Agrupa por día de entrega. Dentro de cada día, el pedido más antiguo primero (orden de llegada).
 * `direction`: "asc" muestra primero el día más cercano (por entregar); "desc", el más reciente (historial).
 */
export function groupByDeliveryDay(orders: OrderRow[], direction: "asc" | "desc"): DayGroup[] {
  const byDay = new Map<string | null, OrderRow[]>();
  for (const o of orders) byDay.set(o.deliveryDay, [...(byDay.get(o.deliveryDay) ?? []), o]);
  const sign = direction === "asc" ? 1 : -1;
  return [...byDay]
    .sort(([a], [b]) => (a === b ? 0 : a === null ? 1 : b === null ? -1 : sign * a.localeCompare(b)))
    .map(([day, list]) => {
      const sorted = [...list].sort((x, y) => x.createdAt.localeCompare(y.createdAt));
      const counted = sorted.filter((o) => o.status !== "cancelada");
      return {
        day,
        orders: sorted,
        count: counted.length,
        total: counted.reduce((s, o) => s + o.total, 0),
        production: summarizeProduction(sorted.filter((o) => toPrepareStatuses.includes(o.status))),
      };
    });
}

export type PanelTab = "pendientes" | "historial";
export const panelTabs: { id: PanelTab; label: string }[] = [
  { id: "pendientes", label: "Por entregar" },
  { id: "historial", label: "Historial" },
];

export function parseTab(raw: unknown): PanelTab {
  return raw === "historial" ? "historial" : "pendientes";
}

export function splitByTab(orders: OrderRow[], tab: PanelTab): OrderRow[] {
  const active = (o: OrderRow) => activeStatuses.includes(o.status);
  return orders.filter((o) => (tab === "pendientes" ? active(o) : !active(o)));
}

export const statusLabels: Record<OrderStatus, string> = {
  nueva: "Nueva",
  preparando: "Preparando",
  lista: "Lista",
  entregada: "Entregada",
  cancelada: "Cancelada",
};

export function paymentLabel(o: Pick<OrderRow, "paymentMethod" | "paymentStatus">): string {
  if (o.paymentMethod === "efectivo") return "Efectivo";
  return o.paymentStatus === "confirmado" ? "Transferencia (confirmada)" : "Transferencia (por confirmar)";
}

const dayFmt = new Intl.DateTimeFormat("es-MX", { weekday: "long", day: "numeric", month: "short" });
/** "2026-12-05" → "Sábado 5 dic". */
export function formatDay(day: string | null): string {
  if (!day) return "Sin día de entrega";
  const [y, m, d] = day.split("-").map(Number);
  return capitalize(
    dayFmt
      .format(new Date(y, m - 1, d))
      .replace(",", "")
      .replace(/^(\S+) (\d+) de (\S+)$/, "$1 $2 $3"),
  );
}

const timeFmt = new Intl.DateTimeFormat("es-MX", { timeZone: zonaHoraria, hour: "numeric", minute: "2-digit" });
/** Hora del pedido en la zona del negocio, ej. "3:45 p.m.". */
export function formatTime(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : timeFmt.format(d);
}
