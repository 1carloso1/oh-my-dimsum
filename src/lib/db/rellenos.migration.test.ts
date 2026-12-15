// Prueba la migración SQL de rellenos en un Postgres real (PGlite, en memoria; no toca tu Supabase).
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { codeFillingRows } from "@/lib/menu/fillingRows";
import { readMenuRows, type MenuReader } from "@/lib/menu/read";

const dir = join(process.cwd(), "supabase", "migrations");
const read = (suffix: string) => readFileSync(join(dir, readdirSync(dir).find((f) => f.endsWith(suffix))!), "utf8");
const pedidos = read("_pedidos.sql");
const menuSql = read("_menu.sql");
const rellenosSql = read("_rellenos.sql");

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

async function as<T>(role: "anon" | "authenticated" | "service_role", email: string | null, fn: () => Promise<T>): Promise<T> {
  await db.exec(`reset role; select set_config('request.jwt.claims', '${email ? JSON.stringify({ email }) : ""}', false); set role ${role}`);
  try {
    return await fn();
  } finally {
    await db.exec("reset role");
  }
}

beforeAll(async () => {
  expect(rellenosSql, "no se encontró supabase/migrations/*_rellenos.sql").toBeTruthy();
  db = new PGlite();
  await db.exec(stub);
  await db.exec(pedidos);
  await db.exec(menuSql);
  await db.exec(rellenosSql);
  await db.exec("insert into public.staff (email) values ('carlos@correo.com')");
});
afterAll(async () => {
  await db.close();
});

describe("rellenos iniciales", () => {
  it("lo que se carga es exactamente lo de lib/data/fillings.ts (puerco visible, res oculta)", async () => {
    const reader: MenuReader = {
      from: (table) => ({
        select: (columns) => {
          const q = {
            order: () => q,
            then: (ok: (r: { data: unknown; error: null }) => unknown) =>
              as("service_role", null, () => db.query(`select ${columns} from public.${table} order by position`)).then((r) => ok({ data: r.rows, error: null })),
          };
          return q as never;
        },
      }),
    };
    const result = await readMenuRows(reader);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.rows.fillings).toEqual(codeFillingRows());
  });

  it("correrlo otra vez no pisa lo que ya se editó ni duplica nada", async () => {
    await db.exec("update public.menu_fillings set status = 'disponible', name = 'Res de rancho' where id = 'res'");
    await db.exec(rellenosSql);
    const r = await db.query<{ id: string; name: string; status: string }>("select id, name, status from public.menu_fillings order by position");
    expect(r.rows).toEqual([
      { id: "puerco", name: "Puerco", status: "disponible" },
      { id: "res", name: "Res de rancho", status: "disponible" },
    ]);
    await db.exec("update public.menu_fillings set status = 'oculto', name = 'Res' where id = 'res'");
  });
});

describe("reglas de la base", () => {
  const bad = (sql: string) => expect(db.exec(sql)).rejects.toThrow();
  it("rechaza estados, nombres e ids inválidos", async () => {
    await bad("update public.menu_fillings set status = 'roto' where id = 'res'");
    await bad("update public.menu_fillings set name = '' where id = 'res'");
    await bad("insert into public.menu_fillings (id, name) values ('Mal Id', 'X')");
    await bad(`update public.menu_fillings set description = '${"a".repeat(201)}' where id = 'res'`);
  });
});

describe("el relleno se guarda en el pedido", () => {
  const create = (items: unknown) =>
    as("service_role", null, () =>
      db.query<{ out_id: string }>("select * from public.create_order('web', 'efectivo', 'Ana', null, '2026-12-20', 'Sam''s', false, null, $1::jsonb)", [JSON.stringify(items)]),
    );

  it("guarda el relleno por nombre junto al reparto, y sin relleno queda vacío", async () => {
    const a = await create([
      { id: "gd-6", name: "Plato de 6 piezas", price: 125, quantity: 2, split: { dumpling: 3, gyoza: 3 }, fillings: { Puerco: 4, Res: 2 } },
      { id: "rp-3", name: "Rollo primavera (3 pzas.)", price: 90, quantity: 1 },
    ]);
    const rows = await db.query<{ item_id: string; split: unknown; fillings: unknown }>(
      "select item_id, split, fillings from public.order_items where order_id = $1 order by item_id",
      [a.rows[0].out_id],
    );
    expect(rows.rows).toEqual([
      { item_id: "gd-6", split: { dumpling: 3, gyoza: 3 }, fillings: { Puerco: 4, Res: 2 } },
      { item_id: "rp-3", split: null, fillings: null },
    ]);
  });

  it("el total sigue calculándose igual (precio × cantidad)", async () => {
    const r = await as("service_role", null, () =>
      db.query<{ out_total: number }>(
        "select * from public.create_order('web', 'efectivo', 'Ana', null, '2026-12-20', 'x', false, null, $1::jsonb)",
        [JSON.stringify([{ id: "gd-6", name: "P", price: 125, quantity: 2, fillings: { Puerco: 6 } }])],
      ),
    );
    expect(r.rows[0].out_total).toBe(250);
  });

  it("la columna rechaza algo que no es un objeto", async () => {
    await expect(
      create([{ id: "gd-6", name: "P", price: 125, quantity: 1, fillings: [1, 2] }]),
    ).rejects.toThrow();
  });
});

describe("quién puede qué", () => {
  it("sin sesión no se lee ni se escribe", async () => {
    await expect(as("anon", null, () => db.query("select * from public.menu_fillings"))).rejects.toThrow(/permission denied/);
    await expect(as("anon", null, () => db.query("update public.menu_fillings set name = 'x'"))).rejects.toThrow(/permission denied/);
  });
  it("con sesión pero fuera de la tabla staff no ve ni cambia nada", async () => {
    const rows = await as("authenticated", "intruso@correo.com", () => db.query("select * from public.menu_fillings"));
    expect(rows.rows).toHaveLength(0);
    const upd = await as("authenticated", "intruso@correo.com", () => db.query("update public.menu_fillings set name = 'x' returning id"));
    expect(upd.rows).toHaveLength(0);
  });
  it("el personal puede ver, activar la res y agregar otro relleno", async () => {
    const rows = await as("authenticated", "carlos@correo.com", () => db.query("select id from public.menu_fillings"));
    expect(rows.rows).toHaveLength(2);
    await as("authenticated", "carlos@correo.com", () => db.query("update public.menu_fillings set status = 'disponible' where id = 'res'"));
    await as("authenticated", "carlos@correo.com", () => db.query("insert into public.menu_fillings (id, name, position) values ('pollo', 'Pollo', 30)"));
    await as("authenticated", "carlos@correo.com", () => db.query("delete from public.menu_fillings where id = 'pollo'"));
    await as("authenticated", "carlos@correo.com", () => db.query("update public.menu_fillings set status = 'oculto' where id = 'res'"));
  });
});
