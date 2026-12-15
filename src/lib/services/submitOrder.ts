import type { OrderDetails, OrderLine } from "@/types";
import type { DetailErrors } from "@/lib/orderDetails";
import type { OrderApiResponse } from "@/lib/orders/createWebOrder";

export const SUBMIT_TIMEOUT_MS = 12_000;

export type SubmitResult =
  /** Pedido guardado: `total` es el que calculó el servidor con el menú vigente. */
  | { kind: "ok"; number: number; total: number }
  /** El servidor revisó el pedido y no lo aceptó (agotado, día vencido…): hay que corregirlo. */
  | { kind: "rejected"; code: "invalid" | "unavailable"; message: string; fields?: DetailErrors }
  /**
   * No se pudo guardar. `maybeSaved` es true si la respuesta se perdió (puede que sí se haya guardado): en ese caso
   * no se ofrece reintentar para no duplicar el pedido. `retryable` es false cuando insistir no sirve de nada
   * (registro apagado o límite de peticiones).
   */
  | { kind: "failed"; message: string; maybeSaved: boolean; retryable: boolean };

/** Manda el pedido al servidor. Solo viaja qué productos, cuántos y los datos del cliente: nunca precios. */
export async function submitOrder(
  lines: OrderLine[],
  details: OrderDetails,
  fetchImpl: typeof fetch = fetch,
  timeoutMs: number = SUBMIT_TIMEOUT_MS,
): Promise<SubmitResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const body = JSON.stringify({
    lines: lines.map((l) => ({
      id: l.item.id,
      quantity: l.quantity,
      ...(l.split ? { split: l.split } : {}),
      ...(l.fillings ? { fillings: l.fillings } : {}),
    })),
    details,
  });
  try {
    const res = await fetchImpl("/api/pedidos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      signal: controller.signal,
    });
    let data: OrderApiResponse | null = null;
    try {
      data = (await res.json()) as OrderApiResponse;
    } catch {
      data = null;
    }
    if (data?.ok) return { kind: "ok", number: data.number, total: data.total };
    if (data && !data.ok && (data.code === "invalid" || data.code === "unavailable")) {
      return { kind: "rejected", code: data.code, message: data.message, fields: data.fields };
    }
    if (data && !data.ok) {
      return {
        kind: "failed",
        message: data.message,
        maybeSaved: false,
        retryable: data.code !== "not_configured" && data.code !== "rate_limited",
      };
    }
    // Respuesta que no es de nuestro servidor (error de plataforma, por ejemplo)
    return { kind: "failed", message: "No pudimos registrar tu pedido en este momento.", maybeSaved: res.status >= 500, retryable: true };
  } catch {
    return {
      kind: "failed",
      message: "No pudimos confirmar el registro de tu pedido (revisa tu conexión).",
      maybeSaved: true,
      retryable: true,
    };
  } finally {
    clearTimeout(timer);
  }
}
