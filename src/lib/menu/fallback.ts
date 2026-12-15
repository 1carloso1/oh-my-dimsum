import { menu } from "@/lib/data/menu";
import { menuSheets } from "@/lib/data/menuSheets";
import { buildLiveMenu } from "./build";
import { codeFillingRows } from "./fillingRows";
import type { LiveMenu, MenuRows } from "./types";

/**
 * Menú de respaldo: lo que está escrito en lib/data/menu.ts y menuSheets.ts, con la forma de las tablas.
 * Se usa cuando la base de datos no tiene las tablas del menú todavía o no se puede leer, y también para generar el
 * SQL con el que se llenan la primera vez (ver supabase/migrations/*_menu.sql, que una prueba compara con esto).
 */
export function codeMenuRows(): MenuRows {
  const sheetOf = new Map<string, string>();
  menuSheets.forEach((s) => s.categoryIds.forEach((id) => sheetOf.set(id, s.id)));

  return {
    sheets: menuSheets.map((s, i) => ({
      id: s.id,
      label: s.label,
      position: (i + 1) * 10,
      status: "disponible",
      sold_out_until: null,
    })),
    categories: menuSheets.flatMap((s) =>
      s.categoryIds.map((categoryId, i) => {
        const c = menu.find((m) => m.id === categoryId)!;
        return {
          id: c.id,
          sheet_id: s.id,
          title: c.title,
          tone: c.tone,
          description: c.description ?? "",
          position: (i + 1) * 10,
          status: "disponible" as const,
          sold_out_until: null,
        };
      }),
    ),
    items: menu.flatMap((c) =>
      c.items.map((item, i) => ({
        id: item.id,
        category_id: c.id,
        name: item.name,
        description: item.description ?? "",
        price: item.price,
        pieces: item.pieces ?? null,
        position: (i + 1) * 10,
        status: "disponible" as const,
        sold_out_until: null,
      })),
    ),
    fillings: codeFillingRows(),
  };
}

/** El menú de respaldo ya armado (todo disponible). */
export function codeMenu(): LiveMenu {
  return buildLiveMenu(codeMenuRows(), "", "code");
}
