"use client";

import { useCallback, useEffect, useState } from "react";
import { parseLocalSaleResponse, type LocalSaleDay } from "@/lib/localSale";

/**
 * ¿Hay venta local activa hoy? Se consulta a `/api/venta-local` cada vez que `enabled` pasa a true (al abrir el
 * pedido). Si falla la red o la respuesta, se asume que no hay y el pedido sigue con los días de siempre.
 * `refresh` vuelve a consultar (por ejemplo, si el servidor rechazó el pedido por la fecha).
 */
export function useLocalSale(enabled: boolean, fetchImpl: typeof fetch = fetch) {
  const [sale, setSale] = useState<LocalSaleDay | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    (async () => {
      try {
        const res = await fetchImpl("/api/venta-local", { cache: "no-store", signal: controller.signal });
        setSale(res.ok ? parseLocalSaleResponse(await res.json()) : null);
      } catch {
        if (!controller.signal.aborted) setSale(null);
      }
    })();
    return () => controller.abort();
  }, [enabled, tick, fetchImpl]);

  const refresh = useCallback(() => setTick((n) => n + 1), []);
  return { sale, refresh };
}
