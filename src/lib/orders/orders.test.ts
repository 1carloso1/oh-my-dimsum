import { describe, expect, it, vi } from "vitest";
import { menu } from "@/lib/data/menu";
import { OTHER_POINT_ID, deliveryPoints, zonaHoraria } from "@/lib/data/schedule";
import { nowInZone, upcomingDeliveryDates } from "@/lib/deliveryDates";
import { emptyDetails } from "@/lib/orderDetails";
import { buildServerOrder } from "./build";
import { createWebOrder, type CreateWebOrderDeps } from "./createWebOrder";
import { orderLimits } from "./limits";
import { parseOrderRequest, type OrderRequest } from "./payload";
import { createRateLimiter } from "./rateLimit";

// Martes 1 dic 2026, 10:00 en Zacatecas (16:00 UTC)
const NOW = new Date("2026-12-01T16:00:00Z");
const dates = upcomingDeliveryDates(nowInZone(zonaHoraria, NOW));
const point = deliveryPoints[0];

const details = {
  ...emptyDetails,
  name: "Ana",
  dayKey: dates.find((d) => point.weekdays.includes(d.weekday))!.key,
  pointId: point.id,
  payment: "efectivo" as const,
};
const request = (over: Partial<OrderRequest> = {}): OrderRequest => ({
  lines: [{ id: "gd-6", quantity: 2, split: { dumpling: 3, gyoza: 3 } }, { id: "ex-salsa", quantity: 1 }],
  details,
  ...over,
});

describe("nowInZone", () => {
  it("usa el día del negocio aunque en UTC ya sea el siguiente", () => {
    // 3 dic 21:00 en Zacatecas = 4 dic 03:00 UTC
    const d = nowInZone("America/Mexico_City", new Date("2026-12-04T03:00:00Z"));
    expect([d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours()]).toEqual([2026, 12, 3, 21]);
  });
});

describe("parseOrderRequest", () => {
  it("acepta un pedido bien formado", () => {
    expect(parseOrderRequest(request()).ok).toBe(true);
  });
  it.each([
    ["no es objeto", null],
    ["sin líneas", { lines: [], details }],
    ["demasiadas líneas", { lines: Array.from({ length: orderLimits.maxLines + 1 }, () => ({ id: "ex-salsa", quantity: 1 })), details }],
    ["cantidad 0", { lines: [{ id: "ex-salsa", quantity: 0 }], details }],
    ["cantidad decimal", { lines: [{ id: "ex-salsa", quantity: 1.5 }], details }],
    ["cantidad enorme", { lines: [{ id: "ex-salsa", quantity: 1000 }], details }],
    ["id no texto", { lines: [{ id: 5, quantity: 1 }], details }],
    ["reparto negativo", { lines: [{ id: "gd-6", quantity: 1, split: { dumpling: -1, gyoza: 7 } }], details }],
  ])("rechaza: %s", (_n, body) => {
    expect(parseOrderRequest(body).ok).toBe(false);
  });
  it("ignora campos de precio que mande el navegador", () => {
    const r = parseOrderRequest({ lines: [{ id: "gd-6", quantity: 1, price: 1, split: { dumpling: 6 } }], total: 1, details });
    expect(r.ok && JSON.stringify(r.value)).not.toContain("price");
  });
});

describe("buildServerOrder", () => {
  it("toma nombres y precios del menú y calcula el total", () => {
    const r = buildServerOrder(request(), NOW);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.total).toBe(2 * 125 + 10);
    expect(r.args.p_items[0]).toEqual({ id: "gd-6", name: "Plato de 6 piezas", price: 125, quantity: 2, split: { dumpling: 3, gyoza: 3 } });
    expect(r.args).toMatchObject({
      p_source: "web", p_payment_method: "efectivo", p_customer_name: "Ana", p_note: null,
      p_delivery_day: details.dayKey, p_delivery_is_other: false, p_cash_received: null,
    });
    expect(r.args.p_delivery_point).toBe(`${point.label} (${point.city})`);
  });

  it("une líneas repetidas y respeta el tope por producto", () => {
    const two = buildServerOrder(request({ lines: [{ id: "ex-salsa", quantity: 2 }, { id: "ex-salsa", quantity: 3 }] }), NOW);
    expect(two.ok && two.args.p_items).toEqual([{ id: "ex-salsa", name: "Porción extra de salsa", price: 10, quantity: 5 }]);
    expect(buildServerOrder(request({ lines: [{ id: "ex-salsa", quantity: 60 }, { id: "ex-salsa", quantity: 60 }] }), NOW).ok).toBe(false);
  });

  it("rechaza productos que no existen, repartos que no suman y repartos en productos sin piezas", () => {
    expect(buildServerOrder(request({ lines: [{ id: "no-existe", quantity: 1 }] }), NOW).ok).toBe(false);
    expect(buildServerOrder(request({ lines: [{ id: "gd-6", quantity: 1, split: { dumpling: 3, gyoza: 2 } }] }), NOW).ok).toBe(false);
    expect(buildServerOrder(request({ lines: [{ id: "gd-6", quantity: 1 }] }), NOW).ok).toBe(false);
    expect(buildServerOrder(request({ lines: [{ id: "co-10", quantity: 1, split: { dumpling: 10 } }] }), NOW).ok).toBe(false);
  });

  it("rechaza un día de entrega que ya no está vigente", () => {
    const r = buildServerOrder(request({ details: { ...details, dayKey: "2020-01-02" } }), NOW);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.fields?.dayKey).toBeTruthy();
  });

  it("'otra ubicación' se guarda marcada y con el lugar (sin la aclaración) en 200 caracteres o menos", () => {
    const r = buildServerOrder(
      request({ details: { ...details, pointId: OTHER_POINT_ID, otherPlace: "x".repeat(300).slice(0, 120), note: "n".repeat(300) } }),
      NOW,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.args.p_delivery_is_other).toBe(true);
    expect(r.args.p_delivery_point.startsWith("Otra ubicación: ")).toBe(true);
    expect(r.args.p_delivery_point.length).toBeLessThanOrEqual(200);
  });

  it("todo el menú es pedible con las reglas del servidor", () => {
    for (const item of menu.flatMap((c) => c.items)) {
      const split = item.pieces ? { dumpling: item.pieces } : undefined;
      const r = buildServerOrder(request({ lines: [{ id: item.id, quantity: 1, ...(split ? { split } : {}) }] }), NOW);
      expect(r.ok, item.id).toBe(true);
    }
  });
});

