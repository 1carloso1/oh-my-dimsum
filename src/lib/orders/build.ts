import type { MenuItem } from "@/types";
import { menu } from "@/lib/data/menu";
import { zonaHoraria } from "@/lib/data/schedule";
import { deliveryDatesFor, nowInZone } from "@/lib/deliveryDates";
import type { LocalSaleDay } from "@/lib/localSale";
import { describeOrderInfo, validateDetails, type DetailErrors, type OrderMessageInfo } from "@/lib/orderDetails";
import { isValidSplit, lineKey, normalizeSplit } from "@/lib/orderLines";
import { asksFilling, isValidMix, mixKey, normalizeMix, parseMixKey } from "@/lib/fillings";
import type { LiveFilling } from "@/lib/menu/types";
import { orderLimits } from "./limits";
import type { OrderRequest } from "./payload";

const allItems: MenuItem[] = menu.flatMap((c) => c.items);

/** Argumentos de la función SQL create_order (ver supabase/migrations). */
export interface CreateOrderArgs {
  p_source: "web" | "caja" | "whatsapp";
  p_payment_method: string;
  p_customer_name: string;
  p_note: string | null;
  p_delivery_day: string | null;
  p_delivery_point: string | null;
  p_delivery_is_other: boolean;
  p_cash_received: number | null;
  p_items: {
    id: string;
    name: string;
    price: number;
    quantity: number;
    split?: Record<string, number>;
    /** Relleno por tipo y NOMBRE del momento, ej. { "dumpling|Puerco": 3, "gyoza|Res": 3 }. */
    fillings?: Record<string, number>;
  }[];
}

/** Un pedido de la web siempre trae día y punto de entrega. */
export type WebOrderArgs = CreateOrderArgs & { p_source: "web"; p_delivery_day: string; p_delivery_point: string };

export type BuildResult =
  | { ok: true; args: WebOrderArgs; total: number; itemIds: string[]; info: OrderMessageInfo }
  | { ok: false; error: string; fields?: DetailErrors };

export interface ResolvedLine {
  item: MenuItem;
  quantity: number;
  split?: Record<string, number>;
  /** Relleno por tipo y NOMBRE del momento (así se guarda en el pedido). */
  fillings?: Record<string, number>;
}

export type ResolveResult = { ok: true; lines: ResolvedLine[]; total: number } | { ok: false; error: string };

/**
 * Convierte las líneas que mandó el navegador en líneas confiables: producto y PRECIO salen del menú del servidor,
 * el reparto debe sumar las piezas del producto, y las líneas repetidas se unen (máximo por producto).
 * Con 2 o más rellenos visibles (`fillings`), cada producto con piezas debe traer el relleno de cada tipo («dumpling|puerco»: 3…),
 * coherente con su reparto de gyoza/dumpling y con rellenos que se puedan elegir hoy; con menos, no debe traer ninguno.
 * En el pedido el relleno se guarda por su nombre («dumpling|Puerco»).
 * Lo comparten los pedidos de la web y los de la caja.
 */
export function resolveLines(raw: OrderRequest["lines"], items: MenuItem[] = allItems, fillings: LiveFilling[] = []): ResolveResult {
  const merged = new Map<string, ResolvedLine>();
  for (const l of raw) {
    const item = items.find((m) => m.id === l.id);
    if (!item) return { ok: false, error: "Un producto de tu pedido ya no está en el menú. Revisa tu pedido." };

    let split: Record<string, number> | undefined;
    if (item.pieces !== undefined) {
      if (!isValidSplit(l.split, item.pieces)) return { ok: false, error: `Reparto de piezas inválido en «${item.name}».` };
      split = normalizeSplit(l.split!);
    } else if (l.split || l.fillings) {
      return { ok: false, error: `«${item.name}» no se reparte por piezas.` };
    }

    let byId: Record<string, number> | undefined;
    let named: Record<string, number> | undefined;
    if (asksFilling(item, fillings)) {
      if (!isValidMix(l.fillings, split, fillings.map((f) => f.id))) return { ok: false, error: `Elige el relleno de «${item.name}».` };
      byId = normalizeMix(l.fillings!);
      const used = new Set(Object.keys(byId).map((k) => parseMixKey(k)!.filling));
      const gone = fillings.filter((f) => f.soldOut && used.has(f.id)).map((f) => f.name);
      if (gone.length > 0) {
        return { ok: false, error: `Se agotó el relleno de ${gone.join(" y ").toLowerCase()}. Cambia el relleno de «${item.name}» en tu pedido.` };
      }
      // En el pedido el relleno se guarda por su nombre: «dumpling|Puerco»
      named = Object.fromEntries(
        Object.entries(byId).map(([key, n]) => {
          const p = parseMixKey(key)!;
          return [mixKey(p.form, fillings.find((f) => f.id === p.filling)!.name), n];
        }),
      );
    } else if (l.fillings) {
      return { ok: false, error: "Cambiaron los rellenos disponibles. Revisa tu pedido." };
    }

    const key = lineKey(item.id, split, undefined, byId);
    const prev = merged.get(key);
    const quantity = (prev?.quantity ?? 0) + l.quantity;
    if (quantity > orderLimits.maxQuantity) return { ok: false, error: `Demasiadas piezas de «${item.name}».` };
    merged.set(key, { item, quantity, split, fillings: named });
  }
  const lines = [...merged.values()];
  return { ok: true, lines, total: lines.reduce((sum, l) => sum + l.item.price * l.quantity, 0) };
}

/** Líneas listas para la función SQL (`p_items`). */
export function toRpcItems(lines: ResolvedLine[]): CreateOrderArgs["p_items"] {
  return lines.map((l) => ({
    id: l.item.id,
    name: l.item.name,
    price: l.item.price,
    quantity: l.quantity,
    ...(l.split ? { split: l.split } : {}),
    ...(l.fillings ? { fillings: l.fillings } : {}),
  }));
}

/**
 * Pedido de la web: además de las líneas, el día debe ser una fecha de entrega vigente y los datos de entrega
 * completos. `now` es la hora real; las fechas se calculan en la zona horaria del negocio. Con `localSale` (venta
 * local activa hoy) también vale pedir para HOY.
 */
export function buildServerOrder(
  request: OrderRequest,
  now: Date = new Date(),
  items: MenuItem[] = allItems,
  localSale: LocalSaleDay | null = null,
  fillings: LiveFilling[] = [],
): BuildResult {
  const resolved = resolveLines(request.lines, items, fillings);
  if (!resolved.ok) return resolved;

  const dates = deliveryDatesFor(nowInZone(zonaHoraria, now), localSale);
  const fields = validateDetails(request.details, dates);
  if (Object.keys(fields).length > 0) return { ok: false, error: "Faltan datos de entrega o ya no están vigentes.", fields };
  const info = describeOrderInfo(request.details, dates)!;

  return {
    ok: true,
    total: resolved.total,
    itemIds: [...new Set(resolved.lines.map((l) => l.item.id))],
    info,
    args: {
      p_source: "web",
      p_payment_method: request.details.payment,
      p_customer_name: info.name,
      p_note: info.note || null,
      p_delivery_day: request.details.dayKey,
      // Solo el lugar: que sea "otra ubicación" queda en p_delivery_is_other
      p_delivery_point: info.placeShort,
      p_delivery_is_other: info.extraCost,
      p_cash_received: null,
      p_items: toRpcItems(resolved.lines),
    },
  };
}
