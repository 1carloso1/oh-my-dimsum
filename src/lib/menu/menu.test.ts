import { describe, expect, it, vi } from "vitest";
import { menu } from "@/lib/data/menu";
import { menuSheets } from "@/lib/data/menuSheets";
import { stateOn, worstOf } from "./availability";
import { buildLiveMenu, liveItems } from "./build";
import { codeMenu, codeMenuRows } from "./fallback";
import { loadLiveMenu, MenuUnavailableError } from "./load";
import { isMissingTable, readMenuRows, type MenuReader } from "./read";
import type { MenuRows } from "./types";

const TODAY = "2026-12-13";
const rows = (): MenuRows => structuredClone(codeMenuRows());

describe("stateOn / worstOf", () => {
  it("disponible, agotado y oculto", () => {
    expect(stateOn("disponible", null, TODAY)).toBe("disponible");
    expect(stateOn("agotado", null, TODAY)).toBe("agotado");
    expect(stateOn("oculto", null, TODAY)).toBe("oculto");
  });
  it("'agotado hoy' se reactiva al día siguiente (hora de Zacatecas, comparando fechas)", () => {
    expect(stateOn("agotado", "2026-12-13", "2026-12-13")).toBe("agotado");
    expect(stateOn("agotado", "2026-12-13", "2026-12-14")).toBe("disponible");
    expect(stateOn("agotado", "2026-12-31", "2027-01-01")).toBe("disponible");
  });
  it("lo oculto gana a lo agotado", () => {
    expect(worstOf("disponible", "agotado")).toBe("agotado");
    expect(worstOf("agotado", "oculto", "disponible")).toBe("oculto");
    expect(worstOf()).toBe("disponible");
  });
});

describe("respaldo del código", () => {
  it("el menú armado desde las filas es idéntico a menu.ts y menuSheets.ts", () => {
    const live = codeMenu();
    expect(live.categories).toEqual(menu);
    expect(live.sheets).toEqual(menuSheets.map((s) => ({ id: s.id, label: s.label, categoryIds: s.categoryIds })));
    expect(live.soldOutIds).toEqual([]);
    expect(live.source).toBe("code");
  });
  it("las filas cumplen las reglas de la base (ids, precios, textos)", () => {
    const r = codeMenuRows();
    for (const row of [...r.sheets, ...r.categories, ...r.items]) expect(row.id).toMatch(/^[a-z0-9][a-z0-9-]{0,39}$/);
    for (const i of r.items) {
      expect(i.price).toBeGreaterThan(0);
      expect(i.description.length).toBeLessThanOrEqual(300);
    }
    for (const c of r.categories) expect(c.description.length).toBeLessThanOrEqual(400);
  });
});

describe("buildLiveMenu", () => {
  it("todo disponible: igual que el menú del código", () => {
    expect(buildLiveMenu(rows(), TODAY).categories).toEqual(menu);
  });

  it("un producto oculto desaparece (y de la lista para pedir)", () => {
    const r = rows();
    r.items.find((i) => i.id === "gd-12")!.status = "oculto";
    const live = buildLiveMenu(r, TODAY);
    expect(liveItems(live).some((i) => i.id === "gd-12")).toBe(false);
    expect(live.soldOutIds).toEqual([]);
  });

  it("un producto agotado se ve pero queda en soldOutIds", () => {
    const r = rows();
    r.items.find((i) => i.id === "rp-3")!.status = "agotado";
    const live = buildLiveMenu(r, TODAY);
    expect(liveItems(live).some((i) => i.id === "rp-3")).toBe(true);
    expect(live.soldOutIds).toEqual(["rp-3"]);
  });

  it("agotado solo por hoy: hoy sí, mañana no", () => {
    const r = rows();
    Object.assign(r.items.find((i) => i.id === "rp-3")!, { status: "agotado", sold_out_until: TODAY });
    expect(buildLiveMenu(r, TODAY).soldOutIds).toEqual(["rp-3"]);
    expect(buildLiveMenu(r, "2026-12-14").soldOutIds).toEqual([]);
  });

  it("una categoría agotada agota todos sus productos; oculta, los oculta", () => {
    const r = rows();
    r.categories.find((c) => c.id === "rollos")!.status = "agotado";
    expect(buildLiveMenu(r, TODAY).soldOutIds.sort()).toEqual(["rp-1", "rp-3", "rp-5"]);
    r.categories.find((c) => c.id === "rollos")!.status = "oculto";
    const live = buildLiveMenu(r, TODAY);
    expect(live.categories.some((c) => c.id === "rollos")).toBe(false);
    expect(live.sheets.find((s) => s.id === "platos")!.categoryIds).toEqual(["gyozas-dumplings"]);
  });

  it("una hoja oculta quita sus categorías; agotada, agota todo lo suyo", () => {
    const r = rows();
    r.sheets.find((s) => s.id === "congelados")!.status = "oculto";
    const hidden = buildLiveMenu(r, TODAY);
    expect(hidden.sheets.map((s) => s.id)).toEqual(["platos", "paquetes", "extras"]);
    expect(liveItems(hidden).some((i) => i.id.startsWith("co-"))).toBe(false);

    r.sheets.find((s) => s.id === "congelados")!.status = "agotado";
    expect(buildLiveMenu(r, TODAY).soldOutIds.sort()).toEqual(["co-10", "co-20", "co-30"]);
  });

  it("una hoja sin nada visible no se muestra", () => {
    const r = rows();
    for (const i of r.items.filter((x) => x.category_id === "extras")) i.status = "oculto";
    expect(buildLiveMenu(r, TODAY).sheets.map((s) => s.id)).not.toContain("extras");
  });

  it("respeta el orden (position) y usa los precios, nombres y textos de la base", () => {
    const r = rows();
    r.sheets.find((s) => s.id === "extras")!.position = 5;
    const item = r.items.find((i) => i.id === "gd-6")!;
    Object.assign(item, { price: 130, name: "Plato chico", description: "Nuevo texto", position: 999 });
    const live = buildLiveMenu(r, TODAY);
    expect(live.sheets[0].id).toBe("extras");
    const gd = live.categories.find((c) => c.id === "gyozas-dumplings")!;
    expect(gd.items.at(-1)).toEqual({ id: "gd-6", name: "Plato chico", price: 130, pieces: 6, description: "Nuevo texto" });
  });

  it("un producto nuevo aparece sin tocar el código", () => {
    const r = rows();
    r.items.push({ id: "ex-nuevo", category_id: "extras", name: "Extra nuevo", description: "", price: 15, pieces: null, position: 50, status: "disponible", sold_out_until: null });
    const extras = buildLiveMenu(r, TODAY).categories.find((c) => c.id === "extras")!;
    expect(extras.items.at(-1)).toEqual({ id: "ex-nuevo", name: "Extra nuevo", price: 15 });
  });

  it("una categoría que apunta a una hoja que no existe no se muestra", () => {
    const r = rows();
    r.categories.find((c) => c.id === "extras")!.sheet_id = "fantasma";
    expect(buildLiveMenu(r, TODAY).categories.some((c) => c.id === "extras")).toBe(false);
  });
});

