import { atajosMaximos, denominaciones } from "@/lib/data/caja";

/** "$1,250", "200", " 50 " → número entero de pesos; vacío o inválido → null. Sin centavos ni negativos. */
export function parsePesos(input: string): number | null {
  const clean = input.replace(/[\s$,]/g, "");
  if (!/^\d{1,6}$/.test(clean)) return null;
  const value = Number(clean);
  return Number.isSafeInteger(value) ? value : null;
}

/** Cambio a devolver; null si lo recibido no alcanza (o no se capturó). */
export function changeFor(total: number, received: number | null): number | null {
  if (received === null || received < total) return null;
  return received - total;
}

/**
 * Atajos de "el cliente dio…": billetes de la lista que alcanzan el total (los más cercanos primero).
 * Si el total es mayor que todos los billetes, no hay atajos y se captura a mano.
 */
export function cashShortcuts(total: number, bills: number[] = denominaciones, max: number = atajosMaximos): number[] {
  return [...new Set(bills)]
    .filter((b) => b >= total && b !== total)
    .sort((a, b) => a - b)
    .slice(0, max);
}
