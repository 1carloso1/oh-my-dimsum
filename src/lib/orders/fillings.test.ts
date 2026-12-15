import { describe, expect, it, vi } from "vitest";
import { deliveryPoints, zonaHoraria } from "@/lib/data/schedule";
import { nowInZone, upcomingDeliveryDates } from "@/lib/deliveryDates";
import { emptyDetails } from "@/lib/orderDetails";
import { buildLiveMenu, liveItems } from "@/lib/menu/build";
import { codeMenuRows } from "@/lib/menu/fallback";
import type { LiveMenu } from "@/lib/menu/types";
import {
  asksFilling,
  describeLinePieces,
  describeMix,
  describeStoredMix,
  describeStoredPieces,
  describeNamedFillings,
  fillingTypes,
  isValidMix,
  mixKey,
  normalizeMix,
  parseMixKey,
} from "@/lib/fillings";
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
// Relleno por tipo de pieza: los 3 dumplings de puerco y las 3 gyozas de res
const mix = { "dumpling|puerco": 3, "gyoza|res": 3 };

describe("payload", () => {
  it("acepta el relleno por tipo de pieza", () => {
    const r = parseOrderRequest({ lines: [lineOf({ fillings: mix })], details: {} });
    expect(r.ok && r.value.lines[0].fillings).toEqual(mix);
  });
  it("rechaza un relleno que no es un objeto de enteros", () => {
    for (const fillings of [[1], "puerco", { "dumpling|puerco": "4" }, { "dumpling|puerco": -1 }, { "dumpling|puerco": 1.5 }, null]) {
      expect(parseOrderRequest({ lines: [lineOf({ fillings })], details: {} }).ok, JSON.stringify(fillings)).toBe(false);
    }
  });
});

