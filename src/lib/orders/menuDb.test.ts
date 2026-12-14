import { describe, expect, it, vi } from "vitest";
import { deliveryPoints, zonaHoraria } from "@/lib/data/schedule";
import { nowInZone, upcomingDeliveryDates } from "@/lib/deliveryDates";
import { emptyDetails } from "@/lib/orderDetails";
import { buildLiveMenu, liveItems } from "@/lib/menu/build";
import { codeMenuRows } from "@/lib/menu/fallback";
import type { CreateOrderArgs } from "./build";
import { createCajaSale, soldOutError } from "./createCajaSale";
import { createWebOrder } from "./createWebOrder";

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

/** Menú de la base con un cambio de precio, un agotado y un oculto. */
function menuWith() {
  const r = structuredClone(codeMenuRows());
  r.items.find((i) => i.id === "rp-3")!.price = 95; // sube de $90 a $95
  r.items.find((i) => i.id === "ex-salsa")!.status = "agotado";
  r.items.find((i) => i.id === "ex-arroz")!.status = "oculto";
  return buildLiveMenu(r, "2026-12-01");
}

const webDeps = (menu = menuWith()) => ({
  now: () => NOW,
  items: liveItems(menu),
  findUnavailable: async (ids: string[]) => ids.filter((id) => menu.soldOutIds.includes(id)),
  createOrder: vi.fn(async (_args: CreateOrderArgs) => ({ number: 1, date: "2026-12-01", total: 0 })),
});
const body = (lines: { id: string; quantity: number }[]) => JSON.stringify({ lines, details });

describe("pedido web con el menú de la base", () => {
  it("cobra el precio de la base, no el del código", async () => {
    const d = webDeps();
    const r = await createWebOrder(body([{ id: "rp-3", quantity: 2 }]), d);
    expect(r.status).toBe(200);
    const args = d.createOrder.mock.calls[0][0];
    expect(args.p_items[0].price).toBe(95);
  });

  it("rechaza (409) lo agotado y dice cuál es", async () => {
    const d = webDeps();
    const r = await createWebOrder(body([{ id: "rp-3", quantity: 1 }, { id: "ex-salsa", quantity: 1 }]), d);
    expect(r.status).toBe(409);
    expect(!r.body.ok && r.body.message).toContain("Porción extra de salsa");
    expect(d.createOrder).not.toHaveBeenCalled();
  });

  it("rechaza (400) lo oculto como si ya no estuviera en el menú", async () => {
    const d = webDeps();
    const r = await createWebOrder(body([{ id: "ex-arroz", quantity: 1 }]), d);
    expect(r.status).toBe(400);
    expect(!r.body.ok && r.body.message).toMatch(/ya no está en el menú/);
    expect(d.createOrder).not.toHaveBeenCalled();
  });

  it("un producto nuevo de la base se puede pedir", async () => {
    const r = structuredClone(codeMenuRows());
    r.items.push({ id: "ex-nuevo", category_id: "extras", name: "Extra nuevo", description: "", price: 15, pieces: null, position: 50, status: "disponible", sold_out_until: null });
    const d = webDeps(buildLiveMenu(r, "2026-12-01"));
    expect((await createWebOrder(body([{ id: "ex-nuevo", quantity: 1 }]), d)).status).toBe(200);
  });
});

describe("caja con el menú de la base", () => {
  const menu = menuWith();
  const deps = () => ({
    items: liveItems(menu),
    soldOutIds: menu.soldOutIds,
    createOrder: vi.fn(async (_args: CreateOrderArgs) => ({ id: "x", number: 1, total: 95 })),
  });
  const sale = (lines: { id: string; quantity: number }[]) => ({ lines, payment: "efectivo", cashReceived: 500, name: "", note: "" });

  it("vende al precio de la base", async () => {
    const d = deps();
    const r = await createCajaSale(sale([{ id: "rp-3", quantity: 1 }]), d);
    expect(r.ok).toBe(true);
    expect(d.createOrder.mock.calls[0][0].p_items[0].price).toBe(95);
  });

  it("no vende lo agotado", async () => {
    const d = deps();
    const r = await createCajaSale(sale([{ id: "ex-salsa", quantity: 1 }]), d);
    expect(r).toEqual({ ok: false, error: expect.stringContaining("Agotado: Porción extra de salsa") });
    expect(d.createOrder).not.toHaveBeenCalled();
  });

  it("no vende lo oculto", async () => {
    const d = deps();
    const r = await createCajaSale(sale([{ id: "ex-arroz", quantity: 1 }]), d);
    expect(r.ok).toBe(false);
    expect(d.createOrder).not.toHaveBeenCalled();
  });

  it("un pedido de WhatsApp sin agotados sí se registra, con precios de la base", async () => {
    const d = deps();
    const r = await createCajaSale({ kind: "whatsapp", lines: [{ id: "rp-3", quantity: 1 }], details }, { ...d, now: () => NOW });
    expect(r.ok).toBe(true);
    expect(d.createOrder.mock.calls[0][0].p_items[0].price).toBe(95);
  });

  it("tampoco un pedido de WhatsApp con algo agotado", async () => {
    const d = deps();
    const wa = { kind: "whatsapp", lines: [{ id: "ex-salsa", quantity: 1 }], details };
    const r = await createCajaSale(wa, { ...d, now: () => NOW });
    expect(r).toEqual({ ok: false, error: expect.stringContaining("Agotado: Porción extra de salsa") });
    expect(d.createOrder).not.toHaveBeenCalled();
  });
});

describe("soldOutError", () => {
  it("null si nada está agotado; lista sin repetir si sí", () => {
    expect(soldOutError([{ id: "a", name: "A" }], [])).toBeNull();
    expect(soldOutError([{ id: "a", name: "A" }])).toBeNull();
    expect(soldOutError([{ id: "a", name: "A" }, { id: "a", name: "A" }, { id: "b", name: "B" }], ["a", "b"])).toBe("Agotado: A, B. Quítalo de la venta para continuar.");
  });
});
