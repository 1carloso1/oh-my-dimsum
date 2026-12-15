import type { MenuItem } from "@/types";
import type { LiveFilling } from "@/lib/menu/types";
import { orderLimits } from "./limits";
import { buildServerOrder, type CreateOrderArgs } from "./build";
import { parseOrderRequest } from "./payload";
import { LOCAL_POINT_ID, zonaHoraria } from "@/lib/data/schedule";
import { nowInZone } from "@/lib/deliveryDates";
import type { LocalSaleDay } from "@/lib/localSale";
import type { DetailErrors } from "@/lib/orderDetails";

/** Dependencias externas, inyectadas para poder probar todo sin base de datos real. */
export interface CreateWebOrderDeps {
  /** Productos que se pueden pedir hoy, con los precios de la base de datos. Sin esto se usa el menú del código. */
  items?: MenuItem[];
  /** Rellenos visibles hoy. Con 2 o más, cada plato o paquete debe traer su relleno. Sin esto no se pregunta el relleno. */
  fillings?: LiveFilling[];
  /** Llama a la función SQL create_order. Lanza si falla. */
  createOrder: (args: CreateOrderArgs) => Promise<{ number: number; date: string; total: number }>;
  /** Ids de producto agotados ahora (según el menú de la base de datos). Lanza si no se pudo consultar. */
  findUnavailable: (itemIds: string[]) => Promise<string[]>;
  /** Venta local activa hoy (la que se empieza desde el panel), o null. Lanza si no se pudo consultar. */
  findLocalSale?: () => Promise<LocalSaleDay | null>;
  now: () => Date;
  /** Se llama una vez que el pedido quedó guardado (para avisar al personal). Un fallo aquí no afecta al cliente. */
  onCreated?: (order: { number: number; name: string; total: number; deliveryDay: string; place: string }) => void;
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

  // Solo se consulta si el pedido es para hoy o para recoger en la venta (el resto no la necesita).
  const now = deps.now();
  const today = nowInZone(zonaHoraria, now);
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const { pointId, dayKey } = parsed.value.details;
  let localSale: LocalSaleDay | null = null;
  if (deps.findLocalSale && (pointId === LOCAL_POINT_ID || dayKey === todayKey)) {
    try {
      localSale = await deps.findLocalSale();
    } catch (error) {
      // Sin poder confirmarla, se trata como apagada: el pedido para hoy se rechaza y el cliente puede elegir otro día.
      console.error("No se pudo consultar la venta local:", error instanceof Error ? error.message : error);
    }
  }

  const built = buildServerOrder(parsed.value, now, deps.items, localSale, deps.fillings);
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
          message: `Por ahora se agotó: ${[...new Set(names)].join(", ")}. Quítalo de tu pedido para continuar.`,
          unavailable: [...new Set(unavailable)],
        },
      };
    }
    const created = await deps.createOrder(built.args);
    try {
      deps.onCreated?.({
        number: created.number,
        name: built.args.p_customer_name,
        total: created.total,
        deliveryDay: built.args.p_delivery_day ?? "",
        place: built.args.p_delivery_point ?? "",
      });
    } catch (error) {
      console.error("Aviso de pedido nuevo:", error instanceof Error ? error.message : error);
    }
    return { status: 200, body: { ok: true, ...created } };
  } catch (error) {
    console.error("No se pudo registrar el pedido:", error instanceof Error ? error.message : error);
    return {
      status: 502,
      body: { ok: false, code: "db_error", message: "No pudimos registrar tu pedido en este momento." },
    };
  }
}
