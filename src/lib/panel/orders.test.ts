import { describe, expect, it } from "vitest";
import {
  formatDay,
  formatTime,
  filterByOrigin,
  groupOrders,
  groupTitle,
  isLocal,
  isOverdue,
  originTabs,
  parseOrigin,
  statusActions,
  parseOrderRows,
  parseTab,
  paymentLabel,
  splitByTab,
  summarizeProduction,
  type OrderRow,
  sourceLabel,
  withFillingsFallback,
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
      { id: "dumpling", label: "dumplings", count: 6, byFilling: [] },
      { id: "gyoza", label: "gyozas", count: 14, byFilling: [] },
    ]);
    expect(s.others).toEqual([{ name: "Porción extra de salsa", count: 3 }]);
  });

  it("desglosa cada tipo de pieza por relleno, multiplicando por la cantidad", () => {
    const s = summarizeProduction([
      order({
        items: [
          // 6 piezas: 3 dumplings y 3 gyozas, cada tipo con su relleno
          {
            itemId: "gd-6",
            name: "Plato de 6 piezas",
            price: 125,
            quantity: 1,
            split: { dumpling: 3, gyoza: 3 },
            fillings: { "dumpling|Res": 3, "gyoza|Puerco": 3 },
          },
          { itemId: "gd-12", name: "Plato de 12 piezas", price: 230, quantity: 1, split: { dumpling: 12 }, fillings: { "dumpling|Puerco": 12 } },
          { itemId: "gd-8", name: "Plato de 8 piezas", price: 175, quantity: 2, split: { gyoza: 8 }, fillings: { "gyoza|Res": 8 } },
        ],
      }),
    ]);
    expect(s.pieces).toEqual([
      {
        id: "dumpling",
        label: "dumplings",
        count: 15,
        byFilling: [
          { name: "Puerco", count: 12 },
          { name: "Res", count: 3 },
        ],
      },
      {
        id: "gyoza",
        label: "gyozas",
        count: 19,
        byFilling: [
          { name: "Puerco", count: 3 },
          { name: "Res", count: 16 },
        ],
      },
    ]);
    expect(s.fillings).toEqual([]);
  });

  it("los pedidos antiguos con relleno sin tipo siguen sumándose aparte", () => {
    const s = summarizeProduction([
      order({
        items: [{ itemId: "gd-6", name: "Plato de 6 piezas", price: 125, quantity: 2, split: { dumpling: 3, gyoza: 3 }, fillings: { Puerco: 4, Res: 2 } }],
      }),
    ]);
    expect(s.pieces.map((p) => p.byFilling)).toEqual([[], []]);
    expect(s.fillings).toEqual([
      { name: "Puerco", count: 8 },
      { name: "Res", count: 4 },
    ]);
  });
});

