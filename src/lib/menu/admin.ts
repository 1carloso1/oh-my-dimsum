import type { MenuTone } from "@/types";
import { menuTones, type MenuStatus } from "./types";

// ───────── Qué se puede hacer desde el panel ─────────

export type MenuKind = "sheet" | "category" | "item";
export type StatusMode = "disponible" | "hoy" | "agotado" | "oculto";
export type AdminResult = { ok: true; id?: string } | { ok: false; error: string };

const tableOf: Record<MenuKind, string> = { sheet: "menu_sheets", category: "menu_categories", item: "menu_items" };
/** Columna que dice a qué pertenece cada cosa (las hojas no pertenecen a nada). */
const parentOf: Record<MenuKind, string | null> = { sheet: null, category: "sheet_id", item: "category_id" };
const idRe = /^[a-z0-9][a-z0-9-]{0,39}$/;

export const toneLabels: Record<MenuTone, string> = {
  blush: "Rosa",
  coral: "Coral",
  cream: "Crema",
  outline: "Blanco con borde",
  ice: "Azul cielo",
};

const clean = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "");
/** Las descripciones pueden tener varias líneas: se limpian los espacios sin juntar los renglones. */
const cleanText = (v: unknown) =>
  typeof v === "string"
    ? v
        .split(/\r?\n/)
        .map((l) => l.replace(/[ \t]+/g, " ").trim())
        .filter(Boolean)
        .join("\n")
    : "";

type Parsed<T> = ({ ok: true } & T) | { ok: false; error: string };

export interface ItemInput {
  name: string;
  description: string;
  price: number;
  pieces: number | null;
}
export interface CategoryInput {
  title: string;
  description: string;
  tone: MenuTone;
}
export interface SheetInput {
  label: string;
}

/** Lo que llega del navegador nunca se acepta tal cual: se revisa y se limpia aquí (y la base vuelve a revisarlo). */
export function parseItemInput(raw: unknown): Parsed<{ value: ItemInput }> {
  const r = (raw ?? {}) as Record<string, unknown>;
  const name = clean(r.name);
  if (!name) return { ok: false, error: "Escribe el nombre del producto." };
  if (name.length > 100) return { ok: false, error: "El nombre es muy largo (máximo 100 letras)." };

  const priceText = typeof r.price === "number" ? String(r.price) : clean(r.price).replace(/^\$/, "");
  if (!/^\d+$/.test(priceText)) return { ok: false, error: "El precio va en pesos enteros, por ejemplo 125." };
  const price = Number(priceText);
  if (price < 1 || price > 100000) return { ok: false, error: "El precio debe estar entre $1 y $100,000." };

  const description = cleanText(r.description);
  if (description.length > 300) return { ok: false, error: "La descripción es muy larga (máximo 300 letras)." };

  let pieces: number | null = null;
  const piecesText = typeof r.pieces === "number" ? String(r.pieces) : clean(r.pieces);
  if (piecesText) {
    if (!/^\d+$/.test(piecesText) || Number(piecesText) < 1 || Number(piecesText) > 100) {
      return { ok: false, error: "Las piezas deben ser un número entre 1 y 100 (o déjalo vacío)." };
    }
    pieces = Number(piecesText);
  }
  return { ok: true, value: { name, description, price, pieces } };
}

export function parseCategoryInput(raw: unknown): Parsed<{ value: CategoryInput }> {
  const r = (raw ?? {}) as Record<string, unknown>;
  const title = clean(r.title);
  if (!title) return { ok: false, error: "Escribe el título de la categoría." };
  if (title.length > 80) return { ok: false, error: "El título es muy largo (máximo 80 letras)." };
  const description = cleanText(r.description);
  if (description.length > 400) return { ok: false, error: "La descripción es muy larga (máximo 400 letras)." };
  const tone = r.tone;
  if (!menuTones.includes(tone as MenuTone)) return { ok: false, error: "Elige un color de la lista." };
  return { ok: true, value: { title, description, tone: tone as MenuTone } };
}

export function parseSheetInput(raw: unknown): Parsed<{ value: SheetInput }> {
  const label = clean((raw as Record<string, unknown> | null)?.label);
  if (!label) return { ok: false, error: "Escribe el nombre de la pestaña." };
  if (label.length > 40) return { ok: false, error: "El nombre es muy largo (máximo 40 letras)." };
  return { ok: true, value: { label } };
}

export function isKind(v: unknown): v is MenuKind {
  return v === "sheet" || v === "category" || v === "item";
}
export const isId = (v: unknown): v is string => typeof v === "string" && idRe.test(v);

// ───────── Estado ─────────

