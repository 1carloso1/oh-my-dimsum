import { describe, expect, it, vi } from "vitest";
import { LOCAL_POINT_ID, OTHER_POINT_ID, deliveryPoints, zonaHoraria } from "@/lib/data/schedule";
import { datesForPointId, deliveryDatesFor, nowInZone } from "@/lib/deliveryDates";
import type { LocalSaleDay } from "@/lib/localSale";
import { describeOrderInfo, emptyDetails, sanitizeDetails, validateDetails } from "@/lib/orderDetails";
import { buildServerOrder } from "@/lib/orders/build";
import { createWebOrder, type CreateWebOrderDeps } from "@/lib/orders/createWebOrder";
import type { OrderRequest } from "@/lib/orders/payload";

// Domingo 6 dic 2026, 10:00 en Zacatecas: NO es día de entrega de siempre (jueves y sábados).
const NOW = new Date("2026-12-06T16:00:00Z");
const today = nowInZone(zonaHoraria, NOW);
const sale: LocalSaleDay = { day: "2026-12-06", place: "Bazar Plaza" };
const point = deliveryPoints[0];

describe("deliveryDatesFor", () => {
  it("sin venta local, solo las fechas de siempre", () => {
    const dates = deliveryDatesFor(today, null);
    expect(dates.map((d) => d.key)).toEqual(["2026-12-10", "2026-12-12"]);
    expect(dates.some((d) => d.special)).toBe(false);
  });

  it("con venta local hoy, la fecha de hoy va primero y lleva el lugar", () => {
    const dates = deliveryDatesFor(today, sale);
    expect(dates.map((d) => d.key)).toEqual(["2026-12-06", "2026-12-10", "2026-12-12"]);
    expect(dates[0]).toMatchObject({ label: "Hoy · Domingo 6 dic", special: { place: "Bazar Plaza" } });
  });

  it("la hora final de la venta viaja en la fecha de hoy", () => {
    const dates = deliveryDatesFor(today, { ...sale, endsAt: "20:00" });
    expect(dates[0].special).toEqual({ place: "Bazar Plaza", endsAt: "20:00" });
  });

  it("una venta local de otro día no se ofrece", () => {
    expect(deliveryDatesFor(today, { day: "2026-12-05", place: "" }).some((d) => d.special)).toBe(false);
    expect(deliveryDatesFor(today, { day: "2026-12-07", place: "" }).some((d) => d.special)).toBe(false);
  });
});

describe("datesForPointId", () => {
  const dates = deliveryDatesFor(today, sale);

  it("recoger en la venta local ofrece solo hoy", () => {
    expect(datesForPointId(dates, LOCAL_POINT_ID).map((d) => d.key)).toEqual(["2026-12-06"]);
  });

  it("un punto fijo ofrece hoy (aunque no sea su día) y sus días de siempre", () => {
    expect(datesForPointId(dates, point.id).map((d) => d.key)).toEqual(["2026-12-06", "2026-12-10", "2026-12-12"]);
  });

  it("otra ubicación no ofrece hoy", () => {
    expect(datesForPointId(dates, OTHER_POINT_ID).map((d) => d.key)).toEqual(["2026-12-10", "2026-12-12"]);
  });

  it("sin elegir punto se ofrecen todas", () => {
    expect(datesForPointId(dates, "")).toHaveLength(3);
  });
});

