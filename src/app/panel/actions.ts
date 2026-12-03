"use server";

import { requireStaff } from "@/lib/auth/requireStaff";
import { parseOrderPatch, type OrderPatchInput } from "@/lib/orders/orderPatch";

export type UpdateResult = { ok: true } | { ok: false; error: string };

/**
 * Cambia el estado, confirma el pago de un pedido. Se hace con la sesión del personal: las reglas de la base
 * solo le dejan modificar esas columnas. Lo usan la pantalla de pedidos y la caja.
 */
export async function updateOrder(orderId: unknown, patch: OrderPatchInput): Promise<UpdateResult> {
  const staff = await requireStaff();
  if (!staff) return { ok: false, error: "Tu sesión no tiene acceso. Vuelve a iniciar sesión." };
  if (typeof orderId !== "string" || !/^[0-9a-f-]{36}$/i.test(orderId)) return { ok: false, error: "Pedido inválido." };
  const parsed = parseOrderPatch(patch);
  if (!parsed.ok) return parsed;

  const { data, error } = await staff.supabase.from("orders").update(parsed.value).eq("id", orderId).select("id");
  if (error) return { ok: false, error: "No se pudo actualizar el pedido." };
  if (!data || data.length === 0) return { ok: false, error: "No se encontró el pedido o no tienes permiso." };
  return { ok: true };
}
