import { describe, expect, it, vi } from "vitest";
import { deliveryPoints, zonaHoraria } from "@/lib/data/schedule";
import { nowInZone, upcomingDeliveryDates } from "@/lib/deliveryDates";
import { emptyDetails } from "@/lib/orderDetails";
import { buildLiveMenu, liveItems } from "@/lib/menu/build";
import { codeMenuRows } from "@/lib/menu/fallback";
import type { LiveMenu } from "@/lib/menu/types";
import { describeNamedFillings, fillingTypes, asksFilling } from "@/lib/fillings";
import { describeSplit, lineKey } from "@/lib/orderLines";
import { buildOrderMessage } from "@/lib/services/whatsappLink";
import { restoreLines } from "@/lib/orderStorage";
import type { CreateOrderArgs } from "./build";
import { resolveLines } from "./build";
import { createCajaSale } from "./createCajaSale";
import { createWebOrder } from "./createWebOrder";
import { parseOrderRequest } from "./payload";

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

/** Menú con la res ya activada (dos rellenos visibles) y, opcionalmente, agotada u oculta. */
function menuWithRes(status: "disponible" | "agotado" | "oculto" = "disponible"): LiveMenu {
  const r = structuredClone(codeMenuRows());
  r.fillings!.find((f) => f.id === "res")!.status = status;
  return buildLiveMenu(r, "2026-12-01");
}

const split = { dumpling: 3, gyoza: 3 };
const lineOf = (extra: object = {}) => ({ id: "gd-6", quantity: 1, split, ...extra });

describe("payload", () => {
  it("acepta el relleno con la misma forma que el reparto", () => {
    const r = parseOrderRequest({ lines: [lineOf({ fillings: { puerco: 4, res: 2 } })], details: {} });
    expect(r.ok && r.value.lines[0].fillings).toEqual({ puerco: 4, res: 2 });
  });
  it("rechaza un relleno que no es un objeto de enteros", () => {
    for (const fillings of [[1], "puerco", { puerco: "4" }, { puerco: -1 }, { puerco: 1.5 }, null]) {
      expect(parseOrderRequest({ lines: [lineOf({ fillings })], details: {} }).ok, JSON.stringify(fillings)).toBe(false);
    }
  });
});

describe("resolveLines con rellenos", () => {
  const menu = menuWithRes();
  const items = liveItems(menu);

  it("con 2 rellenos visibles pide el relleno y lo guarda por nombre", () => {
    const r = resolveLines([lineOf({ fillings: { puerco: 4, res: 2 } })], items, menu.fillings);
    expect(r.ok && r.lines[0].fillings).toEqual({ Puerco: 4, Res: 2 });
  });
  it("sin relleno (o mal repartido) lo rechaza y dice cuál producto", () => {
    for (const f of [undefined, { puerco: 5 }, { puerco: 4, res: 3 }, { pollo: 6 }]) {
      const r = resolveLines([lineOf(f ? { fillings: f } : {})], items, menu.fillings);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error).toContain("Plato de 6 piezas");
    }
  });
  it("un relleno agotado no se puede elegir", () => {
    const m = menuWithRes("agotado");
    const r = resolveLines([lineOf({ fillings: { puerco: 4, res: 2 } })], liveItems(m), m.fillings);
    expect(!r.ok && r.error).toMatch(/Se agotó el relleno de res/);
    // pero todo de puerco sí
    expect(resolveLines([lineOf({ fillings: { puerco: 6 } })], liveItems(m), m.fillings).ok).toBe(true);
  });
  it("con un solo relleno visible no se pregunta: sin relleno pasa, y si llega uno se rechaza (cambió la oferta)", () => {
    const m = menuWithRes("oculto");
    expect(resolveLines([lineOf()], liveItems(m), m.fillings).ok).toBe(true);
    const r = resolveLines([lineOf({ fillings: { puerco: 4, res: 2 } })], liveItems(m), m.fillings);
    expect(!r.ok && r.error).toMatch(/Cambiaron los rellenos/);
  });
  it("sin lista de rellenos (pruebas y menú de respaldo antiguo) todo funciona como antes", () => {
    expect(resolveLines([lineOf()], items).ok).toBe(true);
  });
  it("productos sin piezas no llevan relleno", () => {
    const r = resolveLines([{ id: "rp-3", quantity: 1, fillings: { puerco: 1 } }], items, menu.fillings);
    expect(r.ok).toBe(false);
  });
  it("mismo plato y mismo reparto pero con otro relleno son líneas distintas; igual relleno se suma", () => {
    const r = resolveLines(
      [lineOf({ fillings: { puerco: 6 } }), lineOf({ fillings: { res: 6 } }), lineOf({ fillings: { puerco: 6 } })],
      items,
      menu.fillings,
    );
    expect(r.ok && r.lines.map((l) => [l.quantity, l.fillings])).toEqual([
      [2, { Puerco: 6 }],
      [1, { Res: 6 }],
    ]);
  });
});

