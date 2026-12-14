// Prueba la migración SQL del menú en un Postgres real (PGlite, en memoria; no toca tu Supabase).
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { codeMenuRows } from "@/lib/menu/fallback";
import { buildLiveMenu } from "@/lib/menu/build";
import { readMenuRows, type MenuReader } from "@/lib/menu/read";

const dir = join(process.cwd(), "supabase", "migrations");
const read = (suffix: string) =>
  readdirSync(dir)
    .filter((f) => f.endsWith(suffix))
    .map((f) => readFileSync(join(dir, f), "utf8"))[0];
const pedidos = read("_pedidos.sql");
const menuSql = read("_menu.sql");

const supabaseStub = `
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

async function as<T>(role: "anon" | "authenticated" | "service_role" | "postgres", email: string | null, fn: () => Promise<T>): Promise<T> {
  await db.exec(`reset role; select set_config('request.jwt.claims', '${email ? JSON.stringify({ email }) : ""}', false);`);
  if (role !== "postgres") await db.exec(`set role ${role}`);
  try {
    return await fn();
  } finally {
    await db.exec("reset role");
  }
}

beforeAll(async () => {
  expect(menuSql, "no se encontró supabase/migrations/*_menu.sql").toBeTruthy();
  db = new PGlite();
  await db.exec(supabaseStub);
  await db.exec(pedidos);
  await db.exec(menuSql);
  await db.exec("insert into public.staff (email) values ('carlos@correo.com')");
});
afterAll(async () => {
  await db.close();
});

/** Lee las tablas como lo haría el lector del servidor (mismas columnas y orden). */
const readerFor = (role: "service_role" | "anon"): MenuReader => ({
  from: (table) => ({
    select: (columns) => {
      let order = "";
      const query = {
        order(column: string) {
          order = ` order by ${column}`;
          return query;
        },
        then(resolve: (v: { data: unknown; error: { message: string } | null }) => unknown) {
          return as(role, null, () => db.query(`select ${columns} from public.${table}${order}`))
            .then((r) => ({ data: r.rows, error: null }), (e: Error) => ({ data: null, error: { message: e.message } }))
            .then(resolve);
        },
      };
      return query as never;
    },
  }),
});

describe("menú inicial", () => {
  it("lo que se carga en la base es exactamente el menú de menu.ts y menuSheets.ts", async () => {
    const result = await readMenuRows(readerFor("service_role"));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const sortById = <T extends { id: string }>(rows: T[]) => [...rows].sort((a, b) => a.id.localeCompare(b.id));
    const expected = codeMenuRows();
    expect(sortById(result.rows.sheets)).toEqual(sortById(expected.sheets));
    expect(sortById(result.rows.categories)).toEqual(sortById(expected.categories));
    expect(sortById(result.rows.items)).toEqual(sortById(expected.items));
  });

  it("armado con los datos de la base queda igual que el menú de respaldo", async () => {
    const result = await readMenuRows(readerFor("service_role"));
    if (!result.ok) throw new Error(result.message);
    expect(buildLiveMenu(result.rows, "2026-12-13")).toEqual(buildLiveMenu(codeMenuRows(), "2026-12-13"));
  });

  it("correrlo otra vez no pisa lo que ya se editó ni duplica nada", async () => {
    await db.exec("update public.menu_items set price = 130, status = 'agotado' where id = 'gd-6'");
    await db.exec(menuSql);
    const row = await db.query<{ price: number; status: string }>("select price, status from public.menu_items where id = 'gd-6'");
    expect(row.rows[0]).toEqual({ price: 130, status: "agotado" });
    const count = await db.query<{ n: number }>("select count(*)::int as n from public.menu_items");
    expect(count.rows[0].n).toBe(codeMenuRows().items.length);
    await db.exec("update public.menu_items set price = 125, status = 'disponible' where id = 'gd-6'");
  });
});

describe("reglas de la base", () => {
  const bad = (sql: string) => expect(db.exec(sql)).rejects.toThrow();

  it("rechaza estados, precios, tonos y piezas inválidos", async () => {
    await bad("update public.menu_items set status = 'roto' where id = 'gd-6'");
    await bad("update public.menu_items set price = 0 where id = 'gd-6'");
    await bad("update public.menu_items set price = -5 where id = 'gd-6'");
    await bad("update public.menu_items set pieces = 0 where id = 'gd-6'");
    await bad("update public.menu_items set name = '' where id = 'gd-6'");
    await bad("update public.menu_categories set tone = 'verde' where id = 'extras'");
    await bad("insert into public.menu_items (id, category_id, name, price) values ('Mal Id', 'extras', 'X', 10)");
  });

  it("no deja un producto en una categoría que no existe ni borrar una categoría con productos", async () => {
    await bad("insert into public.menu_items (id, category_id, name, price) values ('x-1', 'no-existe', 'X', 10)");
    await bad("delete from public.menu_categories where id = 'extras'");
  });

  it("la fecha de 'agotado hoy' es opcional y se guarda", async () => {
    await db.exec("update public.menu_items set status = 'agotado', sold_out_until = '2026-12-14' where id = 'rp-1'");
    const r = await db.query<{ sold_out_until: string | Date }>("select sold_out_until from public.menu_items where id = 'rp-1'");
    expect(String(r.rows[0].sold_out_until)).toContain("2026");
    await db.exec("update public.menu_items set status = 'disponible', sold_out_until = null where id = 'rp-1'");
  });

  it("updated_at cambia al editar", async () => {
    const before = await db.query<{ t: string }>("select updated_at::text as t from public.menu_items where id = 'ex-arroz'");
    await new Promise((r) => setTimeout(r, 15));
    await db.exec("update public.menu_items set price = 21 where id = 'ex-arroz'");
    const after = await db.query<{ t: string }>("select updated_at::text as t from public.menu_items where id = 'ex-arroz'");
    expect(after.rows[0].t).not.toBe(before.rows[0].t);
    await db.exec("update public.menu_items set price = 20 where id = 'ex-arroz'");
  });
});

describe("quién puede qué", () => {
  it("sin sesión no se lee ni se escribe", async () => {
    await expect(as("anon", null, () => db.query("select * from public.menu_items"))).rejects.toThrow(/permission denied/);
    await expect(as("anon", null, () => db.query("update public.menu_items set price = 1"))).rejects.toThrow(/permission denied/);
    await expect(as("anon", null, () => db.query("select * from public.menu_resumen"))).rejects.toThrow(/permission denied/);
  });

  it("alguien con sesión pero fuera de la tabla staff no ve ni cambia nada", async () => {
    const rows = await as("authenticated", "intruso@correo.com", () => db.query("select * from public.menu_items"));
    expect(rows.rows).toHaveLength(0);
    const upd = await as("authenticated", "intruso@correo.com", () => db.query("update public.menu_items set price = 1 returning id"));
    expect(upd.rows).toHaveLength(0);
    await expect(
      as("authenticated", "intruso@correo.com", () => db.query("insert into public.menu_items (id, category_id, name, price) values ('x-2', 'extras', 'X', 10)")),
    ).rejects.toThrow(/row-level security/);
  });

  it("el personal puede ver, editar y crear productos", async () => {
    const rows = await as("authenticated", "carlos@correo.com", () => db.query("select id from public.menu_items"));
    expect(rows.rows.length).toBe(codeMenuRows().items.length);
    await as("authenticated", "carlos@correo.com", () => db.query("update public.menu_items set status = 'agotado' where id = 'ex-salsa'"));
    await as("authenticated", "carlos@correo.com", () =>
      db.query("insert into public.menu_items (id, category_id, name, price, position) values ('ex-nuevo', 'extras', 'Nuevo', 15, 50)"),
    );
    await as("authenticated", "carlos@correo.com", () => db.query("delete from public.menu_items where id = 'ex-nuevo'"));
    await as("authenticated", "carlos@correo.com", () => db.query("update public.menu_items set status = 'disponible' where id = 'ex-salsa'"));
  });

  it("la vista de resumen muestra el estado de hoy, incluido lo heredado de la categoría", async () => {
    await db.exec("update public.menu_categories set status = 'agotado', sold_out_until = null where id = 'congelados'");
    await db.exec("update public.menu_items set status = 'oculto' where id = 'ex-arroz'");
    await db.exec("update public.menu_items set status = 'agotado', sold_out_until = '2000-01-01' where id = 'ex-verduras'");
    const r = await as("service_role", null, () =>
      db.query<{ id: string; estado_hoy: string }>("select id, estado_hoy from public.menu_resumen where id in ('co-10','ex-arroz','ex-verduras','gd-6')"),
    );
    const byId = Object.fromEntries(r.rows.map((x) => [x.id, x.estado_hoy]));
    expect(byId).toEqual({ "co-10": "agotado", "ex-arroz": "oculto", "ex-verduras": "disponible", "gd-6": "disponible" });
  });
});
