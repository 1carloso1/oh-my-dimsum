import { menuStatuses, menuTones, type CategoryRow, type FillingRow, type ItemRow, type MenuRows, type MenuStatus, type SheetRow } from "./types";

interface QueryError {
  code?: string;
  message: string;
}
interface Query extends PromiseLike<{ data: unknown; error: QueryError | null }> {
  order(column: string, options?: { ascending: boolean }): Query;
}
/** Lo mínimo del cliente de Supabase que se usa aquí (para poder probarlo sin base de datos). */
export interface MenuReader {
  from(table: string): { select(columns: string): Query };
}

export type MenuReadResult =
  | { ok: true; rows: MenuRows }
  /** `missing`: las tablas todavía no existen (falta correr el SQL del menú); se usa el menú del código. */
  | { ok: false; missing: boolean; message: string };

/** Postgres 42P01 / PostgREST PGRST205: la tabla no existe (o no está en el caché de esquema). */
export function isMissingTable(error: QueryError): boolean {
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    /does not exist|could not find the table|schema cache/i.test(error.message)
  );
}

const isStr = (v: unknown, max: number): v is string => typeof v === "string" && v.length >= 1 && v.length <= max;
const isDay = (v: unknown): v is string | null => v === null || (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v));
const isStatus = (v: unknown): v is MenuStatus => menuStatuses.includes(v as MenuStatus);
const isInt = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v);

function rowsOf(data: unknown): Record<string, unknown>[] {
  return Array.isArray(data) ? data.filter((r): r is Record<string, unknown> => typeof r === "object" && r !== null) : [];
}

// Cada fila se revisa; las que no tienen la forma esperada se descartan (nunca se publica un precio dudoso).
function parseSheet(r: Record<string, unknown>): SheetRow | null {
  if (!isStr(r.id, 40) || !isStr(r.label, 40) || !isInt(r.position) || !isStatus(r.status) || !isDay(r.sold_out_until)) return null;
  return { id: r.id, label: r.label, position: r.position, status: r.status, sold_out_until: r.sold_out_until };
}
function parseCategory(r: Record<string, unknown>): CategoryRow | null {
  if (!isStr(r.id, 40) || !isStr(r.sheet_id, 40) || !isStr(r.title, 80) || !isInt(r.position)) return null;
  if (!menuTones.includes(r.tone as never) || !isStatus(r.status) || !isDay(r.sold_out_until)) return null;
  return {
    id: r.id,
    sheet_id: r.sheet_id,
    title: r.title,
    tone: r.tone as CategoryRow["tone"],
    description: typeof r.description === "string" ? r.description : "",
    position: r.position,
    status: r.status,
    sold_out_until: r.sold_out_until,
  };
}
function parseItem(r: Record<string, unknown>): ItemRow | null {
  if (!isStr(r.id, 40) || !isStr(r.category_id, 40) || !isStr(r.name, 100) || !isInt(r.position)) return null;
  if (!isInt(r.price) || r.price <= 0 || r.price > 100000) return null;
  if (r.pieces !== null && !(isInt(r.pieces) && r.pieces >= 1 && r.pieces <= 100)) return null;
  if (!isStatus(r.status) || !isDay(r.sold_out_until)) return null;
  return {
    id: r.id,
    category_id: r.category_id,
    name: r.name,
    description: typeof r.description === "string" ? r.description : "",
    price: r.price,
    pieces: r.pieces as number | null,
    position: r.position,
    status: r.status,
    sold_out_until: r.sold_out_until,
  };
}

function parseFilling(r: Record<string, unknown>): FillingRow | null {
  if (!isStr(r.id, 40) || !isStr(r.name, 40) || !isInt(r.position) || !isStatus(r.status) || !isDay(r.sold_out_until)) return null;
  return {
    id: r.id,
    name: r.name,
    description: typeof r.description === "string" ? r.description : "",
    position: r.position,
    status: r.status,
    sold_out_until: r.sold_out_until,
  };
}

const parseAll = <T,>(data: unknown, parse: (r: Record<string, unknown>) => T | null): T[] =>
  rowsOf(data).flatMap((r) => {
    const parsed = parse(r);
    return parsed ? [parsed] : [];
  });

/** Lee las tablas del menú y la de rellenos (si esta última todavía no existe, se usan los rellenos de respaldo). */
export async function readMenuRows(db: MenuReader): Promise<MenuReadResult> {
  const [sheets, categories, items, fillings] = await Promise.all([
    db.from("menu_sheets").select("id, label, position, status, sold_out_until").order("position"),
    db.from("menu_categories").select("id, sheet_id, title, tone, description, position, status, sold_out_until").order("position"),
    db.from("menu_items").select("id, category_id, name, description, price, pieces, position, status, sold_out_until").order("position"),
    db.from("menu_fillings").select("id, name, description, position, status, sold_out_until").order("position"),
  ]);
  const error = sheets.error ?? categories.error ?? items.error;
  if (error) return { ok: false, missing: isMissingTable(error), message: error.message };
  // Sin la tabla de rellenos todo sigue funcionando (con el relleno de respaldo); cualquier otro fallo sí se avisa.
  if (fillings.error && !isMissingTable(fillings.error)) return { ok: false, missing: false, message: fillings.error.message };

  return {
    ok: true,
    rows: {
      sheets: parseAll(sheets.data, parseSheet),
      categories: parseAll(categories.data, parseCategory),
      items: parseAll(items.data, parseItem),
      ...(fillings.error ? {} : { fillings: parseAll(fillings.data, parseFilling) }),
    },
  };
}
