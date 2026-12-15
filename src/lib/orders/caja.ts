import type { MenuItem } from "@/types";
import type { LiveFilling } from "@/lib/menu/types";
import { paymentMethods } from "@/lib/data/payments";
import { limits } from "@/lib/orderDetails";
import { resolveLines, toRpcItems, type CreateOrderArgs } from "./build";
import { orderLimits } from "./limits";
import { parseOrderRequest } from "./payload";

/** Venta de la caja tal como llega del navegador (sin precios). */
export interface CajaRequest {
  lines: { id: string; quantity: number; split?: Record<string, number>; fillings?: Record<string, number> }[];
  payment: "efectivo" | "transferencia";
  /** Solo efectivo: lo que entregó el cliente; vacío = no se capturó. */
  cashReceived: number | null;
  name: string;
  note: string;
}

export type CajaParse = { ok: true; value: CajaRequest } | { ok: false; error: string };

export function parseCajaRequest(raw: unknown): CajaParse {
  if (!raw || typeof raw !== "object") return { ok: false, error: "Venta inválida." };
  const r = raw as Record<string, unknown>;
  // La forma de las líneas se revisa igual que en la web
  const lines = parseOrderRequest({ lines: r.lines, details: {} });
  if (!lines.ok) return lines;

  const payment = paymentMethods.find((m) => m.id === r.payment)?.id;
  if (!payment) return { ok: false, error: "Elige la forma de pago." };

  let cashReceived: number | null = null;
  if (r.cashReceived !== null && r.cashReceived !== undefined) {
    if (
      typeof r.cashReceived !== "number" ||
      !Number.isInteger(r.cashReceived) ||
      r.cashReceived < 0 ||
      r.cashReceived > 999_999
    ) {
      return { ok: false, error: "Monto recibido inválido." };
    }
    cashReceived = r.cashReceived;
  }

  const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
  return {
    ok: true,
    value: {
      lines: lines.value.lines,
      payment,
      cashReceived,
      name: text(r.name, limits.name),
      note: text(r.note, limits.note),
    },
  };
}

export type CajaBuild =
  | { ok: true; args: CreateOrderArgs & { p_source: "caja" }; total: number; change: number | null }
  | { ok: false; error: string };

/** Arma la venta con precios del menú del servidor y valida el efectivo recibido contra el total real. */
export function buildCajaOrder(request: CajaRequest, items?: MenuItem[], fillings?: LiveFilling[]): CajaBuild {
  const resolved = resolveLines(request.lines, items, fillings);
  if (!resolved.ok) return resolved;
  if (resolved.lines.length > orderLimits.maxLines) return { ok: false, error: "La venta tiene demasiados productos." };

  const cash = request.payment === "efectivo" ? request.cashReceived : null;
  if (cash !== null && cash < resolved.total) {
    return { ok: false, error: `El efectivo recibido ($${cash}) no alcanza para el total ($${resolved.total}).` };
  }
  return {
    ok: true,
    total: resolved.total,
    change: cash === null ? null : cash - resolved.total,
    args: {
      p_source: "caja",
      p_payment_method: request.payment,
      p_customer_name: request.name,
      p_note: request.note || null,
      p_delivery_day: null,
      p_delivery_point: null,
      p_delivery_is_other: false,
      p_cash_received: cash,
      p_items: toRpcItems(resolved.lines),
    },
  };
}
