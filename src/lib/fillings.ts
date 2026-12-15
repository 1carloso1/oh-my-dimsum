import type { MenuItem, PieceType } from "@/types";
import type { LiveFilling } from "@/lib/menu/types";

/**
 * Los rellenos se reparten igual que gyoza/dumpling: un plato de 6 piezas puede ser «4 de puerco y 2 de res».
 * Para reusar toda la lógica del reparto (lib/orderLines.ts) cada relleno se ve como un "tipo de pieza".
 */
export function fillingTypes(fillings: LiveFilling[]): PieceType[] {
  return fillings.map((f) => {
    const phrase = `de ${f.name.toLowerCase()}`;
    return { id: f.id, singular: phrase, plural: phrase, label: f.name };
  });
}

/** Con un solo relleno visible (o ninguno) no se pregunta: el pedido se ve y se guarda como siempre. */
export function asksFilling(item: Pick<MenuItem, "pieces">, fillings: LiveFilling[]): boolean {
  return item.pieces !== undefined && fillings.length >= 2;
}

/**
 * Cómo se lee el relleno de un pedido ya guardado: sus llaves son los NOMBRES del momento ({"Puerco": 4, "Res": 2}).
 * → «4 de puerco y 2 de res».
 */
export function describeNamedFillings(fillings: Record<string, number>): string {
  const parts = Object.entries(fillings)
    .filter(([, n]) => n > 0)
    .map(([name, n]) => `${n} de ${name.toLowerCase()}`);
  if (parts.length <= 1) return parts[0] ?? "";
  return `${parts.slice(0, -1).join(", ")} y ${parts[parts.length - 1]}`;
}

/**
 * Lo que se lee bajo un producto del pedido (carrito, resumen, WhatsApp): el reparto de gyoza/dumpling y, si lo hay,
 * el de relleno. «3 dumplings y 3 gyozas · 4 de puerco y 2 de res». `list` es la lista de rellenos visibles.
 */
export function describeLinePieces(
  line: { split?: Record<string, number>; fillings?: Record<string, number> },
  list: LiveFilling[],
  describeSplit: (split: Record<string, number>, types?: PieceType[]) => string,
): string {
  return [
    line.split ? describeSplit(line.split) : "",
    line.fillings ? describeSplit(line.fillings, fillingTypes(list)) : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
