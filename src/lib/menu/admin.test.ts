import { describe, expect, it } from "vitest";
import { addFilling, modeOf, moveRow, parseCategoryInput, parseFillingInput, parseItemInput, parseSheetInput, planMove, removeCategory, removeFilling, removeSheet, saveFilling, setStatus, slugify, statusPatch, uniqueId, type MenuDb } from "./admin";

describe("parseItemInput", () => {
  it("limpia y acepta un producto válido", () => {
    expect(parseItemInput({ name: "  Gyoza   rica ", price: "$125", description: "  a\n\n  b  ", pieces: "" })).toEqual({
      ok: true,
      value: { name: "Gyoza rica", price: 125, description: "a\nb", pieces: null },
    });
    expect(parseItemInput({ name: "X", price: 10, pieces: 6 })).toMatchObject({ ok: true, value: { pieces: 6 } });
  });
  it("rechaza lo que no es un precio de pesos enteros", () => {
    for (const price of ["", "12.5", "1e3", "-1", "0", "diez", "100001", null, undefined, {}]) {
      expect(parseItemInput({ name: "X", price }), String(price)).toMatchObject({ ok: false });
    }
  });
  it("rechaza nombre vacío, largo o que no es texto", () => {
    expect(parseItemInput({ name: "", price: "1" })).toMatchObject({ ok: false });
    expect(parseItemInput({ name: "a".repeat(101), price: "1" })).toMatchObject({ ok: false });
    expect(parseItemInput({ name: 5, price: "1" })).toMatchObject({ ok: false });
    expect(parseItemInput(null)).toMatchObject({ ok: false });
  });
  it("las piezas: vacío = ninguna; entre 1 y 100", () => {
    expect(parseItemInput({ name: "X", price: "1", pieces: "0" })).toMatchObject({ ok: false });
    expect(parseItemInput({ name: "X", price: "1", pieces: "101" })).toMatchObject({ ok: false });
    expect(parseItemInput({ name: "X", price: "1", pieces: "2.5" })).toMatchObject({ ok: false });
  });
});

describe("parseCategoryInput / parseSheetInput", () => {
  it("categoría", () => {
    expect(parseCategoryInput({ title: " Bebidas ", description: "", tone: "ice" })).toEqual({ ok: true, value: { title: "Bebidas", description: "", tone: "ice" } });
    expect(parseCategoryInput({ title: "B", tone: "morado" })).toMatchObject({ ok: false });
    expect(parseCategoryInput({ title: "", tone: "ice" })).toMatchObject({ ok: false });
    expect(parseCategoryInput({ title: "B", tone: "ice", description: "a".repeat(401) })).toMatchObject({ ok: false });
  });
  it("hoja", () => {
    expect(parseSheetInput({ label: " Postres " })).toEqual({ ok: true, value: { label: "Postres" } });
    expect(parseSheetInput({ label: "" })).toMatchObject({ ok: false });
    expect(parseSheetInput({ label: "a".repeat(41) })).toMatchObject({ ok: false });
  });
});

describe("estado", () => {
  it("statusPatch", () => {
    expect(statusPatch("hoy", "2026-12-14")).toEqual({ status: "agotado", sold_out_until: "2026-12-14" });
    expect(statusPatch("agotado", "2026-12-14")).toEqual({ status: "agotado", sold_out_until: null });
    expect(statusPatch("oculto", "2026-12-14")).toEqual({ status: "oculto", sold_out_until: null });
    expect(statusPatch("disponible", "2026-12-14")).toEqual({ status: "disponible", sold_out_until: null });
    expect(statusPatch("xx", "2026-12-14")).toBeNull();
  });
  it("modeOf: un 'agotado hoy' de un día pasado se muestra como disponible", () => {
    expect(modeOf("disponible", null, "2026-12-14")).toBe("disponible");
    expect(modeOf("agotado", null, "2026-12-14")).toBe("agotado");
    expect(modeOf("agotado", "2026-12-14", "2026-12-14")).toBe("hoy");
    expect(modeOf("agotado", "2026-12-13", "2026-12-14")).toBe("disponible");
    expect(modeOf("oculto", null, "2026-12-14")).toBe("oculto");
  });
});

describe("slugify / uniqueId", () => {
  it("ids válidos para la base", () => {
    for (const t of ["Gyoza de queso", "Ñoquis & más", "  --  ", "🥟", "a".repeat(80), "Rollo (3 pzas.)"]) {
      expect(slugify(t)).toMatch(/^[a-z0-9][a-z0-9-]{0,39}$/);
    }
    expect(slugify("Rollo (3 pzas.)")).toBe("rollo-3-pzas");
  });
  it("no repite ids", () => {
    expect(uniqueId("a", new Set())).toBe("a");
    expect(uniqueId("a", new Set(["a"]))).toBe("a-2");
    expect(uniqueId("a", new Set(["a", "a-2"]))).toBe("a-3");
  });
});

