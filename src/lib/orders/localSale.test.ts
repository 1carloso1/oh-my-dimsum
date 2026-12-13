import { describe, expect, it } from "vitest";
import { findActiveLocalSale, readLocalSaleStatus, todayKey, type LocalSaleReader, type LocalSaleStaffReader } from "./localSale";

/** Cliente falso que apunta a una fila fija y recuerda cómo se le consultó. */
function fakeDb(result: { data: unknown; error: { message: string } | null }) {
  const calls: Record<string, unknown> = {};
  const db: LocalSaleReader = {
    from: (table) => {
      calls.table = table;
      return {
        select: (columns) => {
          calls.columns = columns;
          return {
            eq: (column, value) => {
              calls.eq = [column, value];
              return {
                is: (col, value2) => {
                  calls.is = [col, value2];
                  return { maybeSingle: async () => result };
                },
              };
            },
          };
        },
      };
    },
  };
  return { db, calls };
}

// 6 dic 2026, 10:00 en Zacatecas (16:00 UTC). A las 21:00 locales ya es el día siguiente en UTC.
const NOW = new Date("2026-12-06T16:00:00Z");

describe("todayKey", () => {
  it("usa el día del negocio, no el de UTC", () => {
    expect(todayKey(NOW)).toBe("2026-12-06");
    expect(todayKey(new Date("2026-12-07T03:00:00Z"))).toBe("2026-12-06");
  });
});

describe("findActiveLocalSale", () => {
  it("pide la fila de hoy que no ha terminado y la devuelve limpia", async () => {
    const { db, calls } = fakeDb({ data: { day: "2026-12-06", place: " Plaza " }, error: null });
    await expect(findActiveLocalSale(db, NOW)).resolves.toEqual({ day: "2026-12-06", place: "Plaza", city: "" });
    expect(calls).toMatchObject({ table: "local_sale_days", eq: ["day", "2026-12-06"], is: ["ended_at", null] });
  });

  it("sin fila, null", async () => {
    await expect(findActiveLocalSale(fakeDb({ data: null, error: null }).db, NOW)).resolves.toBeNull();
  });

  it("si la consulta falla, lanza (quien llama decide qué hacer)", async () => {
    await expect(findActiveLocalSale(fakeDb({ data: null, error: { message: "boom" } }).db, NOW)).rejects.toThrow("boom");
  });
});

describe("tolerancia a que falte la columna city (SQL de zonas sin correr)", () => {
  it("findActiveLocalSale reintenta sin city y la venta sigue funcionando", async () => {
    const asked: string[] = [];
    const db: LocalSaleReader = {
      from: () => ({
        select: (columns) => {
          asked.push(columns);
          const result = columns.includes("city")
            ? { data: null, error: { message: 'column "city" does not exist' } }
            : { data: { day: "2026-12-06", place: "Plaza" }, error: null };
          return { eq: () => ({ is: () => ({ maybeSingle: async () => result }) }) };
        },
      }),
    };
    await expect(findActiveLocalSale(db, NOW)).resolves.toEqual({ day: "2026-12-06", place: "Plaza", city: "" });
    expect(asked).toEqual(["day, place, city, ends_at", "day, place, city", "day, place"]);
  });

  it("lee la zona cuando la columna existe", async () => {
    const { db } = fakeDb({ data: { day: "2026-12-06", place: "Plaza", city: "Guadalupe, Zac." }, error: null });
    await expect(findActiveLocalSale(db, NOW)).resolves.toMatchObject({ city: "Guadalupe, Zac." });
  });

  it("readLocalSaleStatus (panel y caja) también reintenta sin city", async () => {
    const asked: string[] = [];
    const db: LocalSaleStaffReader = {
      from: () => ({
        select: (columns) => {
          asked.push(columns);
          const result = columns.includes("city")
            ? { data: null, error: { message: "no column" } }
            : { data: [{ day: "2026-12-06", place: "Plaza", started_at: "2026-12-06T16:00:00Z", ended_at: null }], error: null };
          return { eq: () => ({ limit: async () => result }) };
        },
      }),
    };
    await expect(readLocalSaleStatus(db, NOW)).resolves.toEqual({
      state: "on",
      place: "Plaza",
      city: "",
      since: "2026-12-06T16:00:00Z",
      endsAt: "",
    });
    expect(asked).toHaveLength(3);
  });

  it("si ambas consultas fallan, el panel avisa que falta el SQL", async () => {
    const db: LocalSaleStaffReader = {
      from: () => ({ select: () => ({ eq: () => ({ limit: async () => ({ data: null, error: { message: "x" } }) }) }) }),
    };
    await expect(readLocalSaleStatus(db, NOW)).resolves.toEqual({ state: "unavailable" });
  });
});

describe("hora final de la venta (columna ends_at)", () => {
  it("la venta local trae su hora final (Postgres la da como HH:MM:SS)", async () => {
    const { db } = fakeDb({ data: { day: "2026-12-06", place: "Plaza", city: "", ends_at: "20:00:00" }, error: null });
    await expect(findActiveLocalSale(db, NOW)).resolves.toEqual({ day: "2026-12-06", place: "Plaza", city: "", endsAt: "20:00" });
  });

  it("sin la columna (falta el SQL de hora final) reintenta sin ella y sigue funcionando", async () => {
    const asked: string[] = [];
    const db: LocalSaleReader = {
      from: () => ({
        select: (columns) => {
          asked.push(columns);
          const result = columns.includes("ends_at")
            ? { data: null, error: { message: 'column "ends_at" does not exist' } }
            : { data: { day: "2026-12-06", place: "Plaza", city: "" }, error: null };
          return { eq: () => ({ is: () => ({ maybeSingle: async () => result }) }) };
        },
      }),
    };
    await expect(findActiveLocalSale(db, NOW)).resolves.toEqual({ day: "2026-12-06", place: "Plaza", city: "" });
    expect(asked).toEqual(["day, place, city, ends_at", "day, place, city"]);
  });

  it("una hora inválida se ignora", async () => {
    const { db } = fakeDb({ data: { day: "2026-12-06", place: "", ends_at: "25:99" }, error: null });
    expect((await findActiveLocalSale(db, NOW))?.endsAt).toBeUndefined();
  });

  it("el panel y la caja ven la hora final de la venta activa", async () => {
    const db: LocalSaleStaffReader = {
      from: () => ({
        select: () => ({
          eq: () => ({
            limit: async () => ({
              data: [{ day: "2026-12-06", place: "Plaza", city: "", ends_at: "20:30:00", started_at: "2026-12-06T16:00:00Z", ended_at: null }],
              error: null,
            }),
          }),
        }),
      }),
    };
    await expect(readLocalSaleStatus(db, NOW)).resolves.toMatchObject({ state: "on", endsAt: "20:30" });
  });
});
