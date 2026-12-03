import { activeStatuses, type OrderStatus } from "@/lib/panel/orders";

export interface ActiveCounts {
  /** Nuevas o en preparación (lo que la cocina tiene por hacer). */
  toPrepare: number;
  /** Listas esperando entrega. */
  ready: number;
}

/** Cuenta los pedidos activos a partir de las filas `{ status }` que devuelve Supabase; lo que no tenga forma se ignora. */
export function countActive(data: unknown): ActiveCounts {
  const counts: ActiveCounts = { toPrepare: 0, ready: 0 };
  if (!Array.isArray(data)) return counts;
  for (const row of data) {
    const status = row && typeof row === "object" ? (row as { status?: unknown }).status : undefined;
    if (!activeStatuses.includes(status as OrderStatus)) continue;
    if (status === "lista") counts.ready += 1;
    else counts.toPrepare += 1;
  }
  return counts;
}
