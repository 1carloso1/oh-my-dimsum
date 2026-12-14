// Prueba las operaciones del editor de menú contra un Postgres real (PGlite): constraints, RLS y orden.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import * as admin from "@/lib/menu/admin";
import type { MenuDb } from "@/lib/menu/admin";
import { buildLiveMenu } from "@/lib/menu/build";
import { codeMenuRows } from "@/lib/menu/fallback";
import { readMenuRows, type MenuReader } from "@/lib/menu/read";

const dir = join(process.cwd(), "supabase", "migrations");
const read = (suffix: string) => readFileSync(join(dir, readdirSync(dir).find((f) => f.endsWith(suffix))!), "utf8");

const stub = `
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth;
  create function auth.jwt() returns jsonb language sql stable as $$
    select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
  create publication supabase_realtime;
  grant usage on schema public, auth to anon, authenticated, service_role;
  grant execute on function auth.jwt() to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
`;

let db: PGlite;
let seedSql = "";

/** Un cliente que habla como supabase-js (encadenado) pero ejecuta SQL real, con el rol y correo de una sesión. */
function sessionClient(email: string | null): MenuDb & MenuReader {
  const exec = async (sql: string, params: unknown[]) => {
    await db.exec(`reset role; select set_config('request.jwt.claims', '${email ? JSON.stringify({ email }) : ""}', false); set role ${email ? "authenticated" : "anon"}`);
    try {
      return { rows: (await db.query(sql, params)).rows as Record<string, unknown>[], error: null };
    } catch (e) {
      const err = e as { code?: string; message: string };
      return { rows: null, error: { code: err.code, message: err.message } };
    } finally {
      await db.exec("reset role");
    }
  };
  const builder = (table: string, op: string, values?: Record<string, unknown>, cols = "*") => {
    const filters: [string, unknown][] = [];
    const orders: string[] = [];
    let returning: string | null = op === "select" ? cols : null;
    const b = {
      eq: (c: string, v: unknown) => (filters.push([c, v]), b),
      order: (c: string) => (orders.push(c), b),
      select: (c: string) => ((returning = c), b),
      then: (ok: (r: { data: unknown; error: unknown }) => unknown) => {
        const params: unknown[] = [];
        const where = filters.map(([c, v]) => (params.push(v), `${c} = $${params.length}`)).join(" and ");
        let sql: string;
        if (op === "select") sql = `select ${cols} from public.${table}${where ? ` where ${where}` : ""}${orders.length ? ` order by ${orders.join(", ")}` : ""}`;
        else if (op === "update") {
          const sets = Object.keys(values!);
          // Los valores van primero y luego los filtros.
          const p2: unknown[] = Object.values(values!);
          const w2 = filters.map(([c, v]) => (p2.push(v), `${c} = $${p2.length}`)).join(" and ");
          sql = `update public.${table} set ${sets.map((c, i) => `${c} = $${i + 1}`).join(", ")}${w2 ? ` where ${w2}` : ""}${returning ? ` returning ${returning}` : ""}`;
          return exec(sql, p2).then((r) => ({ data: r.rows, error: r.error })).then(ok);
        } else if (op === "insert") {
          const keys = Object.keys(values!);
          sql = `insert into public.${table} (${keys.join(", ")}) values (${keys.map((_, i) => `$${i + 1}`).join(", ")})`;
          return exec(sql, Object.values(values!)).then((r) => ({ data: r.rows, error: r.error })).then(ok);
        } else sql = `delete from public.${table}${where ? ` where ${where}` : ""}${returning ? ` returning ${returning}` : ""}`;
        return exec(sql, params).then((r) => ({ data: r.rows, error: r.error })).then(ok);
      },
    };
    return b;
  };
  return {
    from: (table: string) => ({
      select: (cols: string) => builder(table, "select", undefined, cols),
      update: (v: Record<string, unknown>) => builder(table, "update", v),
      insert: (v: Record<string, unknown>) => builder(table, "insert", v),
      delete: () => builder(table, "delete"),
    }),
  } as never;
}

const staff = () => sessionClient("carlos@correo.com");
const TODAY = "2026-12-14";
const itemRow = async (id: string) => (await db.query<Record<string, unknown>>("select * from public.menu_items where id = $1", [id])).rows[0];

beforeAll(async () => {
  db = new PGlite();
  await db.exec(stub);
  await db.exec(read("_pedidos.sql"));
  seedSql = read("_menu.sql");
  await db.exec(seedSql);
  await db.exec("insert into public.staff (email) values ('carlos@correo.com')");
});
afterAll(async () => {
  await db.close();
});
// Cada prueba parte del menú inicial.
beforeEach(async () => {
  await db.exec("delete from public.menu_items; delete from public.menu_categories; delete from public.menu_sheets;");
  await db.exec(seedSql);
});