/** Cambios en la fila para pasar a un estado. "hoy" = agotado solo por hoy (se reactiva al pasar el día). */
export function statusPatch(mode: unknown, today: string): { status: MenuStatus; sold_out_until: string | null } | null {
  switch (mode) {
    case "disponible":
      return { status: "disponible", sold_out_until: null };
    case "hoy":
      return { status: "agotado", sold_out_until: today };
    case "agotado":
      return { status: "agotado", sold_out_until: null };
    case "oculto":
      return { status: "oculto", sold_out_until: null };
    default:
      return null;
  }
}

/** El modo que se muestra en el selector para una fila (un "agotado hoy" de un día que ya pasó cuenta como disponible). */
export function modeOf(status: MenuStatus, soldOutUntil: string | null, today: string): StatusMode {
  if (status === "oculto") return "oculto";
  if (status === "agotado") {
    if (!soldOutUntil) return "agotado";
    return soldOutUntil >= today ? "hoy" : "disponible";
  }
  return "disponible";
}

export const modeLabels: Record<StatusMode, string> = {
  disponible: "Disponible",
  hoy: "Agotado hoy",
  agotado: "Agotado (hasta avisar)",
  oculto: "Oculto",
};

// ───────── Ids y orden ─────────

/** "Gyoza de queso" → "gyoza-de-queso" (sin acentos, minúsculas, máx. 30). */
export function slugify(text: string): string {
  const slug = text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30)
    .replace(/-+$/g, "");
  return slug || "nuevo";
}

/** Un id que no esté en uso: "base", "base-2", "base-3"… */
export function uniqueId(base: string, taken: ReadonlySet<string>): string {
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) {
    const candidate = `${base}-${n}`;
    if (!taken.has(candidate)) return candidate;
  }
}

export interface Sibling {
  id: string;
  position: number;
}

/**
 * Orden nuevo al subir o bajar una fila entre sus hermanas. Devuelve solo las posiciones que cambian
 * (se renumeran 10, 20, 30… para que siempre haya hueco), o [] si ya está en la orilla.
 */
export function planMove(siblings: Sibling[], id: string, direction: "up" | "down"): Sibling[] {
  const ordered = [...siblings].sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
  const from = ordered.findIndex((s) => s.id === id);
  const to = direction === "up" ? from - 1 : from + 1;
  if (from < 0 || to < 0 || to >= ordered.length) return [];
  [ordered[from], ordered[to]] = [ordered[to], ordered[from]];
  const before = new Map(siblings.map((s) => [s.id, s.position]));
  return ordered.map((s, i) => ({ id: s.id, position: (i + 1) * 10 })).filter((s) => s.position !== before.get(s.id));
}

// ───────── Operaciones sobre la base ─────────
// `MenuDb` es lo mínimo del cliente de Supabase que se usa; así se prueba contra un Postgres real sin red.

interface DbError {
  code?: string;
  message: string;
}
type Reply<T = unknown> = PromiseLike<{ data: T | null; error: DbError | null }>;
interface Filter<T> extends Reply<T> {
  eq(column: string, value: unknown): Filter<T>;
  order(column: string, options?: { ascending: boolean }): Filter<T>;
  select(columns: string): Filter<T>;
}
export interface MenuDb {
  from(table: string): {
    select(columns: string): Filter<Record<string, unknown>[]>;
    update(values: Record<string, unknown>): Filter<{ id: string }[]>;
    insert(values: Record<string, unknown>): Reply;
    delete(): Filter<{ id: string }[]>;
  };
}

/** Traduce un error de la base a algo que se entienda en el panel. */
export function friendlyError(error: DbError): string {
  if (error.code === "42P01" || error.code === "PGRST205" || /does not exist|schema cache/i.test(error.message)) {
    return "Faltan las tablas del menú: corre en Supabase el archivo supabase/migrations/20261213120000_menu.sql.";
  }
  if (error.code === "23505") return "Ya existe algo con ese nombre interno. Cámbiale un poco el nombre.";
  if (error.code === "23514") return "La base rechazó un dato (revisa precio, textos y largos).";
  if (error.code === "42501" || /row-level security|permission denied/i.test(error.message)) {
    return "Tu sesión no tiene permiso para cambiar el menú. Vuelve a iniciar sesión.";
  }
  return "No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.";
}

const fail = (error: DbError): AdminResult => ({ ok: false, error: friendlyError(error) });
const missing: AdminResult = { ok: false, error: "Eso ya no existe en el menú. Recarga la página." };

/** Cambia el estado de una hoja, categoría o producto. */
export async function setStatus(db: MenuDb, kind: MenuKind, id: string, mode: unknown, today: string): Promise<AdminResult> {
  const patch = statusPatch(mode, today);
  if (!patch) return { ok: false, error: "Ese estado no existe." };
  if (!isId(id)) return missing;
  const { data, error } = await db.from(tableOf[kind]).update(patch).eq("id", id).select("id");
  if (error) return fail(error);
  return data && data.length > 0 ? { ok: true } : missing;
}

