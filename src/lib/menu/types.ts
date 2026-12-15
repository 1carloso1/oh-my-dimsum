import type { MenuCategory, MenuTone } from "@/types";

/** Estado de una hoja, categoría o producto del menú. */
export type MenuStatus = "disponible" | "agotado" | "oculto";

export const menuStatuses: readonly MenuStatus[] = ["disponible", "agotado", "oculto"];
export const menuTones: readonly MenuTone[] = ["blush", "coral", "cream", "outline", "ice"];

/** Filas tal como están en la base de datos (tablas menu_sheets, menu_categories y menu_items). */
export interface SheetRow {
  id: string;
  label: string;
  position: number;
  status: MenuStatus;
  /** Día (AAAA-MM-DD, hora de Zacatecas) hasta el que dura el "agotado". Vacío = hasta que se vuelva a activar. */
  sold_out_until: string | null;
}

export interface CategoryRow {
  id: string;
  sheet_id: string;
  title: string;
  tone: MenuTone;
  description: string;
  position: number;
  status: MenuStatus;
  sold_out_until: string | null;
}

export interface ItemRow {
  id: string;
  category_id: string;
  name: string;
  description: string;
  price: number;
  pieces: number | null;
  position: number;
  status: MenuStatus;
  sold_out_until: string | null;
}

/** Relleno de gyozas y dumplings (tabla menu_fillings). */
export interface FillingRow {
  id: string;
  name: string;
  description: string;
  position: number;
  status: MenuStatus;
  sold_out_until: string | null;
}

export interface MenuRows {
  sheets: SheetRow[];
  categories: CategoryRow[];
  items: ItemRow[];
  /** Sin esto (la tabla de rellenos todavía no existe) se usan los rellenos de respaldo de lib/data/fillings.ts. */
  fillings?: FillingRow[];
}

/** Un relleno que se puede ver hoy. `soldOut`: se ve pero no se puede elegir. */
export interface LiveFilling {
  id: string;
  name: string;
  description: string;
  soldOut: boolean;
}

/** Hoja ya armada para mostrar (sin fotos: esas siguen en lib/data/menuSheets.ts y se unen por id). */
export interface LiveSheet {
  id: string;
  label: string;
  categoryIds: string[];
}

/**
 * El menú tal como se muestra HOY: sin lo oculto, con los precios de la base de datos y la lista de lo agotado.
 * Es JSON simple para poder pasarlo del servidor al navegador.
 */
export interface LiveMenu {
  /** "db": viene de la base de datos. "code": se usó el menú de respaldo de lib/data/menu.ts. */
  source: "db" | "code";
  sheets: LiveSheet[];
  categories: MenuCategory[];
  /** Ids de productos que se ven pero no se pueden pedir (agotados, o en una categoría u hoja agotada). */
  soldOutIds: string[];
  /** Rellenos visibles, en orden. Con menos de dos no se pregunta el relleno en los pedidos. */
  fillings: LiveFilling[];
}