describe("createRateLimiter", () => {
  it("bloquea al pasar el máximo y libera al terminar la ventana", () => {
    let t = 0;
    const l = createRateLimiter(2, 1000, () => t);
    expect(l.check("a").allowed).toBe(true);
    expect(l.check("a").allowed).toBe(true);
    const blocked = l.check("a");
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBe(1);
    expect(l.check("b").allowed).toBe(true);
    t = 1001;
    expect(l.check("a").allowed).toBe(true);
  });
});

describe("createWebOrder", () => {
  const deps = (over: Partial<CreateWebOrderDeps> = {}): CreateWebOrderDeps => ({
    now: () => NOW,
    findUnavailable: vi.fn(async () => []),
    createOrder: vi.fn(async () => ({ number: 7, date: "2026-12-01", total: 260 })),
    ...over,
  });
  const body = (over: Partial<OrderRequest> = {}) => JSON.stringify(request(over));

  it("guarda el pedido y devuelve el folio", async () => {
    const d = deps();
    const r = await createWebOrder(body(), d);
    expect(r).toEqual({ status: 200, body: { ok: true, number: 7, date: "2026-12-01", total: 260 } });
    expect(d.createOrder).toHaveBeenCalledTimes(1);
  });

  it("avisa al personal cuando el pedido quedó guardado, con folio, nombre, total, día y lugar", async () => {
    const onCreated = vi.fn();
    const r = await createWebOrder(body(), deps({ onCreated }));
    expect(r.status).toBe(200);
    expect(onCreated).toHaveBeenCalledTimes(1);
    expect(onCreated.mock.calls[0][0]).toMatchObject({
      number: 7,
      total: 260,
      name: request().details.name.trim(),
      deliveryDay: request().details.dayKey,
    });
    expect(onCreated.mock.calls[0][0].place).toBeTruthy();
  });

  it("no avisa si el pedido no se guardó, y si el aviso falla el cliente recibe su folio igual", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const onCreated = vi.fn();
    await createWebOrder(body({ lines: [] }), deps({ onCreated }));
    await createWebOrder(body(), deps({ onCreated, findUnavailable: async () => ["ex-salsa"] }));
    expect(onCreated).not.toHaveBeenCalled();
    const r = await createWebOrder(body(), deps({ onCreated: () => { throw new Error("push caído"); } }));
    expect(r).toEqual({ status: 200, body: { ok: true, number: 7, date: "2026-12-01", total: 260 } });
  });

  it("no toca la base si el pedido es inválido", async () => {
    const d = deps();
    expect((await createWebOrder("{no es json", d)).status).toBe(400);
    expect((await createWebOrder(body({ lines: [] }), d)).status).toBe(400);
    expect((await createWebOrder("x".repeat(orderLimits.maxBodyChars + 1), d)).status).toBe(413);
    expect(d.createOrder).not.toHaveBeenCalled();
  });

  it("409 con los nombres de lo que está agotado", async () => {
    const d = deps({ findUnavailable: async () => ["ex-salsa"] });
    const r = await createWebOrder(body(), d);
    expect(r.status).toBe(409);
    expect(!r.body.ok && r.body.message).toContain("Porción extra de salsa");
    expect(d.createOrder).not.toHaveBeenCalled();
  });

  it("502 genérico si falla la base (sin filtrar el error interno)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await createWebOrder(body(), deps({ createOrder: async () => { throw new Error("password authentication failed"); } }));
    expect(r.status).toBe(502);
    expect(JSON.stringify(r.body)).not.toContain("password");
  });

  it("502 si no se puede consultar la disponibilidad", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const d = deps({ findUnavailable: async () => { throw new Error("boom"); } });
    expect((await createWebOrder(body(), d)).status).toBe(502);
    expect(d.createOrder).not.toHaveBeenCalled();
  });
});