// ───────── Lectura ─────────
type Reply = { data: unknown; error: { code?: string; message: string } | null };
function fakeDb(replies: Record<string, Reply>): MenuReader {
  return {
    from: (table) => ({
      select: () => {
        const q = { order: () => q, then: (ok: (r: Reply) => unknown) => Promise.resolve(replies[table]).then(ok) };
        return q as never;
      },
    }),
  };
}
const dbRows = (r: MenuRows): Record<string, Reply> => ({
  menu_sheets: { data: r.sheets, error: null },
  menu_categories: { data: r.categories, error: null },
  menu_items: { data: r.items, error: null },
  menu_fillings: { data: r.fillings ?? [], error: null },
});

describe("readMenuRows", () => {
  it("lee las tres tablas", async () => {
    const result = await readMenuRows(fakeDb(dbRows(codeMenuRows())));
    expect(result).toEqual({ ok: true, rows: codeMenuRows() });
  });

  it("descarta filas con forma dudosa (precio no entero, estado raro, tono inválido)", async () => {
    const r = rows();
    const replies = dbRows(r);
    replies.menu_items.data = [
      ...r.items,
      { ...r.items[0], id: "malo-1", price: "125" },
      { ...r.items[0], id: "malo-2", price: 12.5 },
      { ...r.items[0], id: "malo-3", price: 0 },
      { ...r.items[0], id: "malo-4", status: "otro" },
      { ...r.items[0], id: "malo-5", pieces: 0 },
    ];
    replies.menu_categories.data = [...r.categories, { ...r.categories[0], id: "malo-6", tone: "verde" }];
    const result = await readMenuRows(fakeDb(replies));
    expect(result.ok && result.rows.items.map((i) => i.id)).toEqual(r.items.map((i) => i.id));
    expect(result.ok && result.rows.categories).toHaveLength(r.categories.length);
  });

  it("distingue 'las tablas no existen' de otros errores", async () => {
    const missing = await readMenuRows(fakeDb({ ...dbRows(rows()), menu_items: { data: null, error: { code: "42P01", message: 'relation "menu_items" does not exist' } } }));
    expect(missing).toMatchObject({ ok: false, missing: true });
    const cache = await readMenuRows(fakeDb({ ...dbRows(rows()), menu_sheets: { data: null, error: { code: "PGRST205", message: "Could not find the table 'public.menu_sheets' in the schema cache" } } }));
    expect(cache).toMatchObject({ ok: false, missing: true });
    const other = await readMenuRows(fakeDb({ ...dbRows(rows()), menu_items: { data: null, error: { message: "connection timeout" } } }));
    expect(other).toMatchObject({ ok: false, missing: false });
    expect(isMissingTable({ message: "otra cosa" })).toBe(false);
  });
});

