import { describeSplit } from "@/lib/orderLines";
import { describeStoredMix } from "@/lib/fillings";
import { formatDay, type DayGroup, type OrderRow, type OrderStatus, type StatusAction } from "@/lib/panel/orders";
import type { PieceSplit } from "@/types";

/**
 * Reglas de la pantalla de cocina (`/cocina`): qué pedidos se ven, en qué vista y qué botones tiene cada uno.
 * Todo es lógica pura para poder probarla sin pantalla ni base de datos.
 */

export type KitchenView = "preparar" | "listas";

export const kitchenViews: { id: KitchenView; label: string; statuses: OrderStatus[] }[] = [
  { id: "preparar", label: "Por preparar", statuses: ["nueva", "preparando"] },
  { id: "listas", label: "Listas", statuses: ["lista"] },
];

/** Estados que la cocina necesita cargar (todo lo activo). */
export const kitchenStatuses: OrderStatus[] = kitchenViews.flatMap((v) => v.statuses);

export function parseKitchenView(raw: unknown): KitchenView {
  return raw === "listas" ? "listas" : "preparar";
}

/** Pedidos que corresponden a una vista de la cocina. */
export function ordersInView(orders: OrderRow[], view: KitchenView): OrderRow[] {
  const statuses = kitchenViews.find((v) => v.id === view)!.statuses;
  return orders.filter((o) => statuses.includes(o.status));
}

/**
 * Botones de un pedido en cocina: un solo paso adelante (grande, el que se usa todo el tiempo) y uno atrás por si
 * se tocó sin querer. Cancelar y reabrir no están aquí: eso se hace desde la caja o el panel.
 */
export function kitchenActions(status: OrderStatus): { forward?: StatusAction; back?: StatusAction } {
  switch (status) {
    case "nueva":
      return { forward: { label: "Empezar", status: "preparando" } };
    case "preparando":
      return {
        forward: { label: "¡Lista!", status: "lista" },
        back: { label: "Regresar a nueva", status: "nueva" },
      };
    case "lista":
      return {
        forward: { label: "Entregada", status: "entregada" },
        back: { label: "Regresar a preparando", status: "preparando" },
      };
    default:
      return {};
  }
}

/** Suma un número de días a una fecha "AAAA-MM-DD" (sin depender de la zona horaria del navegador). */
export function addDays(key: string, days: number): string {
  const [y, m, d] = key.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  const p = (n: number) => String(n).padStart(2, "0");
  return `${date.getUTCFullYear()}-${p(date.getUTCMonth() + 1)}-${p(date.getUTCDate())}`;
}

/** "Hoy", "Mañana" o "Atrasado" según el día de entrega; "" para cualquier otro día. */
export function relativeDay(day: string | null, todayKey: string): string {
  if (!day) return "";
  if (day < todayKey) return "Atrasado";
  if (day === todayKey) return "Hoy";
  if (day === addDays(todayKey, 1)) return "Mañana";
  return "";
}

/** Título de un grupo en cocina: "Venta local", "Hoy · Jueves 3 dic", "Atrasado · Sábado 28 nov". */
export function kitchenGroupTitle(g: Pick<DayGroup, "kind" | "day">, todayKey: string): string {
  if (g.kind === "local") return "Venta local";
  const rel = relativeDay(g.day, todayKey);
  return rel ? `${rel} · ${formatDay(g.day)}` : formatDay(g.day);
}

/** Reparto multiplicado por la cantidad: 2 platos de "3 y 3" son 6 dumplings y 6 gyozas por hacer. */
export function scaleSplit(split: PieceSplit, quantity: number): PieceSplit {
  return Object.fromEntries(Object.entries(split).map(([id, n]) => [id, n * quantity]));
}

/** Lo que se ve en cocina de una línea con reparto: el de cada pieza y, si piden más de una, el total por hacer. */
export function describeItemSplit(split: PieceSplit, quantity: number): { each: string; total: string | null } {
  return {
    each: describeSplit(split),
    total: quantity > 1 ? describeSplit(scaleSplit(split, quantity)) : null,
  };
}

/** Folios que aparecen ahora y no estaban antes. Con `known` en null (primera carga) no se avisa de nada. */
export function newOrderIds(known: ReadonlySet<string> | null, current: readonly string[]): string[] {
  if (known === null) return [];
  return current.filter((id) => !known.has(id));
}

/**
 * Igual que describeItemSplit, pero para el relleno por tipo (guardado por nombre): «3 dumplings de puerco y 3 gyozas de res»,
 * y con varias unidades el total por hacer.
 */
export function describeItemFillings(fillings: Record<string, number>, quantity: number): { each: string; total: string | null } {
  return {
    each: describeStoredMix(fillings),
    total: quantity > 1 ? describeStoredMix(scaleSplit(fillings, quantity)) : null,
  };
}
