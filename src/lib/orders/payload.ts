import type { OrderDetails, PieceSplit } from "@/types";
import { sanitizeDetails } from "@/lib/orderDetails";
import { orderLimits } from "./limits";

/** Lo único que manda el navegador: qué productos y cuántos, y los datos del cliente. Nunca precios ni totales. */
export interface OrderRequest {
  lines: { id: string; quantity: number; split?: PieceSplit }[];
  details: OrderDetails;
}

export type ParseResult = { ok: true; value: OrderRequest } | { ok: false; error: string };

const invalid = (error: string): ParseResult => ({ ok: false, error });

/** Revisa la forma de lo recibido (la validez contra el menú y las entregas se revisa en buildServerOrder). */
export function parseOrderRequest(raw: unknown): ParseResult {
  if (!raw || typeof raw !== "object") return invalid("Pedido inválido.");
  const { lines, details } = raw as { lines?: unknown; details?: unknown };
  if (!Array.isArray(lines) || lines.length === 0) return invalid("El pedido no tiene productos.");
  if (lines.length > orderLimits.maxLines) return invalid("El pedido tiene demasiados productos.");

  const parsed: OrderRequest["lines"] = [];
  for (const l of lines) {
    if (!l || typeof l !== "object") return invalid("Pedido inválido.");
    const { id, quantity, split } = l as Record<string, unknown>;
    if (typeof id !== "string" || id.length === 0 || id.length > 60) return invalid("Pedido inválido.");
    if (typeof quantity !== "number" || !Number.isInteger(quantity) || quantity < 1 || quantity > orderLimits.maxQuantity) {
      return invalid("Cantidad inválida.");
    }
    if (split !== undefined) {
      if (!split || typeof split !== "object" || Array.isArray(split)) return invalid("Pedido inválido.");
      const entries = Object.entries(split as Record<string, unknown>);
      if (entries.length > 10 || entries.some(([k, v]) => k.length > 30 || typeof v !== "number" || !Number.isInteger(v) || v < 0 || v > 99)) {
        return invalid("Reparto de piezas inválido.");
      }
    }
    parsed.push({ id, quantity, ...(split !== undefined ? { split: split as PieceSplit } : {}) });
  }
  return { ok: true, value: { lines: parsed, details: sanitizeDetails(details) } };
}
