import { describe, expect, it } from "vitest";
import {
  formatDay,
  formatTime,
  groupByDeliveryDay,
  parseOrderRows,
  parseTab,
  paymentLabel,
  splitByTab,
  summarizeProduction,
  type OrderRow,
} from "./orders";

const order = (over: Partial<OrderRow> = {}): OrderRow => ({
  id: "id",
  number: 1,
  orderDate: "2026-12-03",
  source: "web",
  status: "nueva",
  paymentMethod: "efectivo",
  paymentStatus: "pendiente",
  total: 125,
  customerName: "Ana",
  note: "",
  deliveryDay: "2026-12-05",
  deliveryPoint: "Sam's Club (Guadalupe, Zac.)",
  deliveryIsOther: false,
  createdAt: "2026-12-03T18:00:00Z",
  items: [{ itemId: "gd-6", name: "Plato de 6 piezas", price: 125, quantity: 1, split: { dumpling: 3, gyoza: 3 } }],
  ...over,
});

describe("parseOrderRows", () => {
  it("convierte filas de Supabase y descarta lo que no tiene forma", () => {
    const rows = parseOrderRows([
      {
        id: "a",
        number: 4,
        order_date: "2026-12-03",
        source: "web",
        status: "nueva",
        payment_method: "transferencia",
        payment_status: "pendiente",
        total: 260,
        customer_name: "Ana",
        note: null,
        delivery_day: "2026-12-05",
        delivery_point: "Otra ubicación: Jerez",
        delivery_is_other: true,
        created_at: "2026-12-03T18:00:00Z",
        order_items: [
          {
            item_id: "gd-6",
            name_snapshot: "Plato de 6 piezas",
            price_snapshot: 125,
            quantity: 2,
            split: { dumpling: 3, gyoza: 3 },
          },
          { item_id: "ex-salsa", name_snapshot: "Salsa", price_snapshot: 10, quantity: 1, split: null },
          "basura",
        ],
      },
      { id: "b", status: "desconocido" },
      null,
      "x",
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ number: 4, paymentMethod: "transferencia", note: "", deliveryIsOther: true });
    expect(rows[0].items).toHaveLength(2);
    expect(rows[0].items[1].split).toBeNull();
  });
  it("devuelve vacío si no es una lista", () => {
    expect(parseOrderRows(null)).toEqual([]);
    expect(parseOrderRows({})).toEqual([]);
  });
});

describe("summarizeProduction", () => {
  it("suma piezas por tipo multiplicando por la cantidad, y lista el resto por nombre", () => {
    const s = summarizeProduction([
      order({
        items: [
          { itemId: "gd-6", name: "Plato de 6 piezas", price: 125, quantity: 2, split: { dumpling: 3, gyoza: 3 } },
        ],
      }),
      order({
        items: [
          { itemId: "gd-8", name: "Plato de 8 piezas", price: 175, quantity: 1, split: { dumpling: 0, gyoza: 8 } },
          { itemId: "ex-salsa", name: "Porción extra de salsa", price: 10, quantity: 3, split: null },
        ],
      }),
      order({
        status: "cancelada",
        items: [{ itemId: "gd-6", name: "Plato de 6 piezas", price: 125, quantity: 9, split: { dumpling: 6 } }],
      }),
    ]);
    expect(s.pieces).toEqual([
      { id: "dumpling", label: "dumplings", count: 6 },
      { id: "gyoza", label: "gyozas", count: 14 },
    ]);
    expect(s.others).toEqual([{ name: "Porción extra de salsa", count: 3 }]);
  });
});

describe("groupByDeliveryDay", () => {
  const orders = [
    order({ id: "1", number: 2, deliveryDay: "2026-12-10", createdAt: "2026-12-03T19:00:00Z" }),
    order({ id: "2", number: 1, deliveryDay: "2026-12-05", createdAt: "2026-12-03T20:00:00Z" }),
    order({ id: "3", number: 3, deliveryDay: "2026-12-05", createdAt: "2026-12-03T18:00:00Z", total: 100 }),
    order({ id: "4", number: 4, deliveryDay: null }),
    order({ id: "5", number: 5, deliveryDay: "2026-12-05", status: "cancelada", total: 999 }),
  ];
  it("ordena por día (el más cercano primero), con 'sin día' al final, y el más antiguo primero dentro del día", () => {
    const g = groupByDeliveryDay(orders, "asc");
    expect(g.map((x) => x.day)).toEqual(["2026-12-05", "2026-12-10", null]);
    expect(g[0].orders.map((o) => o.id)).toEqual(["3", "5", "2"]);
  });
  it("en historial el día más reciente va primero", () => {
    expect(groupByDeliveryDay(orders, "desc").map((x) => x.day)).toEqual(["2026-12-10", "2026-12-05", null]);
  });
  it("los cancelados no cuentan ni suman, y las 'listas' ya no se cuentan como por preparar", () => {
    const g = groupByDeliveryDay([...orders, order({ id: "6", deliveryDay: "2026-12-05", status: "lista" })], "asc")[0];
    expect(g.count).toBe(3);
    expect(g.total).toBe(125 + 100 + 125);
    // 3 pedidos nuevos de 3+3 (ids 2 y 3; la lista y la cancelada no cuentan)
    expect(g.production.pieces.find((p) => p.id === "dumpling")?.count).toBe(6);
  });
});

describe("pestañas y textos", () => {
  it("separa por entregar de historial", () => {
    const list = [
      order({ id: "a" }),
      order({ id: "b", status: "lista" }),
      order({ id: "c", status: "entregada" }),
      order({ id: "d", status: "cancelada" }),
    ];
    expect(splitByTab(list, "pendientes").map((o) => o.id)).toEqual(["a", "b"]);
    expect(splitByTab(list, "historial").map((o) => o.id)).toEqual(["c", "d"]);
    expect(parseTab("historial")).toBe("historial");
    expect(parseTab("lo-que-sea")).toBe("pendientes");
  });
  it("da formato al día, a la hora de Zacatecas y al pago", () => {
    expect(formatDay("2026-12-05")).toBe("Sábado 5 dic");
    expect(formatDay(null)).toBe("Sin día de entrega");
    expect(formatTime("2026-12-03T21:45:00Z")).toMatch(/3:45/);
    expect(formatTime("basura")).toBe("");
    expect(paymentLabel({ paymentMethod: "efectivo", paymentStatus: "pendiente" })).toBe("Efectivo");
    expect(paymentLabel({ paymentMethod: "transferencia", paymentStatus: "pendiente" })).toContain("por confirmar");
    expect(paymentLabel({ paymentMethod: "transferencia", paymentStatus: "confirmado" })).toContain("confirmada");
  });
});
