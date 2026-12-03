// Prueba la migración SQL de pedidos en un Postgres real (PGlite, corre en memoria; no toca tu Supabase).
// Se simulan los roles y la función auth.jwt() que Supabase trae de fábrica.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildServerOrder } from "@/lib/orders/build";
import { buildCajaOrder } from "@/lib/orders/caja";
import { deliveryPoints, OTHER_POINT_ID, zonaHoraria } from "@/lib/data/schedule";
import { nowInZone, upcomingDeliveryDates } from "@/lib/deliveryDates";
import { emptyDetails } from "@/lib/orderDetails";

const dir = join(process.cwd(), "supabase", "migrations");
const migration = readdirSync(dir)
  .filter((f) => f.endsWith("_pedidos.sql"))
  .map((f) => readFileSync(join(dir, f), "utf8"))[0];

const supabaseStub = `
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls; -- como en Supabase, la llave de servicio salta las políticas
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

/** Ejecuta `fn` como el rol indicado (y, si aplica, con un correo en el token). */
async function as<T>(role: "anon" | "authenticated" | "service_role" | "postgres", email: string | null, fn: () => Promise<T>): Promise<T> {
  await db.exec(`reset role; select set_config('request.jwt.claims', '${email ? JSON.stringify({ email }) : ""}', false);`);
  if (role !== "postgres") await db.exec(`set role ${role}`);
  try {
    return await fn();
  } finally {
    await db.exec("reset role");
  }
}

const items = [
  { id: "gd-6", name: "Plato de 6 piezas", price: 125, quantity: 2, split: { dumpling: 3, gyoza: 3 } },
  { id: "rp-3", name: "Rollo primavera (3 pzas.)", price: 90, quantity: 1 },
];

async function createOrder(over: Partial<Record<string, unknown>> = {}) {
  const a = {
    source: "web", pay: "transferencia", name: "Ana", note: null, day: "2026-12-10",
    point: "Sam's Club (Guadalupe, Zac.)", other: false, cash: null, items, ...over,
  };
  return db.query<{ out_id: string; out_date: string; out_number: number; out_total: number }>(
    "select * from public.create_order($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb)",
    [a.source, a.pay, a.name, a.note, a.day, a.point, a.other, a.cash, JSON.stringify(a.items)],
  );
}

beforeAll(async () => {
  expect(migration, "no se encontró supabase/migrations/*_pedidos.sql").toBeTruthy();
  db = new PGlite();
  await db.exec(supabaseStub);
  await db.exec(migration);
  await db.exec("insert into public.staff (email) values ('carlos@correo.com')");
}, 60_000);

afterAll(async () => {
  await db.close();
});

describe("crear pedidos (solo con la llave de servicio)", () => {
  it("calcula el total en la base, guarda los productos con su reparto y da el folio 1", async () => {
    const r = await as("service_role", null, () => createOrder());
    expect(r.rows[0].out_number).toBe(1);
    expect(r.rows[0].out_total).toBe(2 * 125 + 90);
    const rows = await db.query<{ name_snapshot: string; quantity: number; split: unknown }>(
      "select name_snapshot, quantity, split from public.order_items where order_id = $1 order by price_snapshot desc",
      [r.rows[0].out_id],
    );
    expect(rows.rows).toHaveLength(2);
    expect(rows.rows[0]).toMatchObject({ name_snapshot: "Plato de 6 piezas", quantity: 2, split: { dumpling: 3, gyoza: 3 } });
  });

  it("el folio sube de uno en uno", async () => {
    const a = await as("service_role", null, () => createOrder());
    const b = await as("service_role", null, () => createOrder());
    expect(b.rows[0].out_number).toBe(a.rows[0].out_number + 1);
  });

  it("si un pedido falla no se gasta un folio (sin huecos)", async () => {
    const antes = await as("service_role", null, () => createOrder());
    await expect(as("service_role", null, () => createOrder({ items: [{ id: "x", name: "Sin precio", quantity: 1 }] }))).rejects.toThrow();
    await expect(as("service_role", null, () => createOrder({ items: [] }))).rejects.toThrow(/no tiene productos/);
    const despues = await as("service_role", null, () => createOrder());
    expect(despues.rows[0].out_number).toBe(antes.rows[0].out_number + 1);
  });

  it("un pedido de la web exige nombre, día y punto de entrega", async () => {
    await expect(as("service_role", null, () => createOrder({ name: "  " }))).rejects.toThrow();
    await expect(as("service_role", null, () => createOrder({ day: null }))).rejects.toThrow();
    await expect(as("service_role", null, () => createOrder({ point: null }))).rejects.toThrow();
  });

  it("un pedido de caja puede ir sin nombre ni entrega, con efectivo recibido", async () => {
    const r = await as("service_role", null, () =>
      createOrder({ source: "caja", name: null, day: null, point: null, pay: "efectivo", cash: 500 }),
    );
    expect(r.rows[0].out_total).toBe(340);
  });

  it("rechaza efectivo recibido menor al total o con transferencia, cantidades locas y pagos desconocidos", async () => {
    await expect(as("service_role", null, () => createOrder({ source: "caja", pay: "efectivo", cash: 100 }))).rejects.toThrow();
    await expect(as("service_role", null, () => createOrder({ source: "caja", pay: "transferencia", cash: 500 }))).rejects.toThrow();
    await expect(as("service_role", null, () => createOrder({ items: [{ ...items[1], quantity: 0 }] }))).rejects.toThrow();
    await expect(as("service_role", null, () => createOrder({ items: [{ ...items[1], quantity: 100 }] }))).rejects.toThrow();
    await expect(as("service_role", null, () => createOrder({ pay: "tarjeta" }))).rejects.toThrow();
  });

  it("nadie más puede ejecutar create_order: ni sin sesión, ni con sesión, ni el personal", async () => {
    await expect(as("anon", null, () => createOrder())).rejects.toThrow(/permission denied/);
    await expect(as("authenticated", "otro@correo.com", () => createOrder())).rejects.toThrow(/permission denied/);
    await expect(as("authenticated", "carlos@correo.com", () => createOrder())).rejects.toThrow(/permission denied/);
  });
});

describe("quién ve y cambia los pedidos", () => {
  it("sin sesión no se puede ni leer", async () => {
    await expect(as("anon", null, () => db.query("select * from public.orders"))).rejects.toThrow(/permission denied/);
    await expect(as("anon", null, () => db.query("select * from public.order_items"))).rejects.toThrow(/permission denied/);
  });

  it("con sesión pero fuera de `staff` se ve vacío", async () => {
    const r = await as("authenticated", "intruso@correo.com", () => db.query("select * from public.orders"));
    expect(r.rows).toHaveLength(0);
    const i = await as("authenticated", "intruso@correo.com", () => db.query("select * from public.order_items"));
    expect(i.rows).toHaveLength(0);
  });

  it("el personal ve los pedidos (sin importar mayúsculas del correo)", async () => {
    const r = await as("authenticated", "Carlos@Correo.com", () => db.query("select * from public.orders"));
    expect(r.rows.length).toBeGreaterThan(0);
    const i = await as("authenticated", "carlos@correo.com", () => db.query("select * from public.order_items"));
    expect(i.rows.length).toBeGreaterThan(0);
  });

  it("el personal puede cambiar estado y pago, y se actualiza `updated_at`", async () => {
    const before = await db.query<{ id: string; updated_at: string }>("select id, updated_at from public.orders limit 1");
    await new Promise((r) => setTimeout(r, 15));
    await as("authenticated", "carlos@correo.com", () =>
      db.query("update public.orders set status = 'preparando', payment_status = 'confirmado' where id = $1", [before.rows[0].id]),
    );
    const after = await db.query<{ status: string; payment_status: string; updated_at: string }>(
      "select status, payment_status, updated_at from public.orders where id = $1", [before.rows[0].id],
    );
    expect(after.rows[0]).toMatchObject({ status: "preparando", payment_status: "confirmado" });
    expect(new Date(after.rows[0].updated_at).getTime()).toBeGreaterThan(new Date(before.rows[0].updated_at).getTime());
  });

  it("alguien fuera de `staff` no cambia nada (0 filas afectadas)", async () => {
    const r = await as("authenticated", "intruso@correo.com", () => db.query("update public.orders set status = 'entregada'"));
    expect(r.affectedRows).toBe(0);
    const n = await db.query("select 1 from public.orders where status = 'entregada'");
    expect(n.rows).toHaveLength(0);
  });

  it("ni el personal puede cambiar totales, crear pedidos directo ni borrar", async () => {
    await expect(as("authenticated", "carlos@correo.com", () => db.query("update public.orders set total = 0"))).rejects.toThrow(/permission denied/);
    await expect(
      as("authenticated", "carlos@correo.com", () =>
        db.query("insert into public.orders (number, source, payment_method, total) values (999, 'caja', 'efectivo', 1)"),
      ),
    ).rejects.toThrow(/permission denied/);
    await expect(as("authenticated", "carlos@correo.com", () => db.query("delete from public.orders"))).rejects.toThrow(/permission denied/);
    await expect(as("authenticated", "carlos@correo.com", () => db.query("update public.order_items set quantity = 99"))).rejects.toThrow(/permission denied/);
  });

  it("nadie lee `staff` ni los contadores desde la API", async () => {
    for (const role of ["anon", "authenticated"] as const) {
      await expect(as(role, "carlos@correo.com", () => db.query("select * from public.staff"))).rejects.toThrow(/permission denied/);
      await expect(as(role, "carlos@correo.com", () => db.query("select * from public.order_counters"))).rejects.toThrow(/permission denied/);
    }
  });
});

describe("agotado hoy", () => {
  it("cualquiera lo puede leer, solo el personal lo modifica", async () => {
    await as("service_role", null, () => db.query("insert into public.item_availability (item_id, available) values ('gd-6', false)"));
    const publico = await as("anon", null, () => db.query<{ item_id: string }>("select item_id from public.item_availability"));
    expect(publico.rows.map((r) => r.item_id)).toEqual(["gd-6"]);

    await expect(as("anon", null, () => db.query("update public.item_availability set available = true"))).rejects.toThrow(/permission denied/);
    await expect(
      as("authenticated", "intruso@correo.com", () => db.query("insert into public.item_availability (item_id) values ('gd-8')")),
    ).rejects.toThrow(/row-level security/);

    await as("authenticated", "carlos@correo.com", () => db.query("insert into public.item_availability (item_id, available) values ('gd-8', false)"));
    await as("authenticated", "carlos@correo.com", () => db.query("update public.item_availability set available = true where item_id = 'gd-6'"));
    const final = await db.query<{ item_id: string; available: boolean }>("select item_id, available from public.item_availability order by item_id");
    expect(final.rows).toEqual([{ item_id: "gd-6", available: true }, { item_id: "gd-8", available: false }]);
  });
});

describe("contrato servidor de la página ↔ create_order", () => {
  // Lo que arma buildServerOrder debe ser aceptado tal cual por la función SQL (tipos, límites y checks).
  const now = new Date("2026-12-01T16:00:00Z");
  const dates = upcomingDeliveryDates(nowInZone(zonaHoraria, now));
  const point = deliveryPoints[0];
  const base = {
    ...emptyDetails,
    name: "Ana",
    dayKey: dates.find((d) => point.weekdays.includes(d.weekday))!.key,
    pointId: point.id,
    payment: "transferencia" as const,
  };

  async function save(details: typeof base, lines: { id: string; quantity: number; split?: Record<string, number> }[]) {
    const built = buildServerOrder({ lines, details }, now);
    if (!built.ok) throw new Error(built.error);
    const a = built.args;
    const r = await as("service_role", null, () =>
      db.query<{ out_number: number; out_total: number }>(
        "select * from public.create_order($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb)",
        [a.p_source, a.p_payment_method, a.p_customer_name, a.p_note, a.p_delivery_day, a.p_delivery_point, a.p_delivery_is_other, a.p_cash_received, JSON.stringify(a.p_items)],
      ),
    );
    return { row: r.rows[0], built };
  }

  it("un pedido normal se guarda y el total de la base coincide con el del servidor", async () => {
    const { row, built } = await save(base, [{ id: "gd-6", quantity: 2, split: { dumpling: 3, gyoza: 3 } }, { id: "ex-salsa", quantity: 1 }]);
    expect(row.out_total).toBe(built.total);
  });

  it("'otra ubicación' con el máximo de texto y nota larga cabe en los límites de la base", async () => {
    const { row } = await save(
      { ...base, pointId: OTHER_POINT_ID, otherPlace: "x".repeat(120), note: "n".repeat(300), name: "N".repeat(60) },
      [{ id: "co-30", quantity: 99 }],
    );
    expect(row.out_total).toBe(99 * 345);
    const saved = await db.query<{ delivery_is_other: boolean }>("select delivery_is_other from public.orders where number = $1 order by created_at desc limit 1", [row.out_number]);
    expect(saved.rows[0].delivery_is_other).toBe(true);
  });

  it("una venta de caja (sin entrega, con efectivo recibido) se guarda y cumple los checks", async () => {
    const built = buildCajaOrder({
      lines: [{ id: "gd-6", quantity: 1, split: { dumpling: 6 } }],
      payment: "efectivo", cashReceived: 200, name: "", note: "",
    });
    if (!built.ok) throw new Error(built.error);
    const a = built.args;
    const r = await as("service_role", null, () =>
      db.query<{ out_total: number }>(
        "select * from public.create_order($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb)",
        [a.p_source, a.p_payment_method, a.p_customer_name, a.p_note, a.p_delivery_day, a.p_delivery_point, a.p_delivery_is_other, a.p_cash_received, JSON.stringify(a.p_items)],
      ),
    );
    expect(r.rows[0].out_total).toBe(125);
    const saved = await db.query<{ cash_received: number; source: string }>(
      "select cash_received, source from public.orders where source = 'caja' order by created_at desc limit 1",
    );
    expect(saved.rows[0]).toEqual({ cash_received: 200, source: "caja" });
  });
});

describe("tiempo real (pantalla de cocina)", () => {
  it("pedidos y sus productos se publican en supabase_realtime", async () => {
    const r = await db.query<{ tablename: string }>(
      "select tablename from pg_publication_tables where pubname = 'supabase_realtime' order by tablename",
    );
    expect(r.rows.map((x) => x.tablename)).toEqual(["order_items", "orders"]);
  });
});