async function patchRow(db: MenuDb, kind: MenuKind, id: string, patch: Record<string, unknown>): Promise<AdminResult> {
  if (!isId(id)) return missing;
  const { data, error } = await db.from(tableOf[kind]).update(patch).eq("id", id).select("id");
  if (error) return fail(error);
  return data && data.length > 0 ? { ok: true } : missing;
}

export async function saveItem(db: MenuDb, id: string, raw: unknown): Promise<AdminResult> {
  const input = parseItemInput(raw);
  if (!input.ok) return input;
  const { name, description, price, pieces } = input.value;
  return patchRow(db, "item", id, { name, description, price, pieces });
}

export async function saveCategory(db: MenuDb, id: string, raw: unknown): Promise<AdminResult> {
  const input = parseCategoryInput(raw);
  if (!input.ok) return input;
  return patchRow(db, "category", id, { ...input.value });
}

export async function saveSheet(db: MenuDb, id: string, raw: unknown): Promise<AdminResult> {
  const input = parseSheetInput(raw);
  if (!input.ok) return input;
  return patchRow(db, "sheet", id, { ...input.value });
}

/** Ids en uso y la siguiente posición libre (al final) entre las hermanas de un padre. */
async function slotFor(db: MenuDb, kind: MenuKind, parentId: string | null): Promise<{ taken: Set<string>; position: number } | AdminResult> {
  const parentCol = parentOf[kind];
  const { data, error } = await db.from(tableOf[kind]).select(["id", "position", parentCol].filter(Boolean).join(", "));
  if (error) return fail(error);
  const rows = (data ?? []) as unknown as ({ id: string; position: number } & Record<string, unknown>)[];
  const siblings = parentCol ? rows.filter((r) => r[parentCol] === parentId) : rows;
  return { taken: new Set(rows.map((r) => r.id)), position: Math.max(0, ...siblings.map((s) => s.position)) + 10 };
}

async function insertRow(db: MenuDb, kind: MenuKind, base: string, parentId: string | null, values: Record<string, unknown>): Promise<AdminResult> {
  const slot = await slotFor(db, kind, parentId);
  if ("ok" in slot) return slot;
  const id = uniqueId(base, slot.taken);
  const { error } = await db.from(tableOf[kind]).insert({ id, position: slot.position, ...values });
  return error ? fail(error) : { ok: true, id };
}

export async function addItem(db: MenuDb, categoryId: string, raw: unknown): Promise<AdminResult> {
  const input = parseItemInput(raw);
  if (!input.ok) return input;
  if (!isId(categoryId)) return missing;
  const { name, description, price, pieces } = input.value;
  return insertRow(db, "item", slugify(name), categoryId, { category_id: categoryId, name, description, price, pieces });
}

export async function addCategory(db: MenuDb, sheetId: string, raw: unknown): Promise<AdminResult> {
  const input = parseCategoryInput(raw);
  if (!input.ok) return input;
  if (!isId(sheetId)) return missing;
  return insertRow(db, "category", slugify(input.value.title), sheetId, { sheet_id: sheetId, ...input.value });
}

export async function addSheet(db: MenuDb, raw: unknown): Promise<AdminResult> {
  const input = parseSheetInput(raw);
  if (!input.ok) return input;
  return insertRow(db, "sheet", slugify(input.value.label), null, { ...input.value });
}

/** Sube o baja una hoja, categoría o producto dentro de su grupo. */
export async function moveRow(db: MenuDb, kind: MenuKind, id: string, direction: unknown): Promise<AdminResult> {
  if (direction !== "up" && direction !== "down") return { ok: false, error: "Dirección no válida." };
  if (!isId(id)) return missing;
  const parentCol = parentOf[kind];
  const { data, error } = await db.from(tableOf[kind]).select(["id", "position", parentCol].filter(Boolean).join(", "));
  if (error) return fail(error);
  const rows = (data ?? []) as unknown as ({ id: string; position: number } & Record<string, unknown>)[];
  const row = rows.find((r) => r.id === id);
  if (!row) return missing;
  const siblings = parentCol ? rows.filter((r) => r[parentCol] === row[parentCol]) : rows;
  for (const change of planMove(siblings, id, direction)) {
    const result = await patchRow(db, kind, change.id, { position: change.position });
    if (!result.ok) return result;
  }
  return { ok: true };
}

/** Borra un producto. Los pedidos ya hechos no se alteran (guardan su propio nombre y precio). */
export async function removeItem(db: MenuDb, id: string): Promise<AdminResult> {
  if (!isId(id)) return missing;
  const { data, error } = await db.from("menu_items").delete().eq("id", id).select("id");
  if (error) return fail(error);
  return data && data.length > 0 ? { ok: true } : missing;
}