describe("estado", () => {
  it("agotado hoy / hasta avisar / oculto / disponible", async () => {
    const c = staff();
    expect(await admin.setStatus(c, "item", "gd-12", "hoy", TODAY)).toEqual({ ok: true });
    expect(await itemRow("gd-12")).toMatchObject({ status: "agotado", sold_out_until: expect.anything() });
    expect(String((await itemRow("gd-12")).sold_out_until)).toContain("2026");
    await admin.setStatus(c, "item", "gd-12", "agotado", TODAY);
    expect(await itemRow("gd-12")).toMatchObject({ status: "agotado", sold_out_until: null });
    await admin.setStatus(c, "item", "gd-12", "oculto", TODAY);
    expect((await itemRow("gd-12")).status).toBe("oculto");
    await admin.setStatus(c, "item", "gd-12", "disponible", TODAY);
    expect(await itemRow("gd-12")).toMatchObject({ status: "disponible", sold_out_until: null });
  });

  it("categorías y hojas también, y el menú publicado lo refleja", async () => {
    const c = staff();
    await admin.setStatus(c, "category", "rollos", "agotado", TODAY);
    await admin.setStatus(c, "sheet", "congelados", "oculto", TODAY);
    const read = await readMenuRows(c);
    if (!read.ok) throw new Error(read.message);
    const live = buildLiveMenu(read.rows, TODAY);
    expect(live.soldOutIds.sort()).toEqual(["rp-1", "rp-3", "rp-5"]);
    expect(live.sheets.map((s) => s.id)).not.toContain("congelados");
  });

  it("rechaza estados inventados y ids que no existen", async () => {
    const c = staff();
    expect(await admin.setStatus(c, "item", "gd-12", "roto", TODAY)).toMatchObject({ ok: false });
    expect(await admin.setStatus(c, "item", "no-existe", "oculto", TODAY)).toMatchObject({ ok: false, error: expect.stringContaining("ya no existe") });
    expect(await admin.setStatus(c, "item", "x'; drop table menu_items; --", "oculto", TODAY)).toMatchObject({ ok: false });
    expect((await db.query("select count(*)::int as n from public.menu_items")).rows[0]).toEqual({ n: codeMenuRows().items.length });
  });

  it("alguien fuera de la tabla staff no cambia nada", async () => {
    const r = await admin.setStatus(sessionClient("intruso@correo.com"), "item", "gd-12", "oculto", TODAY);
    expect(r.ok).toBe(false);
    expect((await itemRow("gd-12")).status).toBe("disponible");
  });
});

describe("editar", () => {
  it("guarda nombre, precio, descripción y piezas limpiando espacios", async () => {
    expect(await admin.saveItem(staff(), "gd-6", { name: "  Plato   chico ", price: "130", description: "  Texto  nuevo ", pieces: "6" })).toEqual({ ok: true });
    expect(await itemRow("gd-6")).toMatchObject({ name: "Plato chico", price: 130, description: "Texto nuevo", pieces: 6 });
  });

  it("precio vacío o con decimales, nombre vacío y textos largos se rechazan sin tocar la base", async () => {
    const c = staff();
    for (const bad of [
      { name: "X", price: "" },
      { name: "X", price: "12.5" },
      { name: "X", price: "0" },
      { name: "X", price: "-3" },
      { name: "X", price: "abc" },
      { name: "X", price: "999999" },
      { name: "   ", price: "10" },
      { name: "X", price: "10", description: "a".repeat(301) },
      { name: "X", price: "10", pieces: "0" },
    ]) {
      expect(await admin.saveItem(c, "gd-6", bad), JSON.stringify(bad)).toMatchObject({ ok: false });
    }
    expect(await itemRow("gd-6")).toMatchObject({ name: codeMenuRows().items.find((i) => i.id === "gd-6")!.name, price: 125 });
  });

  it("categoría y hoja: título, descripción y color", async () => {
    const c = staff();
    expect(await admin.saveCategory(c, "extras", { title: "Extras ricos", description: "Hola", tone: "ice" })).toEqual({ ok: true });
    expect((await db.query("select title, description, tone from public.menu_categories where id = 'extras'")).rows[0]).toEqual({ title: "Extras ricos", description: "Hola", tone: "ice" });
    expect(await admin.saveCategory(c, "extras", { title: "x", description: "", tone: "verde" })).toMatchObject({ ok: false });
    expect(await admin.saveSheet(c, "extras", { label: "Antojos" })).toEqual({ ok: true });
    expect((await db.query("select label from public.menu_sheets where id = 'extras'")).rows[0]).toEqual({ label: "Antojos" });
  });
});