describe("planMove", () => {
  const s = [{ id: "a", position: 10 }, { id: "b", position: 20 }, { id: "c", position: 30 }];
  it("intercambia con la vecina y renumera solo lo que cambia", () => {
    expect(planMove(s, "b", "up")).toEqual([{ id: "b", position: 10 }, { id: "a", position: 20 }]);
    expect(planMove(s, "b", "down")).toEqual([{ id: "c", position: 20 }, { id: "b", position: 30 }]);
  });
  it("en la orilla o con un id desconocido no cambia nada", () => {
    expect(planMove(s, "a", "up")).toEqual([]);
    expect(planMove(s, "c", "down")).toEqual([]);
    expect(planMove(s, "z", "up")).toEqual([]);
  });
  it("con posiciones repetidas las separa", () => {
    const tie = [{ id: "a", position: 0 }, { id: "b", position: 0 }, { id: "c", position: 0 }];
    const moved = planMove(tie, "c", "up");
    expect(new Set(moved.map((m) => m.position)).size).toBe(moved.length);
  });
});

// Base en memoria con lo mínimo de supabase-js que usan las operaciones de rellenos.
function memoryDb(rows: Record<string, unknown>[], failWith?: { code?: string; message: string }): MenuDb & { rows: Record<string, unknown>[] } {
  const db = {
    rows,
    from: () => ({
      select: () => Promise.resolve(failWith ? { data: null, error: failWith } : { data: db.rows.map((r) => ({ ...r })), error: null }),
      insert: (values: Record<string, unknown>) => {
        if (!failWith) db.rows.push({ ...values });
        return Promise.resolve({ data: null, error: failWith ?? null });
      },
      update: (values: Record<string, unknown>) => filter((hit) => hit.forEach((r) => Object.assign(r, values))),
      delete: () => filter((hit) => hit.forEach((r) => db.rows.splice(db.rows.indexOf(r), 1))),
    }),
  };
  function filter(apply: (hit: Record<string, unknown>[]) => void) {
    let id: unknown;
    const q = {
      eq: (_c: string, v: unknown) => ((id = v), q),
      order: () => q,
      select: () => q,
      then: (ok: (r: unknown) => unknown) => {
        const hit = db.rows.filter((r) => r.id === id);
        if (!failWith) apply(hit);
        return Promise.resolve(failWith ? { data: null, error: failWith } : { data: hit.map((r) => ({ id: r.id })), error: null }).then(ok);
      },
    };
    return q as never;
  }
  return db as never;
}
const puerco = { id: "puerco", name: "Puerco", description: "", position: 10, status: "disponible", sold_out_until: null };
const res = { id: "res", name: "Res", description: "", position: 20, status: "oculto", sold_out_until: null };

describe("rellenos: parseFillingInput", () => {
  it("limpia y acepta", () => {
    expect(parseFillingInput({ name: "  Pollo   rostizado ", description: " con  verduras " })).toEqual({
      ok: true,
      value: { name: "Pollo rostizado", description: "con verduras" },
    });
  });
  it("rechaza nombre vacío o largo y descripción larga", () => {
    expect(parseFillingInput({ name: "" })).toMatchObject({ ok: false });
    expect(parseFillingInput({ name: "a".repeat(41) })).toMatchObject({ ok: false });
    expect(parseFillingInput({ name: "Res", description: "a".repeat(201) })).toMatchObject({ ok: false });
    expect(parseFillingInput(null)).toMatchObject({ ok: false });
  });
});

describe("rellenos: operaciones", () => {
  it("agrega uno nuevo al final, con id sin repetir", async () => {
    const db = memoryDb([{ ...puerco }, { ...res }]);
    const r = await addFilling(db, { name: "Pollo", description: "" });
    expect(r).toEqual({ ok: true, id: "pollo" });
    expect(db.rows.at(-1)).toMatchObject({ id: "pollo", name: "Pollo", position: 30 });
  });
  it("no deja dos rellenos con el mismo nombre (sin importar mayúsculas), ni al agregar ni al editar", async () => {
    const db = memoryDb([{ ...puerco }, { ...res }]);
    expect(await addFilling(db, { name: "  RES " })).toMatchObject({ ok: false, error: expect.stringContaining("Ya hay un relleno") });
    expect(await saveFilling(db, "res", { name: "puerco" })).toMatchObject({ ok: false });
    // conservar su propio nombre sí se puede (solo cambia la descripción)
    expect(await saveFilling(db, "res", { name: "Res", description: "de rancho" })).toEqual({ ok: true });
    expect(db.rows[1]).toMatchObject({ description: "de rancho" });
  });
  it("cambia el estado y el orden con las mismas funciones del resto del menú", async () => {
    const db = memoryDb([{ ...puerco }, { ...res }]);
    expect(await setStatus(db, "filling", "res", "disponible", "2026-12-15")).toEqual({ ok: true });
    expect(db.rows[1]).toMatchObject({ status: "disponible", sold_out_until: null });
    expect(await setStatus(db, "filling", "res", "hoy", "2026-12-15")).toEqual({ ok: true });
    expect(db.rows[1]).toMatchObject({ status: "agotado", sold_out_until: "2026-12-15" });
    expect(await moveRow(db, "filling", "res", "up")).toEqual({ ok: true });
    expect(db.rows.find((r) => r.id === "res")?.position).toBe(10);
  });
  it("borra y avisa si ya no existe", async () => {
    const db = memoryDb([{ ...puerco }, { ...res }]);
    expect(await removeFilling(db, "res")).toEqual({ ok: true });
    expect(db.rows).toHaveLength(1);
    expect(await removeFilling(db, "res")).toMatchObject({ ok: false });
    expect(await removeFilling(db, "Mal Id")).toMatchObject({ ok: false });
  });
  it("si falta la tabla (SQL sin correr) dice qué archivo correr", async () => {
    const db = memoryDb([], { code: "42P01", message: 'relation "public.menu_fillings" does not exist' });
    const r = await addFilling(db, { name: "Pollo" });
    expect(!r.ok && r.error).toContain("20261215120000_rellenos.sql");
  });
});

