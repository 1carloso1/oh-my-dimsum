import { describe, expect, it, vi } from "vitest";
import { buildCajaOrder, parseCajaRequest, type CajaRequest } from "@/lib/orders/caja";
import { createCajaSale } from "@/lib/orders/createCajaSale";
import { parseOrderPatch } from "@/lib/orders/orderPatch";
import type { OrderRow } from "@/lib/panel/orders";
import { cashShortcuts, changeFor, parsePesos } from "./money";
import { dateKey, sortActiveSales, summarizeSales } from "./sales";
import { timerState } from "./timer";

const sale = (over: Partial<CajaRequest> = {}): CajaRequest => ({
  lines: [
    { id: "gd-6", quantity: 2, split: { dumpling: 3, gyoza: 3 } },
    { id: "ex-salsa", quantity: 1 },
  ],
  payment: "efectivo",
  cashReceived: 300,
  name: "",
  note: "",
  ...over,
});

describe("dinero", () => {
  it("parsePesos acepta montos simples y rechaza lo demás", () => {
    expect(parsePesos("200")).toBe(200);
    expect(parsePesos(" $1,250 ")).toBe(1250);
    expect(parsePesos("")).toBeNull();
    expect(parsePesos("12.5")).toBeNull();
    expect(parsePesos("-5")).toBeNull();
    expect(parsePesos("abc")).toBeNull();
    expect(parsePesos("9999999")).toBeNull();
  });
  it("changeFor devuelve el cambio o null si no alcanza", () => {
    expect(changeFor(260, 300)).toBe(40);
    expect(changeFor(260, 260)).toBe(0);
    expect(changeFor(260, 200)).toBeNull();
    expect(changeFor(260, null)).toBeNull();
  });
  it("cashShortcuts ofrece los billetes más cercanos que alcanzan", () => {
    expect(cashShortcuts(125)).toEqual([200, 500, 1000]);
    expect(cashShortcuts(200)).toEqual([500, 1000]);
    expect(cashShortcuts(2500)).toEqual([]);
    expect(cashShortcuts(30, [20, 50, 100, 200], 2)).toEqual([50, 100]);
  });
});

describe("parseCajaRequest", () => {
  it("acepta una venta bien formada y limpia los textos", () => {
    const r = parseCajaRequest({ ...sale(), name: "  Ana   López ", note: "x".repeat(500) });
    expect(r.ok && r.value.name).toBe("Ana López");
    expect(r.ok && r.value.note.length).toBe(300);
  });
  it.each([
    ["sin forma de pago", { ...sale(), payment: "tarjeta" }],
    ["efectivo negativo", { ...sale(), cashReceived: -1 }],
    ["efectivo decimal", { ...sale(), cashReceived: 10.5 }],
    ["efectivo texto", { ...sale(), cashReceived: "100" }],
    ["sin líneas", { ...sale(), lines: [] }],
    ["no es objeto", null],
  ])("rechaza: %s", (_n, body) => {
    expect(parseCajaRequest(body).ok).toBe(false);
  });
});

describe("buildCajaOrder", () => {
  it("usa precios del menú, calcula cambio y arma los argumentos de create_order", () => {
    const r = buildCajaOrder(sale());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.total).toBe(260);
    expect(r.change).toBe(40);
    expect(r.args).toMatchObject({
      p_source: "caja",
      p_payment_method: "efectivo",
      p_delivery_day: null,
      p_delivery_point: null,
      p_delivery_is_other: false,
      p_cash_received: 300,
      p_note: null,
    });
  });
  it("efectivo sin capturar queda sin cambio; transferencia ignora el efectivo", () => {
    const blank = buildCajaOrder(sale({ cashReceived: null }));
    expect(blank.ok && blank.change).toBeNull();
    const tr = buildCajaOrder(sale({ payment: "transferencia", cashReceived: 500 }));
    expect(tr.ok && tr.args.p_cash_received).toBeNull();
  });
  it("rechaza efectivo que no alcanza, productos inventados y repartos inválidos", () => {
    expect(buildCajaOrder(sale({ cashReceived: 100 })).ok).toBe(false);
    expect(buildCajaOrder(sale({ lines: [{ id: "nada", quantity: 1 }] })).ok).toBe(false);
    expect(buildCajaOrder(sale({ lines: [{ id: "gd-6", quantity: 1, split: { dumpling: 2, gyoza: 2 } }] })).ok).toBe(
      false,
    );
  });
});

