import type { MenuCategory, MenuItem } from "@/types";
import { stateOn, worstOf } from "./availability";
import { codeFillingRows } from "./fillingRows";
import type { LiveFilling, LiveMenu, MenuRows } from "./types";

const byPosition = <T extends { position: number; id: string }>(a: T, b: T) => a.position - b.position || a.id.localeCompare(b.id);

/**
 * Arma el menú de un día a partir de las filas de la base de datos.
 * - Lo oculto (el producto, su categoría o su hoja) no aparece.
 * - Lo agotado aparece pero se anota en `soldOutIds`; un producto hereda el "agotado" de su categoría y su hoja.
 * - Las categorías sin productos visibles y las hojas sin categorías visibles se omiten.
 */
export function buildLiveMenu(rows: MenuRows, today: string, source: LiveMenu["source"] = "db"): LiveMenu {
  const sheetState = new Map(rows.sheets.map((s) => [s.id, stateOn(s.status, s.sold_out_until, today)]));
  const categoryState = new Map(
    rows.categories.map((c) => [c.id, worstOf(stateOn(c.status, c.sold_out_until, today), sheetState.get(c.sheet_id) ?? "oculto")]),
  );

  const soldOutIds: string[] = [];
  const categories: MenuCategory[] = [];
  const categoriesBySheet = new Map<string, string[]>();

  // Primero por el orden de su hoja y luego por el suyo, para que la lista plana siga el orden en que se ven.
  const sheetPosition = new Map(rows.sheets.map((s) => [s.id, s.position]));
  const categoryOrder = (a: (typeof rows.categories)[number], b: (typeof rows.categories)[number]) =>
    (sheetPosition.get(a.sheet_id) ?? 0) - (sheetPosition.get(b.sheet_id) ?? 0) || byPosition(a, b);

  for (const category of [...rows.categories].sort(categoryOrder)) {
    const catState = categoryState.get(category.id);
    if (!catState || catState === "oculto") continue;

    const items: MenuItem[] = [];
    for (const row of rows.items.filter((i) => i.category_id === category.id).sort(byPosition)) {
      const state = worstOf(stateOn(row.status, row.sold_out_until, today), catState);
      if (state === "oculto") continue;
      items.push({
        id: row.id,
        name: row.name,
        price: row.price,
        ...(row.pieces !== null ? { pieces: row.pieces } : {}),
        ...(row.description ? { description: row.description } : {}),
      });
      if (state === "agotado") soldOutIds.push(row.id);
    }
    if (items.length === 0) continue;

    categories.push({
      id: category.id,
      title: category.title,
      tone: category.tone,
      ...(category.description ? { description: category.description } : {}),
      items,
    });
    categoriesBySheet.set(category.sheet_id, [...(categoriesBySheet.get(category.sheet_id) ?? []), category.id]);
  }

  const sheets = [...rows.sheets]
    .sort(byPosition)
    .filter((s) => sheetState.get(s.id) !== "oculto" && (categoriesBySheet.get(s.id)?.length ?? 0) > 0)
    .map((s) => ({ id: s.id, label: s.label, categoryIds: categoriesBySheet.get(s.id)! }));

  const fillings: LiveFilling[] = [...(rows.fillings ?? codeFillingRows())].sort(byPosition).flatMap((f) => {
    const state = stateOn(f.status, f.sold_out_until, today);
    return state === "oculto" ? [] : [{ id: f.id, name: f.name, description: f.description, soldOut: state === "agotado" }];
  });

  return { source, sheets, categories, soldOutIds, fillings };
}

/** Todos los productos visibles del menú (para validar pedidos). */
export function liveItems(menu: LiveMenu): MenuItem[] {
  return menu.categories.flatMap((c) => c.items);
}
