import type { MenuItem } from "@/types";
import type { LiveFilling } from "@/lib/menu/types";
import { LOCAL_POINT_ID, zonaHoraria } from "@/lib/data/schedule";
import { nowInZone } from "@/lib/deliveryDates";
import type { LocalSaleDay } from "@/lib/localSale";
import type { DetailErrors, OrderMessageInfo } from "@/lib/orderDetails";
import { buildServerOrder, type CreateOrderArgs } from "./build";
import { parseOrderRequest, type OrderRequest } from "./payload";

/**
 * Pedido que un cliente hizo por WhatsApp y el personal captura a mano en la caja.
 * Llega igual que uno de la página: productos y cantidades (nunca precios) más los datos de entrega
 * (nombre, día, lugar, forma de pago y nota). Se guarda con el origen "whatsapp".
 */
export interface WhatsappRequest extends OrderRequest {
  kind: "whatsapp";
}

export const isWhatsappRequest = (raw: unknown): boolean =>
  Boolean(raw && typeof raw === "object" && (raw as { kind?: unknown }).kind === "whatsapp");

/** ¿Hace falta saber si hay venta local hoy? Solo si el pedido es para recoger ahí o para hoy. */
export function needsLocalSale(raw: unknown, now: Date): boolean {
  const parsed = parseOrderRequest(raw);
  if (!parsed.ok) return false;
  const today = nowInZone(zonaHoraria, now);
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  return parsed.value.details.pointId === LOCAL_POINT_ID || parsed.value.details.dayKey === todayKey;
}

export type WhatsappBuild =
  | { ok: true; args: CreateOrderArgs & { p_source: "whatsapp" }; total: number; info: OrderMessageInfo }
  | { ok: false; error: string; fields?: DetailErrors };

/**
 * Valida el pedido con las MISMAS reglas que los de la página (productos y precios del menú del servidor, día
 * vigente para ese punto, nombre, lugar y pago) y lo arma con origen "whatsapp". El efectivo no se captura aquí:
 * se cobra al entregar, como en los pedidos de la página.
 */
export function buildWhatsappOrder(
  raw: unknown,
  now: Date = new Date(),
  localSale: LocalSaleDay | null = null,
  items?: MenuItem[],
  fillings?: LiveFilling[],
): WhatsappBuild {
  const parsed = parseOrderRequest(raw);
  if (!parsed.ok) return parsed;
  const built = buildServerOrder(parsed.value, now, items, localSale, fillings);
  if (!built.ok) return built;
  return { ok: true, total: built.total, info: built.info, args: { ...built.args, p_source: "whatsapp" } };
}