describe("loadLiveMenu", () => {
  it("sin base configurada usa el menú del código", async () => {
    expect((await loadLiveMenu(null, TODAY)).source).toBe("code");
  });

  it("lee de la base y aplica el estado de hoy", async () => {
    const r = rows();
    r.items.find((i) => i.id === "rp-3")!.status = "agotado";
    const live = await loadLiveMenu(fakeDb(dbRows(r)), TODAY);
    expect(live.source).toBe("db");
    expect(live.soldOutIds).toEqual(["rp-3"]);
  });

  it("sin las tablas (falta correr el SQL) usa el menú del código, también en modo estricto", async () => {
    const db = fakeDb({ ...dbRows(rows()), menu_items: { data: null, error: { code: "42P01", message: "does not exist" } } });
    expect((await loadLiveMenu(db, TODAY, { strict: true })).source).toBe("code");
  });

  it("tablas vacías: menú del código", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const db = fakeDb({ menu_sheets: { data: [], error: null }, menu_categories: { data: [], error: null }, menu_items: { data: [], error: null } });
    expect((await loadLiveMenu(db, TODAY)).source).toBe("code");
  });

  it("un fallo de la base: la página usa el código; pedidos y caja (estricto) lanzan", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const db = fakeDb({ ...dbRows(rows()), menu_items: { data: null, error: { message: "timeout" } } });
    expect((await loadLiveMenu(db, TODAY)).source).toBe("code");
    await expect(loadLiveMenu(db, TODAY, { strict: true })).rejects.toBeInstanceOf(MenuUnavailableError);
  });

  it("si la consulta misma truena, igual", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const db: MenuReader = { from: () => { throw new Error("red caída"); } };
    expect((await loadLiveMenu(db, TODAY)).source).toBe("code");
    await expect(loadLiveMenu(db, TODAY, { strict: true })).rejects.toBeInstanceOf(MenuUnavailableError);
  });
});

describe("rellenos", () => {
  const withRes = (patch: Partial<MenuRows["fillings"] extends (infer F)[] | undefined ? F : never> = {}): MenuRows => {
    const r = rows();
    r.fillings = r.fillings!.map((f) => (f.id === "res" ? { ...f, ...patch } : f));
    return r;
  };

  it("el respaldo trae puerco visible y res oculta: con un solo relleno no se pregunta nada", () => {
    expect(codeMenu().fillings.map((f) => f.id)).toEqual(["puerco"]);
  });

  it("al activar la res aparecen los dos, en orden", () => {
    const menu = buildLiveMenu(withRes({ status: "disponible" }), TODAY);
    expect(menu.fillings).toEqual([
      expect.objectContaining({ id: "puerco", name: "Puerco", soldOut: false }),
      expect.objectContaining({ id: "res", name: "Res", soldOut: false }),
    ]);
  });

  it("agotado se ve pero marcado; 'agotado hoy' se reactiva al día siguiente; oculto no aparece", () => {
    const hoy = withRes({ status: "agotado", sold_out_until: TODAY });
    expect(buildLiveMenu(hoy, TODAY).fillings.find((f) => f.id === "res")?.soldOut).toBe(true);
    expect(buildLiveMenu(hoy, "2026-12-14").fillings.find((f) => f.id === "res")?.soldOut).toBe(false);
    expect(buildLiveMenu(withRes({ status: "oculto" }), TODAY).fillings.map((f) => f.id)).toEqual(["puerco"]);
  });

  it("sin la tabla de rellenos (falta correr el SQL) el menú sigue funcionando con el respaldo", async () => {
    const db = fakeDb({
      ...dbRows(codeMenuRows()),
      menu_fillings: { data: null, error: { code: "PGRST205", message: "Could not find the table 'public.menu_fillings' in the schema cache" } },
    });
    const result = await readMenuRows(db);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.rows.fillings).toBeUndefined();
    expect((await loadLiveMenu(db, TODAY, { strict: true })).fillings.map((f) => f.id)).toEqual(["puerco"]);
  });

  it("cualquier otro fallo al leer los rellenos se avisa (no se adivina)", async () => {
    const db = fakeDb({ ...dbRows(codeMenuRows()), menu_fillings: { data: null, error: { code: "XX000", message: "boom" } } });
    await expect(loadLiveMenu(db, TODAY, { strict: true })).rejects.toBeInstanceOf(MenuUnavailableError);
  });

  it("descarta filas de relleno con forma dudosa", async () => {
    const r = rows();
    const db = fakeDb({
      ...dbRows(r),
      menu_fillings: {
        data: [
          { id: "puerco", name: "Puerco", description: "", position: 10, status: "disponible", sold_out_until: null },
          { id: "malo", name: "", description: "", position: 20, status: "disponible", sold_out_until: null },
          { id: "raro", name: "Raro", description: "", position: 30, status: "roto", sold_out_until: null },
        ],
        error: null,
      },
    });
    const result = await readMenuRows(db);
    if (!result.ok) throw new Error(result.message);
    expect(result.rows.fillings?.map((f) => f.id)).toEqual(["puerco"]);
  });
});