describe("validateDetails con venta local", () => {
  const dates = deliveryDatesFor(today, sale);
  const base = { ...emptyDetails, name: "Ana", payment: "efectivo" as const };

  it("recoger en la venta local para hoy es válido", () => {
    expect(validateDetails({ ...base, pointId: LOCAL_POINT_ID, dayKey: "2026-12-06" }, dates)).toEqual({});
  });

  it("un punto fijo para hoy es válido", () => {
    expect(validateDetails({ ...base, pointId: point.id, dayKey: "2026-12-06" }, dates)).toEqual({});
  });

  it("recoger en la venta local no vale otro día ni cuando no hay venta local", () => {
    expect(validateDetails({ ...base, pointId: LOCAL_POINT_ID, dayKey: "2026-12-10" }, dates).dayKey).toBeDefined();
    const noSale = deliveryDatesFor(today, null);
    expect(validateDetails({ ...base, pointId: LOCAL_POINT_ID, dayKey: "2026-12-10" }, noSale).pointId).toBeDefined();
  });

  it("hoy no vale para otra ubicación", () => {
    expect(
      validateDetails({ ...base, pointId: OTHER_POINT_ID, otherPlace: "Calle Hidalgo 12", dayKey: "2026-12-06" }, dates).dayKey,
    ).toBeDefined();
  });

  it("al terminar la venta local, hoy deja de valer", () => {
    expect(validateDetails({ ...base, pointId: point.id, dayKey: "2026-12-06" }, deliveryDatesFor(today, null)).dayKey).toBeDefined();
  });
});

describe("describeOrderInfo con venta local", () => {
  const dates = deliveryDatesFor(today, sale);
  const base = { ...emptyDetails, name: "Ana", payment: "transferencia" as const, dayKey: "2026-12-06" };

  it("recoger en la venta: lugar con el nombre y horario por confirmar", () => {
    const info = describeOrderInfo({ ...base, pointId: LOCAL_POINT_ID }, dates)!;
    expect(info.delivery).toBe("Hoy · Domingo 6 dic (horario por confirmar)");
    expect(info.place).toBe("Recoger en la venta local: Bazar Plaza");
    expect(info.placeShort).toBe("Recoger en la venta local: Bazar Plaza");
    expect(info.extraCost).toBe(false);
  });

  it("sin nombre de lugar, solo la opción", () => {
    const info = describeOrderInfo({ ...base, pointId: LOCAL_POINT_ID }, deliveryDatesFor(today, { ...sale, place: "" }))!;
    expect(info.place).toBe("Recoger en la venta local");
  });

  it("punto fijo hoy: se entrega ahí, pero sin el horario de siempre", () => {
    const info = describeOrderInfo({ ...base, pointId: point.id }, dates)!;
    expect(info.delivery).toBe("Hoy · Domingo 6 dic (horario por confirmar)");
    expect(info.place).toBe(`${point.label} (${point.city})`);
  });

  it("un punto fijo en su día de siempre conserva su horario", () => {
    const info = describeOrderInfo({ ...base, pointId: point.id, dayKey: "2026-12-10" }, dates)!;
    expect(info.delivery).toBe(`Jueves 10 dic, ${point.hours}`);
  });
});

describe("sanitizeDetails", () => {
  it("acepta la opción de recoger en la venta local", () => {
    expect(sanitizeDetails({ pointId: LOCAL_POINT_ID }).pointId).toBe(LOCAL_POINT_ID);
  });
});

describe("buildServerOrder con venta local", () => {
  const request = (over: Partial<OrderRequest["details"]> = {}): OrderRequest => ({
    lines: [{ id: "ex-salsa", quantity: 1 }],
    details: { ...emptyDetails, name: "Ana", payment: "efectivo", pointId: LOCAL_POINT_ID, dayKey: "2026-12-06", ...over },
  });

  it("acepta un pedido para hoy si la venta local está activa", () => {
    const r = buildServerOrder(request(), NOW, undefined, sale);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.args.p_delivery_day).toBe("2026-12-06");
      expect(r.args.p_delivery_point).toBe("Recoger en la venta local: Bazar Plaza");
      expect(r.args.p_delivery_is_other).toBe(false);
    }
  });

  it("lo rechaza si no hay venta local o es de otro día", () => {
    expect(buildServerOrder(request(), NOW).ok).toBe(false);
    expect(buildServerOrder(request(), NOW, undefined, { day: "2026-12-05", place: "" }).ok).toBe(false);
  });

  it("un punto fijo para hoy solo con venta local activa", () => {
    expect(buildServerOrder(request({ pointId: point.id }), NOW, undefined, sale).ok).toBe(true);
    expect(buildServerOrder(request({ pointId: point.id }), NOW).ok).toBe(false);
  });
});

