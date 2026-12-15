import { pieceTypes } from "@/lib/data/pieceTypes";
import { isJointMix, parseMixKey } from "@/lib/fillings";
import { zonaHoraria } from "@/lib/data/schedule";
import { capitalize } from "@/lib/utils";

export type OrderStatus = "nueva" | "preparando" | "lista" | "entregada" | "cancelada";

export interface OrderItemRow {
  itemId: string;
  name: string;
  price: number;
  quantity: number;
  split: Record<string, number> | null;
  /**
   * Relleno por tipo y NOMBRE del momento ({ "dumpling|Puerco": 3, "gyoza|Res": 3 }); null si no se eligió (pedidos anteriores o
   * un solo relleno). Los primeros pedidos con relleno guardaban solo { Puerco: 4, Res: 2 }.
   */
  fillings?: Record<string, number> | null;
}

export interface OrderRow {
  id: string;
  number: number;
  orderDate: string;
  source: "web" | "caja" | "whatsapp";
  status: OrderStatus;
  paymentMethod: "efectivo" | "transferencia";
  paymentStatus: "pendiente" | "confirmado";
  total: number;
  customerName: string;
  note: string;
  /** "AAAA-MM-DD" o null (ventas locales de caja). */
  deliveryDay: string | null;
  deliveryPoint: string;
  deliveryIsOther: boolean;
  createdAt: string;
  items: OrderItemRow[];
}

const orderColumns =
  "id, number, order_date, source, status, payment_method, payment_status, total, customer_name, note, " +
  "delivery_day, delivery_point, delivery_is_other, created_at, ";

/** Consulta de Supabase que alimenta esta pantalla (los nombres de columna van en snake_case). */
export const ordersSelect = `${orderColumns}order_items(item_id, name_snapshot, price_snapshot, quantity, split, fillings)`;

/** La misma consulta sin el relleno: para cuando todavía no se corre el SQL de rellenos. */
const ordersSelectWithoutFillings = `${orderColumns}order_items(item_id, name_snapshot, price_snapshot, quantity, split)`;

/**
 * Ejecuta la consulta de pedidos. Si la columna `fillings` todavía no existe (falta correr el SQL de rellenos) reintenta
 * sin ella, para que cocina, caja y panel nunca se queden en blanco por una actualización a medias.
 */
export async function withFillingsFallback<T extends { error: { message: string } | null }>(
  run: (select: string) => PromiseLike<T>,
): Promise<T> {
  const first = await run(ordersSelect);
  if (first.error && /fillings/i.test(first.error.message)) return run(ordersSelectWithoutFillings);
  return first;
}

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
      const fillings =
        it.fillings && typeof it.fillings === "object" && !Array.isArray(it.fillings)
          ? (it.fillings as Record<string, number>)
          : null;
      return [
        {
          itemId: str(it.item_id),
          name: str(it.name_snapshot),
          price: int(it.price_snapshot),
          quantity: int(it.quantity),
          split,
          fillings,
        },
      ];
    });
    rows.push({
      id: r.id,
      number: int(r.number),
      orderDate: str(r.order_date),
      source: r.source === "caja" || r.source === "whatsapp" ? r.source : "web",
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
  /** `byFilling`: de esas piezas, cuántas de cada relleno (vacío si no se eligió relleno). */
  pieces: { id: string; label: string; count: number; byFilling: { name: string; count: number }[] }[];
  /** Relleno de pedidos antiguos que no guardaban el tipo de pieza (solo { Puerco: 4 }). */
  fillings: { name: string; count: number }[];
  others: { name: string; count: number }[];
}

export function summarizeProduction(orders: OrderRow[]): ProductionSummary {
  const pieces = new Map<string, number>();
  const others = new Map<string, number>();
  const fillings = new Map<string, number>();
  const byForm = new Map<string, Map<string, number>>();
  for (const order of orders) {
    if (order.status === "cancelada") continue;
    for (const item of order.items) {
      if (item.split) {
        for (const [type, count] of Object.entries(item.split)) {
          pieces.set(type, (pieces.get(type) ?? 0) + count * item.quantity);
        }
        if (isJointMix(item.fillings)) {
          for (const [key, count] of Object.entries(item.fillings)) {
            const p = parseMixKey(key)!;
            const forForm = byForm.get(p.form) ?? new Map<string, number>();
            forForm.set(p.filling, (forForm.get(p.filling) ?? 0) + count * item.quantity);
            byForm.set(p.form, forForm);
          }
        } else {
          for (const [name, count] of Object.entries((item.fillings ?? {}) as Record<string, number>)) {
            fillings.set(name, (fillings.get(name) ?? 0) + count * item.quantity);
          }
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
      byFilling: [...(byForm.get(id) ?? [])]
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => a.name.localeCompare(b.name, "es")),
    })),
    fillings: [...fillings].map(([name, count]) => ({ name, count })).sort((a, b) => a.name.localeCompare(b.name, "es")),
    others: [...others].map(([name, count]) => ({ name, count })).sort((a, b) => a.name.localeCompare(b.name, "es")),
  };
}

/** Pedidos cuyo contenido todavía hay que preparar (una vez "lista" ya está hecha). */
const toPrepareStatuses: OrderStatus[] = ["nueva", "preparando"];

