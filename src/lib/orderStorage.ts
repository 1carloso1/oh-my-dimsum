import type { MenuItem, OrderDetails, OrderLine, PieceSplit } from "@/types";
import { isValidSplit, lineKey, normalizeSplit } from "@/lib/orderLines";
import { sanitizeDetails } from "@/lib/orderDetails";

/** En localStorage solo se guarda qué y cuánto, nunca precios: al recuperar, se toman los del menú actual. */
export interface StoredLine {
  id: string;
  split?: PieceSplit;
  quantity: number;
}

export interface StoredOrder {
  lines: StoredLine[];
  details: OrderDetails;
}

export const ORDER_KEY = "ohmydimsum:pedido:v1";
export const LAST_ORDER_KEY = "ohmydimsum:ultimo-pedido:v1";
export const MAX_QUANTITY = 99;

export function toStored(lines: OrderLine[], details: OrderDetails): StoredOrder {
  return {
    lines: lines.map((l) => ({ id: l.item.id, ...(l.split ? { split: l.split } : {}), quantity: l.quantity })),
    details,
  };
}

/** Lee el JSON guardado con tolerancia total: cualquier cosa rara devuelve null o se descarta. */
export function parseStored(raw: string | null): StoredOrder | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as { lines?: unknown; details?: unknown };
    if (!data || !Array.isArray(data.lines)) return null;
    const lines: StoredLine[] = [];
    for (const l of data.lines) {
      if (!l || typeof l !== "object") continue;
      const { id, split, quantity } = l as Record<string, unknown>;
      if (typeof id !== "string") continue;
      if (typeof quantity !== "number" || !Number.isInteger(quantity) || quantity < 1) continue;
      lines.push({
        id,
        quantity: Math.min(quantity, MAX_QUANTITY),
        ...(split && typeof split === "object" ? { split: split as PieceSplit } : {}),
      });
    }
    return { lines, details: sanitizeDetails(data.details) };
  } catch {
    return null;
  }
}

/**
 * Reconstruye las líneas con los productos del menú de hoy: ids que ya no existen, repartos que ya no
 * suman las piezas del producto, o productos sin piezas con reparto, se descartan. Líneas repetidas se suman.
 */
export function restoreLines(stored: StoredLine[], menuItems: MenuItem[]): OrderLine[] {
  const byKey = new Map<string, OrderLine>();
  for (const s of stored) {
    const item = menuItems.find((m) => m.id === s.id);
    if (!item) continue;
    let split: PieceSplit | undefined;
    if (item.pieces !== undefined) {
      if (!isValidSplit(s.split, item.pieces)) continue;
      split = normalizeSplit(s.split!);
    } else if (s.split) {
      continue;
    }
    const key = lineKey(item.id, split);
    const prev = byKey.get(key);
    byKey.set(key, { key, item, split, quantity: Math.min(MAX_QUANTITY, (prev?.quantity ?? 0) + s.quantity) });
  }
  return [...byKey.values()];
}

// localStorage puede no existir o lanzar errores (modo privado, datos bloqueados): todo es opcional.
export function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStorage(key: string, value: string | null): void {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    /* sin almacenamiento: el pedido sigue funcionando en memoria */
  }
}
