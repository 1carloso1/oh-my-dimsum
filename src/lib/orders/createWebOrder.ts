import { orderLimits } from "./limits";
import { buildServerOrder, type CreateOrderArgs } from "./build";
import { parseOrderRequest } from "./payload";
import type { DetailErrors } from "@/lib/orderDetails";

/** Dependencias externas, inyectadas para poder probar todo sin base de datos real. */
export interface CreateWebOrderDeps {
  /** Llama a la función SQL create_order. Lanza si falla. */
  createOrder: (args: CreateOrderArgs) => Promise<{ number: number; date: string; total: number }>;
  /** Ids de producto marcados "agotado hoy" entre los pedidos. Lanza si no se pudo consultar. */
  findUnavailable: (itemIds: string[]) => Promise<string[]>;
  now: () => Date;
}

export type OrderApiResponse =
  | { ok: true; number: number; date: string; total: number }
  | { ok: false; code: "invalid" | "unavailable" | "rate_limited" | "not_configured" | "db_error"; message: string; fields?: DetailErrors; unavailable?: string[]; retryAfterSec?: number };

export interface OrderApiResult {
  status: number;
  body: OrderApiResponse;
}

/** Reglas completas de "recibir un pedido de la web": forma, menú, entrega, disponibilidad y guardado. */
export async function createWebOrder(rawBody: string, deps: CreateWebOrderDeps): Promise<OrderApiResult> {
  if (rawBody.length > orderLimits.maxBodyChars) {
    return { status: 413, body: { ok: false, code: "invalid", message: "El pedido es demasiado grande." } };
  }
  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch {
    return { status: 400, body: { ok: false, code: "invalid", message: "Pedido inválido." } };
  }

  const parsed = parseOrderRequest(json);
  if (!parsed.ok) return { status: 400, body: { ok: false, code: "invalid", message: parsed.error } };

  const built = buildServerOrder(parsed.value, deps.now());
  if (!built.ok) return { status: 400, body: { ok: false, code: "invalid", message: built.error, fields: built.fields } };

  try {
    const unavailable = await deps.findUnavailable(built.itemIds);
    if (unavailable.length > 0) {
      const names = built.args.p_items.filter((i) => unavailable.includes(i.id)).map((i) => i.name);
      return {
        status: 409,
        body: {
          ok: false,
          code: "unavailable",
          message: `Por hoy se agotó: ${[...new Set(names)].join(", ")}. Quítalo de tu pedido para continuar.`,
          unavailable: [...new Set(unavailable)],
        },
      };
    }
    const created = await deps.createOrder(built.args);
    return { status: 200, body: { ok: true, ...created } };
  } catch (error) {
    console.error("No se pudo registrar el pedido:", error instanceof Error ? error.message : error);
    return {
      status: 502,
      body: { ok: false, code: "db_error", message: "No pudimos registrar tu pedido en este momento." },
    };
  }
}
