import { describe, expect, it } from "vitest";
import type { OrderItemRow, OrderRow } from "@/lib/panel/orders";
import { businessDay, neighborDays, ordersOfDay, parseDay, summarizeClosing, topProducts } from "./summary";

const plato = (quantity: number, split = { dumpling: 3, gyoza: 3 }): OrderItemRow => ({
  itemId: "gd-6",
  name: "Plato de 6 piezas",
  price: 125,
  quantity,
  split,
});
const rollo = (quantity: number): OrderItemRow => ({ itemId: "rp-3", name: "Rollo primavera (3 pzas.)", price: 90, quantity, split: null });

let n = 0;
const order = (over: Partial<OrderRow>): OrderRow => ({
  id: `id-${++n}`,
  number: n,
  orderDate: "2026-12-03",
  source: "caja",
  status: "entregada",
  paymentMethod: "efectivo",
  paymentStatus: "confirmado",
  total: 125,
  customerName: "",
  note: "",
  deliveryDay: null,
  deliveryPoint: "",
  deliveryIsOther: false,
  createdAt: `2026-12-03T20:${String(n).padStart(2, "0")}:00Z`,
  items: [plato(1)],
  ...over,
});

describe("día de negocio", () => {
  it("las ventas locales cuentan el día de la venta y las de la página el día de entrega", () => {
    expect(businessDay({ source: "caja", orderDate: "2026-12-03", deliveryDay: null })).toBe("2026-12-03");
    expect(businessDay({ source: "web", orderDate: "2026-12-01", deliveryDay: "2026-12-03" })).toBe("2026-12-03");
    expect(businessDay({ source: "web", orderDate: "2026-12-01", deliveryDay: null })).toBe("2026-12-01");
  });

  it("filtra los pedidos de un día", () => {
    const list = [
      order({ id: "a" }),
      order({ id: "b", source: "web", orderDate: "2026-12-01", deliveryDay: "2026-12-03" }),
      order({ id: "c", source: "web", orderDate: "2026-12-03", deliveryDay: "2026-12-05" }),
      order({ id: "d", orderDate: "2026-12-02" }),
    ];
    expect(ordersOfDay(list, "2026-12-03").map((o) => o.id)).toEqual(["a", "b"]);
  });
});

describe("parseDay", () => {
  it("acepta fechas reales y descarta lo demás", () => {
    expect(parseDay("2026-12-01", "2026-12-03")).toBe("2026-12-01");
    for (const bad of [undefined, null, 5, "", "hoy", "2026-13-01", "2026-02-30", "2026-1-1", "2026-12-03x"]) {
      expect(parseDay(bad, "2026-12-03"), String(bad)).toBe("2026-12-03");
    }
  });
});

describe("neighborDays", () => {
  it("no deja avanzar más allá de hoy", () => {
    expect(neighborDays("2026-12-01", "2026-12-03")).toEqual({ prev: "2026-11-30", next: "2026-12-02" });
    expect(neighborDays("2026-12-03", "2026-12-03")).toEqual({ prev: "2026-12-02", next: null });
  });
});

describe("summarizeClosing", () => {
  const day = "2026-12-03";
  const orders = [
    order({ total: 340, items: [plato(2, { dumpling: 4, gyoza: 2 }), rollo(1)] }), // efectivo local
    order({ total: 125, paymentMethod: "transferencia", paymentStatus: "confirmado" }),
    order({ total: 125, paymentMethod: "transferencia", paymentStatus: "pendiente", status: "lista" }),
    order({ source: "web", orderDate: "2026-12-01", deliveryDay: day, total: 90, items: [rollo(1)], status: "nueva" }),
    order({ total: 999, status: "cancelada" }),
    order({ orderDate: "2026-12-02", total: 5000 }), // otro día
  ];
  const c = summarizeClosing(orders, day);

  it("suma lo vendido sin contar cancelados ni otros días", () => {
    expect(c.count).toBe(4);
    expect(c.total).toBe(340 + 125 + 125 + 90);
  });

  it("separa efectivo, transferencias confirmadas y por confirmar", () => {
    expect(c.cash).toBe(340 + 90);
    expect(c.transferConfirmed).toBe(125);
    expect(c.transferPending).toBe(125);
    expect(c.cash + c.transferConfirmed + c.transferPending).toBe(c.total);
  });

  it("separa venta local y en línea", () => {
    expect(c.byOrigin.local).toEqual({ count: 3, total: 590 });
    expect(c.byOrigin.online).toEqual({ count: 1, total: 90 });
    expect(c.byOrigin.whatsapp).toEqual({ count: 0, total: 0 });
  });

  it("los pedidos de WhatsApp cuentan el día de entrega y van dentro de 'en línea' (con su propio subtotal)", () => {
    const wa = order({
      source: "whatsapp",
      orderDate: "2026-12-01",
      deliveryDay: day,
      total: 210,
      customerName: "Luis",
      paymentMethod: "transferencia",
      paymentStatus: "pendiente",
    });
    expect(businessDay(wa)).toBe(day);
    const closing = summarizeClosing([...orders, wa], day);
    expect(closing.byOrigin.whatsapp).toEqual({ count: 1, total: 210 });
    expect(closing.byOrigin.online).toEqual({ count: 2, total: 90 + 210 });
    expect(closing.byOrigin.local).toEqual({ count: 3, total: 590 });
    expect(closing.total).toBe(c.total + 210);
  });

  it("cuenta las piezas por tipo según el reparto y la cantidad", () => {
    // 2 × (4+2) + 1 × (3+3) + 1 × (3+3) = 14 dumplings y 10 gyozas
    expect(c.production.pieces).toEqual([
      { id: "dumpling", label: "dumplings", count: 14, byFilling: [] },
      { id: "gyoza", label: "gyozas", count: 10, byFilling: [] },
    ]);
    expect(c.totalPieces).toBe(24);
    expect(c.production.others).toEqual([{ name: "Rollo primavera (3 pzas.)", count: 2 }]);
  });

  it("lista los cancelados aparte", () => {
    expect(c.cancelled).toEqual({ count: 1, total: 999 });
  });

  it("avisa de lo que sigue sin entregar", () => {
    // La transferencia "lista" y el pedido en línea "nueva", en el orden en que llegaron
    expect(c.open.map((o) => o.status)).toEqual(["lista", "nueva"]);
  });

  it("un día sin pedidos da todo en cero", () => {
    const empty = summarizeClosing(orders, "2026-01-01");
    expect(empty.count).toBe(0);
    expect(empty.total).toBe(0);
    expect(empty.top).toEqual([]);
    expect(empty.open).toEqual([]);
    expect(empty.production.pieces).toEqual([]);
  });
});

describe("topProducts", () => {
  it("ordena por cantidad, luego por ingreso, y respeta el límite", () => {
    const list = [order({ items: [plato(2), rollo(2)] }), order({ items: [rollo(1)] })];
    const top = topProducts(list, 5);
    expect(top[0]).toEqual({ itemId: "rp-3", name: "Rollo primavera (3 pzas.)", quantity: 3, revenue: 270 });
    expect(top[1]).toMatchObject({ itemId: "gd-6", quantity: 2, revenue: 250 });
    expect(topProducts(list, 1)).toHaveLength(1);
  });

  it("no cuenta pedidos cancelados", () => {
    expect(topProducts([order({ status: "cancelada", items: [plato(9)] })])).toEqual([]);
  });
});
