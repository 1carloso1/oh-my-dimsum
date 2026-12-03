import { activeStatuses, type OrderStatus } from "@/lib/panel/orders";

/** Cambios que el personal puede hacer a un pedido (lo demás es de solo lectura). */
export interface OrderPatchInput {
  status?: OrderStatus;
  paymentStatus?: "pendiente" | "confirmado";
}

export type PatchParse =
  | { ok: true; value: { status?: OrderStatus; payment_status?: "pendiente" | "confirmado" } }
  | { ok: false; error: string };

const allStatuses: OrderStatus[] = [...activeStatuses, "entregada", "cancelada"];

export function parseOrderPatch(raw: unknown): PatchParse {
  if (!raw || typeof raw !== "object") return { ok: false, error: "Cambio inválido." };
  const { status, paymentStatus } = raw as Record<string, unknown>;
  const value: { status?: OrderStatus; payment_status?: "pendiente" | "confirmado" } = {};
  if (status !== undefined) {
    if (!allStatuses.includes(status as OrderStatus)) return { ok: false, error: "Estado inválido." };
    value.status = status as OrderStatus;
  }
  if (paymentStatus !== undefined) {
    if (paymentStatus !== "pendiente" && paymentStatus !== "confirmado")
      return { ok: false, error: "Estado de pago inválido." };
    value.payment_status = paymentStatus;
  }
  if (Object.keys(value).length === 0) return { ok: false, error: "No hay nada que cambiar." };
  return { ok: true, value };
}