describe("createCajaSale", () => {
  it("guarda y devuelve folio, total del servidor y cambio", async () => {
    const createOrder = vi.fn(async () => ({ id: "uuid", number: 9, total: 260 }));
    const r = await createCajaSale(sale(), { createOrder });
    expect(r).toEqual({ ok: true, id: "uuid", number: 9, total: 260, change: 40 });
    expect(createOrder).toHaveBeenCalledTimes(1);
  });
  it("no toca la base con una venta inválida y no filtra errores internos", async () => {
    const createOrder = vi.fn(async () => ({ id: "x", number: 1, total: 1 }));
    expect((await createCajaSale({ lines: [] }, { createOrder })).ok).toBe(false);
    expect(createOrder).not.toHaveBeenCalled();
    vi.spyOn(console, "error").mockImplementation(() => {});
    const failing = await createCajaSale(sale(), {
      createOrder: async () => {
        throw new Error("password authentication failed");
      },
    });
    expect(failing.ok).toBe(false);
    expect(JSON.stringify(failing)).not.toContain("password");
  });
});

describe("parseOrderPatch", () => {
  it("acepta estado y pago válidos y rechaza lo demás", () => {
    expect(parseOrderPatch({ status: "cancelada" })).toEqual({ ok: true, value: { status: "cancelada" } });
    expect(parseOrderPatch({ paymentStatus: "confirmado" })).toEqual({
      ok: true,
      value: { payment_status: "confirmado" },
    });
    expect(parseOrderPatch({ status: "borrada" }).ok).toBe(false);
    expect(parseOrderPatch({ paymentStatus: "x" }).ok).toBe(false);
    expect(parseOrderPatch({}).ok).toBe(false);
    expect(parseOrderPatch(null).ok).toBe(false);
  });
  it("ignora columnas que no se pueden cambiar (total, folio…)", () => {
    expect(parseOrderPatch({ status: "lista", total: 0, number: 99 })).toEqual({
      ok: true,
      value: { status: "lista" },
    });
  });
});

describe("summarizeSales y dateKey", () => {
  const o = (over: Partial<OrderRow>): OrderRow => ({
    id: "i",
    number: 1,
    orderDate: "2026-12-03",
    source: "caja",
    status: "nueva",
    paymentMethod: "efectivo",
    paymentStatus: "pendiente",
    total: 100,
    customerName: "",
    note: "",
    deliveryDay: null,
    deliveryPoint: "",
    deliveryIsOther: false,
    createdAt: "2026-12-03T18:00:00Z",
    items: [],
    ...over,
  });
  it("separa efectivo, transferencia confirmada y por confirmar, sin contar canceladas", () => {
    const s = summarizeSales([
      o({ total: 100 }),
      o({ total: 50, paymentMethod: "transferencia", paymentStatus: "confirmado" }),
      o({ total: 70, paymentMethod: "transferencia" }),
      o({ total: 999, status: "cancelada" }),
    ]);
    expect(s).toEqual({ count: 3, total: 220, cash: 100, transferConfirmed: 50, transferPending: 70 });
  });
  it("sortActiveSales pone primero las locales y luego las de la página, la más antigua arriba", () => {
    const sorted = sortActiveSales([
      o({ id: "w1", source: "web", createdAt: "2026-12-03T10:00:00Z" }),
      o({ id: "l2", createdAt: "2026-12-03T12:00:00Z" }),
      o({ id: "l1", createdAt: "2026-12-03T11:00:00Z" }),
      o({ id: "w0", source: "web", createdAt: "2026-12-03T09:00:00Z" }),
    ]);
    expect(sorted.map((x) => x.id)).toEqual(["l1", "l2", "w0", "w1"]);
  });
  it("dateKey da AAAA-MM-DD", () => {
    expect(dateKey(new Date(2026, 11, 3))).toBe("2026-12-03");
  });
});

describe("timerState", () => {
  const start = "2026-12-03T18:00:00Z";
  const at = (min: number) => new Date(start).getTime() + min * 60_000;
  it("verde al inicio, naranja en los últimos 5 minutos y rojo al agotarse", () => {
    expect(timerState(start, at(0))).toMatchObject({ level: "ok", fraction: 1, label: "15:00" });
    expect(timerState(start, at(9.5))).toMatchObject({ level: "ok", label: "5:30" });
    expect(timerState(start, at(10))).toMatchObject({ level: "warn", label: "5:00" });
    expect(timerState(start, at(14.99))?.level).toBe("warn");
    expect(timerState(start, at(15))).toMatchObject({ level: "late", fraction: 0, label: "+0:00" });
    expect(timerState(start, at(17.5))).toMatchObject({ level: "late", fraction: 0, label: "+2:30" });
  });
  it("la barra baja de 1 a 0 y no se sale de ese rango", () => {
    expect(timerState(start, at(7.5))?.fraction).toBeCloseTo(0.5);
    expect(timerState(start, at(-3))?.fraction).toBe(1);
  });
  it("hora inválida no rompe nada", () => {
    expect(timerState("basura", Date.now())).toBeNull();
  });
});