describe("pedido web con relleno", () => {
  const deps = (menu = menuWithRes()) => ({
    now: () => NOW,
    items: liveItems(menu),
    fillings: menu.fillings,
    findUnavailable: async () => [],
    createOrder: vi.fn(async (_a: CreateOrderArgs) => ({ number: 1, date: "2026-12-01", total: 0 })),
  });
  const body = (lines: unknown[]) => JSON.stringify({ lines, details });

  it("manda a la base el relleno por nombre", async () => {
    const d = deps();
    const r = await createWebOrder(body([lineOf({ fillings: { puerco: 4, res: 2 } })]), d);
    expect(r.status).toBe(200);
    expect(d.createOrder.mock.calls[0][0].p_items[0]).toMatchObject({ split, fillings: { Puerco: 4, Res: 2 } });
  });
  it("sin relleno: 400 con el producto; no se guarda nada", async () => {
    const d = deps();
    const r = await createWebOrder(body([lineOf()]), d);
    expect(r.status).toBe(400);
    expect(!r.body.ok && r.body.message).toContain("Elige el relleno");
    expect(d.createOrder).not.toHaveBeenCalled();
  });
  it("relleno agotado: 400 con mensaje claro", async () => {
    const d = deps(menuWithRes("agotado"));
    const r = await createWebOrder(body([lineOf({ fillings: { res: 6 } })]), d);
    expect(r.status).toBe(400);
    expect(!r.body.ok && r.body.message).toMatch(/Se agotó el relleno de res/);
  });
  it("con un solo relleno el pedido de siempre sigue funcionando sin cambios", async () => {
    const d = deps(menuWithRes("oculto"));
    const r = await createWebOrder(body([lineOf()]), d);
    expect(r.status).toBe(200);
    expect(d.createOrder.mock.calls[0][0].p_items[0]).not.toHaveProperty("fillings");
  });
});

describe("venta de caja y pedido de WhatsApp con relleno", () => {
  const menu = menuWithRes();
  const deps = () => ({
    items: liveItems(menu),
    fillings: menu.fillings,
    now: () => NOW,
    createOrder: vi.fn(async (_a: CreateOrderArgs) => ({ id: "x", number: 1, total: 0 })),
  });

  it("la caja guarda el relleno", async () => {
    const d = deps();
    const r = await createCajaSale({ lines: [lineOf({ fillings: { puerco: 3, res: 3 } })], payment: "efectivo", cashReceived: null, name: "", note: "" }, d);
    expect(r.ok).toBe(true);
    expect(d.createOrder.mock.calls[0][0].p_items[0].fillings).toEqual({ Puerco: 3, Res: 3 });
  });
  it("la caja rechaza una venta sin relleno", async () => {
    const d = deps();
    const r = await createCajaSale({ lines: [lineOf()], payment: "efectivo", cashReceived: null, name: "", note: "" }, d);
    expect(!r.ok && r.error).toContain("Elige el relleno");
    expect(d.createOrder).not.toHaveBeenCalled();
  });
  it("un pedido de WhatsApp capturado en caja también lleva su relleno", async () => {
    const d = deps();
    const r = await createCajaSale({ kind: "whatsapp", lines: [lineOf({ fillings: { res: 6 } })], details }, d);
    expect(r.ok).toBe(true);
    expect(d.createOrder.mock.calls[0][0]).toMatchObject({ p_source: "whatsapp", p_items: [{ fillings: { Res: 6 } }] });
  });
});