describe("createWebOrder con venta local", () => {
  const body = (details: Partial<OrderRequest["details"]>) =>
    JSON.stringify({
      lines: [{ id: "ex-salsa", quantity: 1 }],
      details: { ...emptyDetails, name: "Ana", payment: "efectivo", ...details },
    });
  const deps = (findLocalSale?: CreateWebOrderDeps["findLocalSale"]): CreateWebOrderDeps => ({
    now: () => NOW,
    findUnavailable: vi.fn(async () => []),
    createOrder: vi.fn(async () => ({ number: 7, date: "2026-12-06", total: 20 })),
    findLocalSale,
  });

  it("guarda un pedido para hoy cuando la venta local está activa", async () => {
    const d = deps(vi.fn(async () => sale));
    const r = await createWebOrder(body({ pointId: LOCAL_POINT_ID, dayKey: "2026-12-06" }), d);
    expect(r.status).toBe(200);
    expect(d.createOrder).toHaveBeenCalledTimes(1);
  });

  it("rechaza (sin tocar la base) si la venta local ya terminó", async () => {
    const d = deps(vi.fn(async () => null));
    const r = await createWebOrder(body({ pointId: LOCAL_POINT_ID, dayKey: "2026-12-06" }), d);
    expect(r.status).toBe(400);
    expect(d.createOrder).not.toHaveBeenCalled();
  });

  it("si no se puede consultar, se trata como apagada y se rechaza el pedido para hoy", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const d = deps(vi.fn(async () => Promise.reject(new Error("db caída"))));
    const r = await createWebOrder(body({ pointId: LOCAL_POINT_ID, dayKey: "2026-12-06" }), d);
    expect(r.status).toBe(400);
    expect(d.createOrder).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it("no consulta la venta local en un pedido normal", async () => {
    const find = vi.fn(async () => sale);
    const d = deps(find);
    const r = await createWebOrder(body({ pointId: point.id, dayKey: "2026-12-10" }), d);
    expect(r.status).toBe(200);
    expect(find).not.toHaveBeenCalled();
  });
});

describe("describeOrderInfo con hora final de la venta", () => {
  const withEnd = deliveryDatesFor(today, { ...sale, endsAt: "20:00" });
  const base = { ...emptyDetails, name: "Ana", payment: "efectivo" as const, dayKey: "2026-12-06" };

  it("recoger en la venta dice hasta qué hora", () => {
    expect(describeOrderInfo({ ...base, pointId: LOCAL_POINT_ID }, withEnd)!.delivery).toBe("Hoy · Domingo 6 dic, hasta las 8:00 pm");
  });

  it("en un punto de entrega dice después de qué hora (y que se confirma)", () => {
    expect(describeOrderInfo({ ...base, pointId: point.id }, withEnd)!.delivery).toBe(
      "Hoy · Domingo 6 dic, después de las 8:00 pm (horario por confirmar)",
    );
  });

  it("sin hora final sigue diciendo 'horario por confirmar'", () => {
    const sin = deliveryDatesFor(today, sale);
    expect(describeOrderInfo({ ...base, pointId: LOCAL_POINT_ID }, sin)!.delivery).toBe("Hoy · Domingo 6 dic (horario por confirmar)");
  });

  it("un día de siempre no cambia aunque haya hora final", () => {
    const d = describeOrderInfo({ ...base, dayKey: "2026-12-10", pointId: point.id }, withEnd)!;
    expect(d.delivery).toBe(`Jueves 10 dic, ${point.hours}`);
  });
});