describe("groupOrders", () => {
  const orders = [
    order({ id: "1", number: 2, deliveryDay: "2026-12-10", createdAt: "2026-12-03T19:00:00Z" }),
    order({ id: "2", number: 1, deliveryDay: "2026-12-05", createdAt: "2026-12-03T20:00:00Z" }),
    order({ id: "3", number: 3, deliveryDay: "2026-12-05", createdAt: "2026-12-03T18:00:00Z", total: 100 }),
    order({
      id: "5",
      number: 5,
      deliveryDay: "2026-12-05",
      status: "cancelada",
      total: 999,
      createdAt: "2026-12-03T18:30:00Z",
    }),
    order({ id: "L1", number: 7, source: "caja", deliveryDay: null, createdAt: "2026-12-03T22:10:00Z" }),
    order({ id: "L2", number: 6, source: "caja", deliveryDay: null, createdAt: "2026-12-03T22:00:00Z" }),
  ];
  it("por entregar: primero las ventas locales (la más antigua arriba) y luego los días de entrega, el más cercano primero", () => {
    const g = groupOrders(orders, "pendientes");
    expect(g.map((x) => x.id)).toEqual(["local", "entrega-2026-12-05", "entrega-2026-12-10"]);
    expect(g[0].orders.map((o) => o.id)).toEqual(["L2", "L1"]);
    expect(g[1].orders.map((o) => o.id)).toEqual(["3", "5", "2"]);
    expect(groupTitle(g[0])).toBe("Venta local");
    expect(groupTitle(g[1])).toBe("Sábado 5 dic");
  });
  it("sin ventas locales no aparece su grupo", () => {
    expect(
      groupOrders(
        orders.filter((o) => o.source === "web"),
        "pendientes",
      ).some((g) => g.kind === "local"),
    ).toBe(false);
  });
  it("historial: grupos por fecha, la más reciente primero y lo más nuevo arriba dentro de cada grupo", () => {
    const hist = [
      order({ id: "a", deliveryDay: "2026-12-05", createdAt: "2026-12-01T10:00:00Z" }),
      order({ id: "b", deliveryDay: "2026-12-05", createdAt: "2026-12-02T10:00:00Z" }),
      order({ id: "c", source: "caja", deliveryDay: null, orderDate: "2026-12-03", createdAt: "2026-12-03T10:00:00Z" }),
      order({ id: "d", source: "caja", deliveryDay: null, orderDate: "2026-12-02", createdAt: "2026-12-02T10:00:00Z" }),
    ];
    const g = groupOrders(hist, "historial");
    expect(g.map((x) => x.id)).toEqual(["entrega-2026-12-05", "local-2026-12-03", "local-2026-12-02"]);
    expect(g[0].orders.map((o) => o.id)).toEqual(["b", "a"]);
    expect(groupTitle(g[1])).toBe("Venta local · Jueves 3 dic");
  });
  it("los cancelados no cuentan ni suman, y las 'listas' ya no se cuentan como por preparar", () => {
    const g = groupOrders(
      [...orders, order({ id: "6", deliveryDay: "2026-12-05", status: "lista" })],
      "pendientes",
    ).find((x) => x.id === "entrega-2026-12-05")!;
    expect(g.count).toBe(3);
    expect(g.total).toBe(125 + 100 + 125);
    expect(g.production.pieces.find((p) => p.id === "dumpling")?.count).toBe(6);
  });
});

describe("origen, atrasados y acciones de estado", () => {
  const web = order({ id: "w" });
  const local = order({ id: "l", source: "caja", deliveryDay: null });
  it("filtra por origen", () => {
    expect(filterByOrigin([web, local], "todas")).toHaveLength(2);
    expect(filterByOrigin([web, local], "linea").map((o) => o.id)).toEqual(["w"]);
    expect(filterByOrigin([web, local], "local").map((o) => o.id)).toEqual(["l"]);
    expect(parseOrigin("local")).toBe("local");
    expect(parseOrigin("x")).toBe("todas");
  });
  it("los pedidos de WhatsApp van dentro de 'En línea' (no hay pestaña aparte), se entregan por día y se distinguen en la etiqueta", () => {
    const wa = order({ id: "wa", source: "whatsapp" });
    expect(isLocal(wa)).toBe(false);
    expect(filterByOrigin([web, local, wa], "linea").map((o) => o.id)).toEqual(["w", "wa"]);
    expect(filterByOrigin([web, local, wa], "local").map((o) => o.id)).toEqual(["l"]);
    expect(originTabs.map((t) => t.id)).toEqual(["todas", "linea", "local"]);
    expect(parseOrigin("whatsapp")).toBe("todas");
    expect([web, local, wa].map(sourceLabel)).toEqual(["En línea", "Venta local", "En línea · WhatsApp"]);
    expect(isOverdue(order({ source: "whatsapp", deliveryDay: "2026-12-05" }), "2026-12-06")).toBe(true);
  });
  it("lee el origen 'whatsapp' de la base y trata cualquier otro valor como web", () => {
    const row = (source: unknown) => ({ id: "a", status: "nueva", source });
    expect(parseOrderRows([row("whatsapp")])[0].source).toBe("whatsapp");
    expect(parseOrderRows([row("caja")])[0].source).toBe("caja");
    expect(parseOrderRows([row("otra cosa")])[0].source).toBe("web");
  });
  it("marca atrasado solo un pedido en línea activo con el día de entrega ya pasado", () => {
    expect(isOverdue(order({ deliveryDay: "2026-12-05" }), "2026-12-06")).toBe(true);
    expect(isOverdue(order({ deliveryDay: "2026-12-05" }), "2026-12-05")).toBe(false);
    expect(isOverdue(order({ deliveryDay: "2026-12-05", status: "entregada" }), "2026-12-06")).toBe(false);
    expect(isOverdue(order({ source: "caja", deliveryDay: null }), "2026-12-06")).toBe(false);
  });
  it("ofrece el siguiente paso, el atajo a entregada y reabrir", () => {
    expect(statusActions("nueva")).toMatchObject({ next: { status: "preparando" }, shortcut: { status: "entregada" } });
    expect(statusActions("preparando").next?.status).toBe("lista");
    expect(statusActions("lista")).toEqual({ next: { label: "Entregada", status: "entregada" } });
    expect(statusActions("entregada").reopen?.status).toBe("lista");
    expect(statusActions("cancelada").reopen?.status).toBe("nueva");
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
    expect(formatDay(null)).toBe("Sin fecha");
    expect(formatTime("2026-12-03T21:45:00Z")).toMatch(/3:45/);
    expect(formatTime("basura")).toBe("");
    expect(paymentLabel({ paymentMethod: "efectivo", paymentStatus: "pendiente" })).toBe("Efectivo");
    expect(paymentLabel({ paymentMethod: "transferencia", paymentStatus: "pendiente" })).toContain("por confirmar");
    expect(paymentLabel({ paymentMethod: "transferencia", paymentStatus: "confirmado" })).toContain("confirmada");
  });
});

