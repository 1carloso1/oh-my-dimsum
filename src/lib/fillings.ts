import type { MenuItem, PieceSplit, PieceType } from "@/types";
import type { LiveFilling } from "@/lib/menu/types";
import { pieceTypes } from "@/lib/data/pieceTypes";
import { describeSplit } from "@/lib/orderLines";

/**
 * El relleno se elige POR TIPO de pieza: de los 3 dumplings, cuántos de puerco y cuántos de res; y lo mismo con las gyozas.
 * Así cocina sabe exactamente qué hacer de cada cosa. Se guarda como un reparto conjunto con llaves «tipo|relleno»:
 * { "dumpling|puerco": 3, "gyoza|res": 3 } (en el navegador el relleno va por id; en el pedido guardado, por su NOMBRE del momento).
 *
 * Para reusar la lógica del reparto (lib/orderLines.ts) cada relleno también se ve como un "tipo de pieza".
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

// ───────── Reparto conjunto «tipo|relleno» ─────────

export const mixKey = (formId: string, fillingKey: string) => `${formId}|${fillingKey}`;

/** «dumpling|puerco» → { form, filling }. El tipo no lleva «|», así que el nombre del relleno puede tener cualquier carácter. */
export function parseMixKey(key: string): { form: string; filling: string } | null {
  const i = key.indexOf("|");
  return i > 0 && i < key.length - 1 ? { form: key.slice(0, i), filling: key.slice(i + 1) } : null;
}

/** ¿Es un reparto conjunto (todas las llaves son «tipo|relleno»)? Los pedidos antiguos guardaban solo { Puerco: 4 }. */
export function isJointMix(mix: Record<string, number> | null | undefined): mix is Record<string, number> {
  const keys = Object.keys(mix ?? {});
  return keys.length > 0 && keys.every((k) => parseMixKey(k) !== null);
}

/**
 * El reparto es válido si son enteros no negativos de tipos y rellenos conocidos y, por cada tipo, suma exactamente las
 * piezas de ese tipo en `split` (así nunca contradice el reparto de gyoza/dumpling).
 */
export function isValidMix(
  mix: PieceSplit | undefined,
  split: PieceSplit | undefined,
  fillingIds: string[],
  formIds: string[] = pieceTypes.map((t) => t.id),
): boolean {
  if (!mix || !split || typeof mix !== "object") return false;
  const sums = new Map<string, number>();
  for (const [key, n] of Object.entries(mix)) {
    const parsed = parseMixKey(key);
    if (!parsed || !formIds.includes(parsed.form) || !fillingIds.includes(parsed.filling)) return false;
    if (!Number.isInteger(n) || n < 0) return false;
    sums.set(parsed.form, (sums.get(parsed.form) ?? 0) + n);
  }
  return formIds.every((f) => (sums.get(f) ?? 0) === (split[f] ?? 0));
}

/** Quita los ceros. */
export function normalizeMix(mix: PieceSplit): PieceSplit {
  return Object.fromEntries(Object.entries(mix).filter(([, n]) => n > 0));
}

/** Piezas de un tipo repartidas por relleno: { puerco: 3, res: 1 }. */
export function fillingsOfForm(mix: PieceSplit | undefined, formId: string): PieceSplit {
  const out: PieceSplit = {};
  for (const [key, n] of Object.entries(mix ?? {})) {
    const p = parseMixKey(key);
    if (p && p.form === formId && n > 0) out[p.filling] = n;
  }
  return out;
}

/**
 * «3 dumplings de res, 3 gyozas de puerco». `labelOf` convierte la parte del relleno de cada llave (un id en el navegador,
 * un nombre en el pedido guardado) al texto; `order` es el orden de los rellenos (por defecto, alfabético).
 */
export function describeMix(mix: PieceSplit, labelOf: (fillingKey: string) => string = (k) => k, order?: string[]): string {
  const parts: string[] = [];
  for (const form of pieceTypes) {
    const entries = Object.entries(fillingsOfForm(mix, form.id));
    entries.sort(([a], [b]) => (order ? order.indexOf(a) - order.indexOf(b) : labelOf(a).localeCompare(labelOf(b), "es")));
    for (const [filling, n] of entries) {
      parts.push(`${n} ${n === 1 ? form.singular : form.plural} de ${labelOf(filling).toLowerCase()}`);
    }
  }
  if (parts.length <= 1) return parts[0] ?? "";
  return `${parts.slice(0, -1).join(", ")} y ${parts[parts.length - 1]}`;
}

/**
 * Cómo se lee el relleno de un pedido ya guardado ({"dumpling|Puerco": 3, "gyoza|Res": 3}): «3 dumplings de puerco y 3 gyozas
 * de res». Los pedidos antiguos (solo {"Puerco": 4, "Res": 2}) se leen como «4 de puerco y 2 de res».
 */
export function describeStoredMix(mix: Record<string, number>): string {
  if (isJointMix(mix)) return describeMix(mix);
  return describeNamedFillings(mix);
}

/** Relleno de un pedido antiguo, sin tipo. */
export function describeNamedFillings(fillings: Record<string, number>): string {
  const parts = Object.entries(fillings)
    .filter(([, n]) => n > 0)
    .map(([name, n]) => `${n} de ${name.toLowerCase()}`);
  if (parts.length <= 1) return parts[0] ?? "";
  return `${parts.slice(0, -1).join(", ")} y ${parts[parts.length - 1]}`;
}

/**
 * Lo que se lee bajo un producto del pedido en el navegador (carrito, resumen, WhatsApp): con relleno, el reparto conjunto
 * («3 dumplings de puerco y 3 gyozas de res»); sin él, solo el de gyoza/dumpling. `list` son los rellenos visibles.
 */
export function describeLinePieces(line: { split?: PieceSplit; fillings?: PieceSplit }, list: LiveFilling[]): string {
  if (line.fillings && Object.keys(line.fillings).length > 0) {
    const names = new Map(list.map((f) => [f.id, f.name]));
    return describeMix(line.fillings, (id) => names.get(id) ?? id, list.map((f) => f.id));
  }
  return line.split ? describeSplit(line.split) : "";
}

/** Lo que se lee bajo un producto de un pedido ya guardado (historial, panel, caja): reparto, o reparto con relleno. */
export function describeStoredPieces(item: { split?: Record<string, number> | null; fillings?: Record<string, number> | null }): string {
  if (item.fillings && Object.keys(item.fillings).length > 0) {
    const text = describeStoredMix(item.fillings);
    if (isJointMix(item.fillings)) return text;
    // pedido antiguo: el reparto de tipos y, aparte, el relleno
    return [item.split ? describeSplit(item.split) : "", `Relleno: ${text}`].filter(Boolean).join(" · ");
  }
  return item.split ? describeSplit(item.split) : "";
}