describe("crear", () => {
  it("un producto nuevo queda al final de su categoría con id propio y sin repetir", async () => {
    const c = staff();
    const a = await admin.addItem(c, "extras", { name: "Salsa macha", price: "15", description: "", pieces: "" });
    const b = await admin.addItem(c, "extras", { name: "Salsa macha", price: "15" });
    expect(a).toEqual({ ok: true, id: "salsa-macha" });
    expect(b).toEqual({ ok: true, id: "salsa-macha-2" });
    const read = await readMenuRows(c);
    if (!read.ok) throw new Error(read.message);
    const live = buildLiveMenu(read.rows, TODAY);
    const extras = live.categories.find((x) => x.id === "extras")!;
    expect(extras.items.slice(-2).map((i) => i.id)).toEqual(["salsa-macha", "salsa-macha-2"]);
  });

  it("un producto con piezas se arma como plato", async () => {
    const r = await admin.addItem(staff(), "gyozas-dumplings", { name: "Plato de 10", price: "200", pieces: "10" });
    expect(r).toEqual({ ok: true, id: "plato-de-10" });
    expect((await itemRow("plato-de-10")).pieces).toBe(10);
  });

  it("categoría nueva en una hoja y hoja nueva", async () => {
    const c = staff();
    expect(await admin.addCategory(c, "extras", { title: "Bebidas", description: "", tone: "coral" })).toEqual({ ok: true, id: "bebidas" });
    expect(await admin.addSheet(c, { label: "Postres" })).toEqual({ ok: true, id: "postres" });
    expect(await admin.addCategory(c, "no-existe", { title: "X", description: "", tone: "coral" })).toMatchObject({ ok: false });
    expect(await admin.addItem(c, "no-existe", { name: "X", price: "10" })).toMatchObject({ ok: false });
  });

  it("nombres con acentos, símbolos o solo emojis dan ids válidos", async () => {
    const c = staff();
    expect(await admin.addItem(c, "extras", { name: "Ñoquis & más!!", price: "10" })).toEqual({ ok: true, id: "noquis-mas" });
    expect(await admin.addItem(c, "extras", { name: "🥟🥟", price: "10" })).toEqual({ ok: true, id: "nuevo" });
  });
});

describe("orden", () => {
  const order = async (cat: string) => (await db.query<{ id: string }>("select id from public.menu_items where category_id = $1 order by position", [cat])).rows.map((r) => r.id);

  it("subir y bajar un producto cambia solo el orden dentro de su categoría", async () => {
    const c = staff();
    const before = await order("extras");
    await admin.moveRow(c, "item", "ex-verduras", "up");
    expect(await order("extras")).toEqual([before[1], before[0], ...before.slice(2)]);
    await admin.moveRow(c, "item", "ex-verduras", "down");
    expect(await order("extras")).toEqual(before);
  });

  it("en la orilla no hace nada", async () => {
    const c = staff();
    const before = await order("extras");
    expect(await admin.moveRow(c, "item", before[0], "up")).toEqual({ ok: true });
    expect(await admin.moveRow(c, "item", before.at(-1)!, "down")).toEqual({ ok: true });
    expect(await order("extras")).toEqual(before);
  });

  it("mover una categoría no mezcla las de otras hojas; mover una hoja cambia el orden de pestañas", async () => {
    const c = staff();
    await admin.moveRow(c, "category", "rollos", "up");
    const cats = (await db.query<{ id: string }>("select id from public.menu_categories where sheet_id = 'platos' order by position")).rows.map((r) => r.id);
    expect(cats).toEqual(["rollos", "gyozas-dumplings"]);
    await admin.moveRow(c, "sheet", "extras", "up");
    const sheets = (await db.query<{ id: string }>("select id from public.menu_sheets order by position")).rows.map((r) => r.id);
    expect(sheets).toEqual(["platos", "paquetes", "extras", "congelados"]);
  });
});

describe("borrar", () => {
  it("borra un producto (y solo ese)", async () => {
    const c = staff();
    await admin.addItem(c, "extras", { name: "Prueba", price: "10" });
    expect(await admin.removeItem(c, "prueba")).toEqual({ ok: true });
    expect(await itemRow("prueba")).toBeUndefined();
    expect(await admin.removeItem(c, "prueba")).toMatchObject({ ok: false });
    expect((await db.query("select count(*)::int as n from public.menu_items")).rows[0]).toEqual({ n: codeMenuRows().items.length });
  });
  it("alguien fuera de staff no borra nada", async () => {
    expect(await admin.removeItem(sessionClient("intruso@correo.com"), "gd-6")).toMatchObject({ ok: false });
    expect(await itemRow("gd-6")).toBeDefined();
  });
});