describe("descripciones y llaves", () => {
  const list = menuWithRes().fillings;
  it("fillingTypes y asksFilling", () => {
    expect(fillingTypes(list).map((t) => t.label)).toEqual(["Puerco", "Res"]);
    expect(asksFilling({ pieces: 6 }, list)).toBe(true);
    expect(asksFilling({ pieces: 6 }, list.slice(0, 1))).toBe(false);
    expect(asksFilling({}, list)).toBe(false);
  });
  it("«4 de puerco y 2 de res» tanto con ids (carrito) como con nombres (pedido guardado)", () => {
    expect(describeSplit({ puerco: 4, res: 2 }, fillingTypes(list))).toBe("4 de puerco y 2 de res");
    expect(describeSplit({ res: 1 }, fillingTypes(list))).toBe("1 de res");
    expect(describeNamedFillings({ Puerco: 4, Res: 2 })).toBe("4 de puerco y 2 de res");
    expect(describeNamedFillings({ Puerco: 6, Res: 0 })).toBe("6 de puerco");
    expect(describeNamedFillings({})).toBe("");
  });
  it("lineKey distingue el relleno sin importar el orden", () => {
    expect(lineKey("gd-6", split, undefined, { res: 2, puerco: 4 })).toBe(lineKey("gd-6", split, undefined, { puerco: 4, res: 2 }));
    expect(lineKey("gd-6", split, undefined, { puerco: 6 })).not.toBe(lineKey("gd-6", split, undefined, { res: 6 }));
    expect(lineKey("gd-6", split)).toBe("gd-6|dumpling:3,gyoza:3");
  });
  it("el mensaje de WhatsApp incluye el relleno", () => {
    const line = { key: "k", item: { id: "gd-6", name: "Plato de 6 piezas", price: 125, pieces: 6 }, split, fillings: { puerco: 4, res: 2 }, quantity: 1 };
    const msg = buildOrderMessage([line], 125, undefined, undefined, list);
    expect(msg).toContain("(3 dumplings y 3 gyozas · 4 de puerco y 2 de res)");
  });
});

describe("pedido guardado en el navegador", () => {
  const menu = menuWithRes();
  const items = liveItems(menu);
  it("recupera líneas con relleno válido", () => {
    const r = restoreLines([{ id: "gd-6", split, fillings: { puerco: 6 }, quantity: 2 }], items, menu.fillings);
    expect(r).toHaveLength(1);
    expect(r[0].fillings).toEqual({ puerco: 6 });
  });
  it("con 2 rellenos visibles descarta las líneas sin relleno (hay que volver a elegirlo)", () => {
    expect(restoreLines([{ id: "gd-6", split, quantity: 1 }], items, menu.fillings)).toEqual([]);
    expect(restoreLines([{ id: "gd-6", split, fillings: { puerco: 3 }, quantity: 1 }], items, menu.fillings)).toEqual([]);
  });
  it("si ya solo hay un relleno, el relleno guardado se ignora y la línea se conserva", () => {
    const one = menuWithRes("oculto");
    const r = restoreLines([{ id: "gd-6", split, fillings: { puerco: 6 }, quantity: 1 }], liveItems(one), one.fillings);
    expect(r).toHaveLength(1);
    expect(r[0].fillings).toBeUndefined();
  });
});
