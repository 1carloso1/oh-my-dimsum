import { describe, expect, it, vi } from "vitest";
import { LOCAL_POINT_ID, OTHER_POINT_ID, deliveryPoints, zonaHoraria } from "@/lib/data/schedule";
import { nowInZone, upcomingDeliveryDates } from "@/lib/deliveryDates";
import { emptyDetails } from "@/lib/orderDetails";
import { createCajaSale, type CajaSaleDeps } from "./createCajaSale";
import { buildWhatsappOrder, isWhatsappRequest, needsLocalSale } from "./whatsapp";

// Martes 1 dic 2026, 10:00 en Zacatecas (16:00 UTC)
const NOW = new Date("2026-12-01T16:00:00Z");
const dates = upcomingDeliveryDates(nowInZone(zonaHoraria, NOW));
const point = deliveryPoints[0];

const details = {
  ...emptyDetails,
  name: "Luis",
  dayKey: dates.find((d) => point.weekdays.includes(d.weekday))!.key,
  pointId: point.id,
  payment: "transferencia" as const,
  note: "Llamar al llegar",
};
const body = (over: Record<string, unknown> = {}) => ({
  kind: "whatsapp",
  lines: [{ id: "gd-6", quantity: 2, split: { dumpling: 3, gyoza: 3 } }, { id: "ex-salsa", quantity: 1 }],
  details,
  ...over,
});

describe("buildWhatsappOrder", () => {
  it("arma el pedido con origen 'whatsapp', precios del menú, entrega y sin efectivo recibido", () => {
    const r = buildWhatsappOrder(body(), NOW);
    if (!r.ok) throw new Error(r.error);
    expect(r.args).toMatchObject({
      p_source: "whatsapp",
      p_payment_method: "transferencia",
      p_customer_name: "Luis",
      p_note: "Llamar al llegar",
      p_delivery_day: details.dayKey,
      p_delivery_point: `${point.label} (${point.city})`,
      p_delivery_is_other: false,
      p_cash_received: null,
    });
    expect(r.total).toBe(r.args.p_items.reduce((s, i) => s + i.price * i.quantity, 0));
    expect(r.info.name).toBe("Luis");
  });

  it("ignora precios que mande el navegador", () => {
    const r = buildWhatsappOrder(body({ lines: [{ id: "gd-6", quantity: 1, price: 1, split: { dumpling: 6 } }], total: 1 }), NOW);
    if (!r.ok) throw new Error(r.error);
    expect(r.total).toBe(125);
  });

  it("rechaza lo mismo que la web: sin nombre, sin día, día que no aplica al punto, sin pago o sin productos", () => {
    const fieldsOf = (d: object) => {
      const r = buildWhatsappOrder(body({ details: { ...details, ...d } }), NOW);
      return r.ok ? null : Object.keys(r.fields ?? {});
    };
    expect(fieldsOf({ name: " " })).toEqual(["name"]);
    expect(fieldsOf({ dayKey: "" })).toEqual(["dayKey"]);
    expect(fieldsOf({ dayKey: "2026-12-01" })).toEqual(["dayKey"]);
    expect(fieldsOf({ payment: "" })).toEqual(["payment"]);
    expect(buildWhatsappOrder(body({ lines: [] }), NOW).ok).toBe(false);
    expect(buildWhatsappOrder(null, NOW).ok).toBe(false);
  });

  it("'otra ubicación' pide el lugar y marca costo extra por confirmar", () => {
    const d = { ...details, pointId: OTHER_POINT_ID, otherPlace: "Calle Hidalgo 12" };
    const ok = buildWhatsappOrder(body({ details: d }), NOW);
    expect(ok.ok && ok.args.p_delivery_is_other).toBe(true);
    expect(ok.ok && ok.args.p_delivery_point).toContain("Calle Hidalgo 12");
    expect(buildWhatsappOrder(body({ details: { ...d, otherPlace: "" } }), NOW).ok).toBe(false);
  });
});

describe("reconocer el pedido de WhatsApp", () => {
  it("solo con kind = 'whatsapp'", () => {
    expect(isWhatsappRequest(body())).toBe(true);
    expect(isWhatsappRequest({ lines: [], payment: "efectivo" })).toBe(false);
    expect(isWhatsappRequest(null)).toBe(false);
  });
  it("consulta la venta local solo si es para hoy o para recoger ahí", () => {
    expect(needsLocalSale(body(), NOW)).toBe(false);
    expect(needsLocalSale(body({ details: { ...details, pointId: LOCAL_POINT_ID } }), NOW)).toBe(true);
    expect(needsLocalSale(body({ details: { ...details, dayKey: "2026-12-01" } }), NOW)).toBe(true);
  });
});

describe("createCajaSale con pedidos de WhatsApp", () => {
  const deps = (over: Partial<CajaSaleDeps> = {}): CajaSaleDeps => ({
    createOrder: vi.fn(async () => ({ id: "abc", number: 12, total: 280 })),
    findLocalSale: vi.fn(async () => null),
    now: () => NOW,
    ...over,
  });

  it("guarda el pedido con origen whatsapp y devuelve cuándo y dónde se entrega", async () => {
    const d = deps();
    const r = await createCajaSale(body(), d);
    expect(r).toMatchObject({ ok: true, number: 12, total: 280, change: null, whatsapp: { name: "Luis" } });
    expect(r.ok && r.whatsapp?.place).toBe(`${point.label} (${point.city})`);
    expect(d.createOrder).toHaveBeenCalledWith(expect.objectContaining({ p_source: "whatsapp", p_cash_received: null }));
    expect(d.findLocalSale).not.toHaveBeenCalled();
  });

  it("si faltan datos de entrega no guarda y avisa qué campos", async () => {
    const d = deps();
    const r = await createCajaSale(body({ details: { ...details, name: "" } }), d);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.fields).toEqual({ name: "Escribe tu nombre" });
    expect(d.createOrder).not.toHaveBeenCalled();
  });

  it("si la base falla responde con un aviso claro y sin detalles internos", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await createCajaSale(body(), deps({ createOrder: vi.fn(async () => { throw new Error("secreto interno"); }) }));
    expect(r).toEqual({ ok: false, error: "No se pudo registrar el pedido. Revisa la conexión e inténtalo de nuevo." });
    spy.mockRestore();
  });

  it("la venta normal de caja sigue funcionando igual", async () => {
    const d = deps({ createOrder: vi.fn(async () => ({ id: "x", number: 3, total: 260 })) });
    const r = await createCajaSale(
      { lines: [{ id: "gd-6", quantity: 2, split: { dumpling: 3, gyoza: 3 } }, { id: "ex-salsa", quantity: 1 }], payment: "efectivo", cashReceived: 300, name: "", note: "" },
      d,
    );
    expect(r).toMatchObject({ ok: true, number: 3, change: 40 });
    expect(r.ok && r.whatsapp).toBeUndefined();
    expect(d.createOrder).toHaveBeenCalledWith(expect.objectContaining({ p_source: "caja" }));
  });
});
