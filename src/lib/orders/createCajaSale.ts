import { buildCajaOrder, parseCajaRequest } from "./caja";
import type { CreateOrderArgs } from "./build";

export type SaleResult =
  { ok: true; id: string; number: number; total: number; change: number | null } | { ok: false; error: string };

export interface CajaSaleDeps {
  /** Llama a create_order con la llave de servicio. Lanza si falla. */
  createOrder: (args: CreateOrderArgs) => Promise<{ id: string; number: number; total: number }>;
}

/** Reglas de una venta de caja: forma, precios del menú, efectivo suficiente y guardado. */
export async function createCajaSale(raw: unknown, deps: CajaSaleDeps): Promise<SaleResult> {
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