// Base en memoria con varias tablas: select/delete filtrados por una columna.
type Tables = Record<string, Record<string, unknown>[]>;
function tablesDb(tables: Tables, failOn?: string): MenuDb & { tables: Tables } {
  const db = {
    tables,
    from: (name: string) => {
      const query = (kind: "select" | "delete") => {
        let col = "";
        let val: unknown;
        const q = {
          eq: (c: string, v: unknown) => ((col = c), (val = v), q),
          select: () => q,
          then: (ok: (r: unknown) => unknown) => {
            if (failOn === name + ":" + kind) {
              return Promise.resolve({ data: null, error: { message: "boom" } }).then(ok);
            }
            const hit = db.tables[name].filter((r) => r[col] === val);
            if (kind === "delete") db.tables[name] = db.tables[name].filter((r) => r[col] !== val);
            return Promise.resolve({ data: hit.map((r) => ({ id: r.id })), error: null }).then(ok);
          },
        };
        return q;
      };
      return { select: () => query("select"), delete: () => query("delete") };
    },
  };
  return db as never;
}
const menuTables = (): Tables => ({
  menu_sheets: [{ id: "platos" }, { id: "extras" }],
  menu_categories: [
    { id: "gyozas", sheet_id: "platos" },
    { id: "rollos", sheet_id: "platos" },
    { id: "salsas", sheet_id: "extras" },
  ],
  menu_items: [
    { id: "g1", category_id: "gyozas" },
    { id: "g2", category_id: "gyozas" },
    { id: "r1", category_id: "rollos" },
    { id: "s1", category_id: "salsas" },
  ],
});

describe("borrar categorías y pestañas", () => {
  it("borrar una categoría se lleva sus productos y nada más", async () => {
    const db = tablesDb(menuTables());
    expect(await removeCategory(db, "gyozas")).toEqual({ ok: true });
    expect(db.tables.menu_categories.map((c) => c.id)).toEqual(["rollos", "salsas"]);
    expect(db.tables.menu_items.map((i) => i.id)).toEqual(["r1", "s1"]);
  });
  it("borrar una categoría que ya no existe avisa; un id inválido también", async () => {
    const db = tablesDb(menuTables());
    expect(await removeCategory(db, "nada")).toMatchObject({ ok: false });
    expect(await removeCategory(db, "Mal Id")).toMatchObject({ ok: false });
    expect(db.tables.menu_items).toHaveLength(4);
  });
  it("borrar una pestaña se lleva sus categorías y todos sus productos, sin tocar las demás", async () => {
    const db = tablesDb(menuTables());
    expect(await removeSheet(db, "platos")).toEqual({ ok: true });
    expect(db.tables.menu_sheets.map((x) => x.id)).toEqual(["extras"]);
    expect(db.tables.menu_categories.map((c) => c.id)).toEqual(["salsas"]);
    expect(db.tables.menu_items.map((i) => i.id)).toEqual(["s1"]);
  });
  it("una pestaña vacía también se borra", async () => {
    const t = menuTables();
    t.menu_sheets.push({ id: "vacia" });
    const db = tablesDb(t);
    expect(await removeSheet(db, "vacia")).toEqual({ ok: true });
    expect(db.tables.menu_sheets.map((x) => x.id)).toEqual(["platos", "extras"]);
  });
  it("si algo falla a la mitad no borra la categoría ni la pestaña (se puede reintentar)", async () => {
    const a = tablesDb(menuTables(), "menu_items:delete");
    expect(await removeCategory(a, "gyozas")).toMatchObject({ ok: false });
    expect(a.tables.menu_categories).toHaveLength(3);
    const b = tablesDb(menuTables(), "menu_items:delete");
    expect(await removeSheet(b, "platos")).toMatchObject({ ok: false });
    expect(b.tables.menu_sheets).toHaveLength(2);
    expect(await removeSheet(tablesDb(menuTables()), "no-existe")).toMatchObject({ ok: false });
  });
});