describe("resolveLines con rellenos", () => {
  const menu = menuWithRes();
  const items = liveItems(menu);

  it("con 2 rellenos visibles pide el relleno y lo guarda por tipo y por nombre", () => {
    const r = resolveLines([lineOf({ fillings: mix })], items, menu.fillings);
    expect(r.ok && r.lines[0].fillings).toEqual({ "dumpling|Puerco": 3, "gyoza|Res": 3 });
  });
  it("sin relleno (o mal repartido) lo rechaza y dice cuál producto", () => {
    const bad = [
      undefined,
      { "dumpling|puerco": 3 }, // faltan las gyozas
      { "dumpling|puerco": 2, "gyoza|res": 3 }, // los dumplings no suman 3
      { "dumpling|puerco": 3, "gyoza|res": 4 }, // las gyozas se pasan
      { "dumpling|pollo": 3, "gyoza|res": 3 }, // relleno que no existe
      { "bao|puerco": 3, "gyoza|res": 3 }, // tipo que no existe
      { puerco: 6 }, // formato anterior, sin tipo
    ];
    for (const f of bad) {
      const r = resolveLines([lineOf(f ? { fillings: f } : {})], items, menu.fillings);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error).toContain("Plato de 6 piezas");
    }
  });
  it("un relleno agotado no se puede elegir", () => {
    const m = menuWithRes("agotado");
    const r = resolveLines([lineOf({ fillings: mix })], liveItems(m), m.fillings);
    expect(!r.ok && r.error).toMatch(/Se agotó el relleno de res/);
    // pero todo de puerco sí
    expect(resolveLines([lineOf({ fillings: { "dumpling|puerco": 3, "gyoza|puerco": 3 } })], liveItems(m), m.fillings).ok).toBe(true);
  });
  it("con un solo relleno visible no se pregunta: sin relleno pasa, y si llega uno se rechaza (cambió la oferta)", () => {
    const m = menuWithRes("oculto");
    expect(resolveLines([lineOf()], liveItems(m), m.fillings).ok).toBe(true);
    const r = resolveLines([lineOf({ fillings: mix })], liveItems(m), m.fillings);
    expect(!r.ok && r.error).toMatch(/Cambiaron los rellenos/);
  });
  it("sin lista de rellenos (pruebas y menú de respaldo antiguo) todo funciona como antes", () => {
    expect(resolveLines([lineOf()], items).ok).toBe(true);
  });
  it("productos sin piezas no llevan relleno", () => {
    const r = resolveLines([{ id: "rp-3", quantity: 1, fillings: { "dumpling|puerco": 1 } }], items, menu.fillings);
    expect(r.ok).toBe(false);
  });
  it("mismo plato y mismo reparto pero con otro relleno son líneas distintas; igual relleno se suma", () => {
    const r = resolveLines(
      [
        lineOf({ fillings: { "dumpling|puerco": 3, "gyoza|puerco": 3 } }),
        lineOf({ fillings: { "dumpling|res": 3, "gyoza|puerco": 3 } }),
        lineOf({ fillings: { "dumpling|puerco": 3, "gyoza|puerco": 3 } }),
      ],
      items,
      menu.fillings,
    );
    expect(r.ok && r.lines.map((l) => [l.quantity, l.fillings])).toEqual([
      [2, { "dumpling|Puerco": 3, "gyoza|Puerco": 3 }],
      [1, { "dumpling|Res": 3, "gyoza|Puerco": 3 }],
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
    const r = await createWebOrder(body([lineOf({ fillings: mix })]), d);
    expect(r.status).toBe(200);
    expect(d.createOrder.mock.calls[0][0].p_items[0]).toMatchObject({ split, fillings: { "dumpling|Puerco": 3, "gyoza|Res": 3 } });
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
    const r = await createWebOrder(body([lineOf({ fillings: { "dumpling|res": 3, "gyoza|res": 3 } })]), d);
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
    const r = await createCajaSale({ lines: [lineOf({ fillings: mix })], payment: "efectivo", cashReceived: null, name: "", note: "" }, d);
    expect(r.ok).toBe(true);
    expect(d.createOrder.mock.calls[0][0].p_items[0].fillings).toEqual({ "dumpling|Puerco": 3, "gyoza|Res": 3 });
  });
  it("la caja rechaza una venta sin relleno", async () => {
    const d = deps();
    const r = await createCajaSale({ lines: [lineOf()], payment: "efectivo", cashReceived: null, name: "", note: "" }, d);
    expect(!r.ok && r.error).toContain("Elige el relleno");
    expect(d.createOrder).not.toHaveBeenCalled();
  });
  it("un pedido de WhatsApp capturado en caja también lleva su relleno", async () => {
    const d = deps();
    const r = await createCajaSale({ kind: "whatsapp", lines: [lineOf({ fillings: { "dumpling|res": 3, "gyoza|res": 3 } })], details }, d);
    expect(r.ok).toBe(true);
    expect(d.createOrder.mock.calls[0][0]).toMatchObject({ p_source: "whatsapp", p_items: [{ fillings: { "dumpling|Res": 3, "gyoza|Res": 3 } }] });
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
  it("el mensaje de WhatsApp dice qué relleno lleva cada tipo de pieza", () => {
    const line = { key: "k", item: { id: "gd-6", name: "Plato de 6 piezas", price: 125, pieces: 6 }, split, fillings: mix, quantity: 1 };
    const msg = buildOrderMessage([line], 125, undefined, undefined, list);
    expect(msg).toContain("3 dumplings de puerco y 3 gyozas de res");
  });
});

describe("reparto conjunto tipo|relleno", () => {
  const ids = ["puerco", "res"];
  it("mixKey y parseMixKey son inversos, aunque el nombre tenga caracteres raros", () => {
    expect(mixKey("gyoza", "res")).toBe("gyoza|res");
    expect(parseMixKey("gyoza|res")).toEqual({ form: "gyoza", filling: "res" });
    expect(parseMixKey("gyoza|Pollo | verduras")).toEqual({ form: "gyoza", filling: "Pollo | verduras" });
    expect(parseMixKey("puerco")).toBeNull();
    expect(parseMixKey("|res")).toBeNull();
    expect(parseMixKey("gyoza|")).toBeNull();
  });
  it("isValidMix: cada tipo debe sumar exactamente sus piezas", () => {
    expect(isValidMix(mix, split, ids)).toBe(true);
    expect(isValidMix({ "dumpling|puerco": 1, "dumpling|res": 2, "gyoza|res": 3 }, split, ids)).toBe(true);
    expect(isValidMix({ "dumpling|puerco": 3, "gyoza|res": 2 }, split, ids)).toBe(false);
    expect(isValidMix({ "dumpling|puerco": 3, "gyoza|res": 3, "gyoza|puerco": 1 }, split, ids)).toBe(false);
    expect(isValidMix({ "dumpling|puerco": 3, "gyoza|res": 3.5 }, split, ids)).toBe(false);
    expect(isValidMix({ "dumpling|puerco": 3, "gyoza|res": -3 }, split, ids)).toBe(false);
    // un tipo que el plato no lleva no puede traer relleno
    expect(isValidMix({ "dumpling|puerco": 6 }, { dumpling: 6 }, ids)).toBe(true);
    expect(isValidMix({ "dumpling|puerco": 3, "gyoza|res": 3 }, { dumpling: 6 }, ids)).toBe(false);
  });
  it("normalizeMix quita los ceros", () => {
    expect(normalizeMix({ "dumpling|puerco": 3, "dumpling|res": 0, "gyoza|res": 3 })).toEqual(mix);
  });
  it("describeMix agrupa por tipo y respeta el orden de los rellenos", () => {
    expect(describeMix(mix, (id) => id)).toBe("3 dumplings de puerco y 3 gyozas de res");
    expect(describeMix({ "dumpling|res": 1, "dumpling|puerco": 2, "gyoza|res": 3 }, (id) => id, ["puerco", "res"])).toBe(
      "2 dumplings de puerco, 1 dumpling de res y 3 gyozas de res",
    );
  });
  it("el pedido guardado se lee igual, con nombres; los pedidos antiguos conservan su formato", () => {
    expect(describeStoredMix({ "dumpling|Puerco": 12 })).toBe("12 dumplings de puerco");
    expect(describeStoredMix({ "dumpling|Puerco": 3, "gyoza|Res": 3 })).toBe("3 dumplings de puerco y 3 gyozas de res");
    expect(describeStoredMix({ Puerco: 4, Res: 2 })).toBe("4 de puerco y 2 de res");
    // ya trae el reparto: no se repite el de gyoza/dumpling
    expect(describeStoredPieces({ split, fillings: { "dumpling|Puerco": 3, "gyoza|Res": 3 } })).toBe("3 dumplings de puerco y 3 gyozas de res");
    expect(describeStoredPieces({ split })).toBe("3 dumplings y 3 gyozas");
    expect(describeStoredPieces({ split, fillings: { Puerco: 4, Res: 2 } })).toBe("3 dumplings y 3 gyozas · Relleno: 4 de puerco y 2 de res");
    expect(describeStoredPieces({ split: null, fillings: null })).toBe("");
  });
  it("describeLinePieces usa los nombres de los rellenos visibles", () => {
    const list = menuWithRes().fillings;
    expect(describeLinePieces({ split, fillings: mix }, list)).toBe("3 dumplings de puerco y 3 gyozas de res");
    expect(describeLinePieces({ split }, list)).toBe("3 dumplings y 3 gyozas");
    expect(describeLinePieces({}, list)).toBe("");
  });
});

describe("pedido guardado en el navegador", () => {
  const menu = menuWithRes();
  const items = liveItems(menu);
  it("recupera líneas con relleno válido", () => {
    const r = restoreLines([{ id: "gd-6", split, fillings: mix, quantity: 2 }], items, menu.fillings);
    expect(r).toHaveLength(1);
    expect(r[0].fillings).toEqual(mix);
  });
  it("con 2 rellenos visibles descarta las líneas sin relleno (hay que volver a elegirlo)", () => {
    expect(restoreLines([{ id: "gd-6", split, quantity: 1 }], items, menu.fillings)).toEqual([]);
    expect(restoreLines([{ id: "gd-6", split, fillings: { "dumpling|puerco": 3 }, quantity: 1 }], items, menu.fillings)).toEqual([]);
    // el formato anterior (sin tipo de pieza) ya no sirve
    expect(restoreLines([{ id: "gd-6", split, fillings: { puerco: 4, res: 2 }, quantity: 1 }], items, menu.fillings)).toEqual([]);
  });
  it("si ya solo hay un relleno, el relleno guardado se ignora y la línea se conserva", () => {
    const one = menuWithRes("oculto");
    const r = restoreLines([{ id: "gd-6", split, fillings: mix, quantity: 1 }], liveItems(one), one.fillings);
    expect(r).toHaveLength(1);
    expect(r[0].fillings).toBeUndefined();
  });
});
