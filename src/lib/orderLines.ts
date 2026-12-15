import type { PieceSplit, PieceType } from "@/types";
import { pieceTypes as defaultTypes } from "@/lib/data/pieceTypes";

/** Quita los tipos en 0 y deja los demás en el orden de `types`. */
export function normalizeSplit(split: PieceSplit, types: PieceType[] = defaultTypes): PieceSplit {
  const result: PieceSplit = {};
  for (const t of types) {
    const n = split[t.id] ?? 0;
    if (n > 0) result[t.id] = n;
  }
  return result;
}

export function splitTotal(split: PieceSplit): number {
  return Object.values(split).reduce((sum, n) => sum + n, 0);
}

/** Un reparto es válido si son enteros no negativos de tipos conocidos y suman exactamente las piezas del producto. */
export function isValidSplit(split: PieceSplit | undefined, pieces: number, types: PieceType[] = defaultTypes): boolean {
  if (!split) return false;
  const known = new Set(types.map((t) => t.id));
  const values = Object.entries(split);
  if (values.some(([id, n]) => !known.has(id) || !Number.isInteger(n) || n < 0)) return false;
  return splitTotal(split) === pieces;
}

/**
 * Identifica una línea del pedido: el id del producto y, si lo tiene, su reparto.
 * "gd-6" sin reparto; "gd-6|dumpling:3,gyoza:3" con reparto; "gd-6|dumpling:3,gyoza:3|r:puerco:4,res:2" con relleno.
 * Mismo reparto y mismo relleno = misma línea.
 */
export function lineKey(itemId: string, split?: PieceSplit, types: PieceType[] = defaultTypes, fillings?: PieceSplit): string {
  const parts = split ? Object.entries(normalizeSplit(split, types)).map(([id, n]) => `${id}:${n}`) : [];
  const base = parts.length ? `${itemId}|${parts.join(",")}` : itemId;
  // El relleno también distingue la línea: «3+3 de puerco» y «3+3 de res» son líneas distintas (ids ordenados).
  const fill = fillings
    ? Object.entries(fillings)
        .filter(([, n]) => n > 0)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([id, n]) => `${id}:${n}`)
    : [];
  return fill.length ? `${base}|r:${fill.join(",")}` : base;
}

/** "3 dumplings y 3 gyozas", "6 gyozas", "1 dumpling". */
export function describeSplit(split: PieceSplit, types: PieceType[] = defaultTypes): string {
  const parts = types
    .filter((t) => (split[t.id] ?? 0) > 0)
    .map((t) => `${split[t.id]} ${split[t.id] === 1 ? t.singular : t.plural}`);
  if (parts.length <= 1) return parts[0] ?? "";
  return `${parts.slice(0, -1).join(", ")} y ${parts[parts.length - 1]}`;
}

/** Reparto en partes iguales entre todos los tipos, o null si las piezas no se dividen exacto (ej. 1 pieza). */
export function evenSplit(pieces: number, types: PieceType[] = defaultTypes): PieceSplit | null {
  if (types.length === 0 || pieces % types.length !== 0) return null;
  const each = pieces / types.length;
  return Object.fromEntries(types.map((t) => [t.id, each]));
}

/** Todas las piezas de un solo tipo. */
export function allOf(typeId: string, pieces: number): PieceSplit {
  return { [typeId]: pieces };
}

/**
 * Suma una pieza al tipo indicado. Si ya están todas repartidas, se la quita al otro tipo
 * que tenga más (así se pasa de "3+3" a "4+2" con un toque).
 */
export function incrementSplit(split: PieceSplit, typeId: string, pieces: number, types: PieceType[] = defaultTypes): PieceSplit {
  const next: PieceSplit = { ...split };
  if (splitTotal(next) >= pieces) {
    const donor = types
      .filter((t) => t.id !== typeId && (next[t.id] ?? 0) > 0)
      .sort((a, b) => (next[b.id] ?? 0) - (next[a.id] ?? 0))[0];
    if (!donor) return split; // ya tiene todas las piezas de este tipo
    next[donor.id] = (next[donor.id] ?? 0) - 1;
  }
  next[typeId] = (next[typeId] ?? 0) + 1;
  return next;
}

export function decrementSplit(split: PieceSplit, typeId: string): PieceSplit {
  if ((split[typeId] ?? 0) <= 0) return split;
  return { ...split, [typeId]: (split[typeId] ?? 0) - 1 };
}