describe("relleno en los pedidos", () => {
  const raw = (fillings: unknown) => [
    {
      id: "a", number: 1, order_date: "2026-12-03", source: "web", status: "nueva", payment_method: "efectivo",
      payment_status: "pendiente", total: 250, customer_name: "Ana", note: null, delivery_day: "2026-12-05",
      delivery_point: "x", delivery_is_other: false, created_at: "2026-12-03T10:00:00Z",
      order_items: [{ item_id: "gd-6", name_snapshot: "Plato de 6 piezas", price_snapshot: 125, quantity: 2, split: { gyoza: 6 }, fillings }],
    },
  ];
  it("lee el relleno guardado por nombre; sin relleno (o algo raro) queda en null", () => {
    expect(parseOrderRows(raw({ Puerco: 4, Res: 2 }))[0].items[0].fillings).toEqual({ Puerco: 4, Res: 2 });
    expect(parseOrderRows(raw(null))[0].items[0].fillings).toBeNull();
    expect(parseOrderRows(raw([1]))[0].items[0].fillings).toBeNull();
  });
  it("lo que hay que preparar incluye las piezas por relleno (multiplicadas por la cantidad)", () => {
    const o = order({
      items: [
        { itemId: "gd-6", name: "Plato", price: 125, quantity: 2, split: { gyoza: 6 }, fillings: { Puerco: 4, Res: 2 } },
        { itemId: "gd-8", name: "Plato 8", price: 175, quantity: 1, split: { dumpling: 8 }, fillings: { Puerco: 8 } },
        { itemId: "gd-6", name: "Plato", price: 125, quantity: 1, split: { gyoza: 6 }, fillings: null },
      ],
    });
    expect(summarizeProduction([o]).fillings).toEqual([
      { name: "Puerco", count: 16 },
      { name: "Res", count: 4 },
    ]);
    expect(summarizeProduction([{ ...o, status: "cancelada" }]).fillings).toEqual([]);
  });
  it("si falta la columna de rellenos (SQL sin correr) reintenta la consulta sin ella", async () => {
    const calls: string[] = [];
    const result = await withFillingsFallback(async (select) => {
      calls.push(select);
      return select.includes("fillings") ? { data: null, error: { message: "column order_items_1.fillings does not exist" } } : { data: [1], error: null };
    });
    expect(calls).toHaveLength(2);
    expect(calls[1]).not.toContain("fillings");
    expect(result.data).toEqual([1]);
  });
  it("otros errores no se reintentan", async () => {
    let n = 0;
    const result = await withFillingsFallback(async () => (n++, { data: null, error: { message: "boom" } }));
    expect(n).toBe(1);
    expect(result.error?.message).toBe("boom");
  });
});