/** Una pantalla de pedidos agrupa las ventas locales por separado de las de la web (que van por día de entrega). */
export interface DayGroup {
  /** Identificador estable para listas y anclas. */
  id: string;
  kind: "local" | "entrega";
  /** Día de entrega (web) o día de la venta (local, solo en historial); null = todas las locales activas juntas. */
  day: string | null;
  orders: OrderRow[];
  /** Cuántos pedidos cuentan (sin cancelados) y cuánto suman. */
  count: number;
  total: number;
  /** Lo que falta preparar (solo pedidos nuevos o en preparación). */
  production: ProductionSummary;
}

export const isLocal = (o: Pick<OrderRow, "source">) => o.source === "caja";

/** De dónde vino el pedido, en palabras para las pantallas del personal (WhatsApp cuenta como "en línea"). */
export const sourceLabel = (o: Pick<OrderRow, "source">) =>
  o.source === "caja" ? "Venta local" : o.source === "whatsapp" ? "En línea · WhatsApp" : "En línea";

function makeGroup(
  id: string,
  kind: DayGroup["kind"],
  day: string | null,
  list: OrderRow[],
  newestFirst: boolean,
): DayGroup {
  const sorted = [...list].sort((x, y) =>
    newestFirst ? y.createdAt.localeCompare(x.createdAt) : x.createdAt.localeCompare(y.createdAt),
  );
  const counted = sorted.filter((o) => o.status !== "cancelada");
  return {
    id,
    kind,
    day,
    orders: sorted,
    count: counted.length,
    total: counted.reduce((s, o) => s + o.total, 0),
    production: summarizeProduction(sorted.filter((o) => toPrepareStatuses.includes(o.status))),
  };
}

/**
 * Agrupa los pedidos para mostrarlos.
 * - Por entregar: primero las ventas locales (juntas, la más antigua arriba porque es la más urgente) y luego los
 *   pedidos en línea por día de entrega, el más cercano primero.
 * - Historial: grupos por fecha, la más reciente primero (entrega para la web, día de la venta para las locales).
 */
export function groupOrders(orders: OrderRow[], tab: PanelTab): DayGroup[] {
  if (tab === "pendientes") {
    const local = orders.filter(isLocal);
    const byDay = new Map<string, OrderRow[]>();
    for (const o of orders.filter((o) => !isLocal(o))) {
      const day = o.deliveryDay ?? "";
      byDay.set(day, [...(byDay.get(day) ?? []), o]);
    }
    const groups = [...byDay]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([day, list]) => makeGroup(`entrega-${day || "sin"}`, "entrega", day || null, list, false));
    return local.length > 0 ? [makeGroup("local", "local", null, local, false), ...groups] : groups;
  }

  const byKey = new Map<string, { kind: DayGroup["kind"]; day: string; list: OrderRow[] }>();
  for (const o of orders) {
    const kind = isLocal(o) ? "local" : "entrega";
    const day = (isLocal(o) ? o.orderDate : o.deliveryDay) ?? "";
    const key = `${kind}-${day}`;
    const entry = byKey.get(key) ?? { kind, day, list: [] };
    entry.list.push(o);
    byKey.set(key, entry);
  }
  return [...byKey]
    .sort(([, a], [, b]) => b.day.localeCompare(a.day) || (a.kind === "local" ? -1 : 1))
    .map(([key, g]) => makeGroup(key, g.kind, g.day || null, g.list, true));
}

/** Título de un grupo: "Venta local", "Venta local · Jueves 3 dic" o "Sábado 5 dic". */
export function groupTitle(g: Pick<DayGroup, "kind" | "day">): string {
  if (g.kind === "entrega") return formatDay(g.day);
  return g.day ? `Venta local · ${formatDay(g.day)}` : "Venta local";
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

/** De dónde vino el pedido: en línea (la página y los de WhatsApp capturados en la caja) o una venta en persona (local). */
export type Origin = "todas" | "linea" | "local";
export const originTabs: { id: Origin; label: string }[] = [
  { id: "todas", label: "Todas" },
  { id: "linea", label: "En línea" },
  { id: "local", label: "Venta local" },
];

export function parseOrigin(raw: unknown): Origin {
  return raw === "linea" || raw === "local" ? raw : "todas";
}

export function filterByOrigin(orders: OrderRow[], origin: Origin): OrderRow[] {
  if (origin === "todas") return orders;
  return orders.filter((o) => (origin === "local") === isLocal(o));
}

/** Pedido en línea cuyo día de entrega ya pasó y sigue sin marcarse como entregado o cancelado. */
export function isOverdue(o: OrderRow, todayKey: string): boolean {
  return !isLocal(o) && activeStatuses.includes(o.status) && o.deliveryDay !== null && o.deliveryDay < todayKey;
}

export interface StatusAction {
  label: string;
  status: OrderStatus;
}

/**
 * Botones de estado de un pedido: el siguiente paso, un atajo directo a "Entregada" (para no pasar por todos los
 * pasos si ya se entregó) y, en pedidos cerrados, reabrirlo. Cancelar se maneja aparte (pide confirmación).
 */
export function statusActions(status: OrderStatus): {
  next?: StatusAction;
  shortcut?: StatusAction;
  reopen?: StatusAction;
} {
  switch (status) {
    case "nueva":
      return {
        next: { label: "Preparando", status: "preparando" },
        shortcut: { label: "Entregada", status: "entregada" },
      };
    case "preparando":
      return { next: { label: "Lista", status: "lista" }, shortcut: { label: "Entregada", status: "entregada" } };
    case "lista":
      return { next: { label: "Entregada", status: "entregada" } };
    case "entregada":
      return { reopen: { label: "Reabrir", status: "lista" } };
    case "cancelada":
      return { reopen: { label: "Reabrir", status: "nueva" } };
  }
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
  if (!day) return "Sin fecha";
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
