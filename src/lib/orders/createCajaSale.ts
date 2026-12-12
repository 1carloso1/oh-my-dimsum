import type { DetailErrors, OrderMessageInfo } from "@/lib/orderDetails";
import type { LocalSaleDay } from "@/lib/localSale";
import { buildCajaOrder, parseCajaRequest } from "./caja";
import type { CreateOrderArgs } from "./build";
import { buildWhatsappOrder, isWhatsappRequest, needsLocalSale } from "./whatsapp";

export type SaleResult =
  | {
      ok: true;
      id: string;
      number: number;
      total: number;
      change: number | null;
      /** Solo en pedidos de WhatsApp: cuándo y dónde se entrega, para confirmarlo en pantalla. */
      whatsapp?: Pick<OrderMessageInfo, "delivery" | "place" | "name">;
    }
  | { ok: false; error: string; fields?: DetailErrors };

export interface CajaSaleDeps {
  /** Llama a create_order con la llave de servicio. Lanza si falla. */
  createOrder: (args: CreateOrderArgs) => Promise<{ id: string; number: number; total: number }>;
  /** Venta local activa hoy (para pedidos de WhatsApp de hoy o para recoger ahí). Lanza si no se pudo consultar. */
  findLocalSale?: () => Promise<LocalSaleDay | null>;
  now?: () => Date;
}

/** Reglas de una venta de caja o de un pedido de WhatsApp: forma, precios del menú, entrega y guardado. */
export async function createCajaSale(raw: unknown, deps: CajaSaleDeps): Promise<SaleResult> {
  if (isWhatsappRequest(raw)) return createWhatsappSale(raw, deps);

  const parsed = parseCajaRequest(raw);
  if (!parsed.ok) return parsed;
  const built = buildCajaOrder(parsed.value);
  if (!built.ok) return built;
  try {
    const created = await deps.createOrder(built.args);
    // El total y el cambio son los del servidor (calculados con el menú), no los que viera el navegador
    return { ok: true, id: created.id, number: created.number, total: created.total, change: built.change };
  } catch (error) {
    console.error("No se pudo registrar la venta:", error instanceof Error ? error.message : error);
    return { ok: false, error: "No se pudo registrar la venta. Revisa la conexión e inténtalo de nuevo." };
  }
}

async function createWhatsappSale(raw: unknown, deps: CajaSaleDeps): Promise<SaleResult> {
  const now = (deps.now ?? (() => new Date()))();
  let localSale: LocalSaleDay | null = null;
  if (deps.findLocalSale && needsLocalSale(raw, now)) {
    try {
      localSale = await deps.findLocalSale();
    } catch (error) {
      // Sin poder confirmarla se trata como apagada: el pedido para hoy se rechaza y se puede elegir otro día.
      console.error("No se pudo consultar la venta local:", error instanceof Error ? error.message : error);
    }
  }

  const built = buildWhatsappOrder(raw, now, localSale);
  if (!built.ok) return built;
  try {
    const created = await deps.createOrder(built.args);
    return {
      ok: true,
      id: created.id,
      number: created.number,
      total: created.total,
      change: null,
      whatsapp: { name: built.info.name, delivery: built.info.delivery, place: built.info.place },
    };
  } catch (error) {
    console.error("No se pudo registrar el pedido de WhatsApp:", error instanceof Error ? error.message : error);
    return { ok: false, error: "No se pudo registrar el pedido. Revisa la conexión e inténtalo de nuevo." };
  }
}
