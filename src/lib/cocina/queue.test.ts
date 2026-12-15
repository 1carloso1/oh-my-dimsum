import { describe, expect, it } from "vitest";
import { groupOrders, type OrderRow } from "@/lib/panel/orders";
import {
  addDays,
  describeItemSplit,
  kitchenActions,
  kitchenGroupTitle,
  kitchenStatuses,
  newOrderIds,
  ordersInView,
  parseKitchenView,
  relativeDay,
  scaleSplit,
} from "./queue";

const order = (over: Partial<OrderRow>): OrderRow => ({
  id: "x",
  number: 1,
  orderDate: "2026-12-03",
  source: "caja",
  status: "nueva",
  paymentMethod: "efectivo",
  paymentStatus: "confirmado",
  total: 100,
  customerName: "",
  note: "",
  deliveryDay: null,
  deliveryPoint: "",
  deliveryIsOther: false,
  createdAt: "2026-12-03T20:00:00Z",
  items: [],
  ...over,
});

describe("vistas de la cocina", () => {
  it("por defecto muestra lo que falta preparar", () => {
    expect(parseKitchenView(undefined)).toBe("preparar");
    expect(parseKitchenView("cualquier cosa")).toBe("preparar");
    expect(parseKitchenView("listas")).toBe("listas");
  });

  it("separa lo que se prepara de lo ya listo y no incluye pedidos cerrados", () => {
    const all = [
      order({ id: "a", status: "nueva" }),
      order({ id: "b", status: "preparando" }),
      order({ id: "c", status: "lista" }),
      order({ id: "d", status: "entregada" }),
      order({ id: "e", status: "cancelada" }),
    ];
    expect(ordersInView(all, "preparar").map((o) => o.id)).toEqual(["a", "b"]);
    expect(ordersInView(all, "listas").map((o) => o.id)).toEqual(["c"]);
    expect(kitchenStatuses).toEqual(["nueva", "preparando", "lista"]);
  });
});

describe("kitchenActions", () => {
  it("avanza un solo paso y permite regresar", () => {
    expect(kitchenActions("nueva")).toEqual({ forward: { label: "Empezar", status: "preparando" } });
    expect(kitchenActions("preparando").forward?.status).toBe("lista");
    expect(kitchenActions("preparando").back?.status).toBe("nueva");
    expect(kitchenActions("lista").forward?.status).toBe("entregada");
    expect(kitchenActions("lista").back?.status).toBe("preparando");
  });

  it("no ofrece nada en pedidos cerrados (cancelar y reabrir son de caja y panel)", () => {
    expect(kitchenActions("entregada")).toEqual({});
    expect(kitchenActions("cancelada")).toEqual({});
  });
});

describe("días de entrega", () => {
  it("suma días cruzando fin de mes y de año", () => {
    expect(addDays("2026-12-03", 1)).toBe("2026-12-04");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("marca Hoy, Mañana y Atrasado", () => {
    expect(relativeDay("2026-12-03", "2026-12-03")).toBe("Hoy");
    expect(relativeDay("2026-12-04", "2026-12-03")).toBe("Mañana");
    expect(relativeDay("2026-11-28", "2026-12-03")).toBe("Atrasado");
    expect(relativeDay("2026-12-10", "2026-12-03")).toBe("");
    expect(relativeDay(null, "2026-12-03")).toBe("");
  });

  it("titula los grupos para la cocina", () => {
    expect(kitchenGroupTitle({ kind: "local", day: null }, "2026-12-03")).toBe("Venta local");
    expect(kitchenGroupTitle({ kind: "entrega", day: "2026-12-05" }, "2026-12-03")).toBe("Sábado 5 dic");
    expect(kitchenGroupTitle({ kind: "entrega", day: "2026-12-03" }, "2026-12-03")).toBe("Hoy · Jueves 3 dic");
    expect(kitchenGroupTitle({ kind: "entrega", day: "2026-11-28" }, "2026-12-03")).toBe("Atrasado · Sábado 28 nov");
  });

  it("pone primero las ventas locales (la más antigua arriba) y luego los días de entrega", () => {
    const orders = [
      order({ id: "web-sab", source: "web", deliveryDay: "2026-12-05" }),
      order({ id: "loc-2", createdAt: "2026-12-03T20:10:00Z" }),
      order({ id: "web-jue", source: "web", deliveryDay: "2026-12-03" }),
      order({ id: "loc-1", createdAt: "2026-12-03T20:00:00Z" }),
    ];
    const groups = groupOrders(orders, "pendientes");
    expect(groups.map((g) => g.id)).toEqual(["local", "entrega-2026-12-03", "entrega-2026-12-05"]);
    expect(groups[0].orders.map((o) => o.id)).toEqual(["loc-1", "loc-2"]);
  });
});

describe("reparto de piezas en cocina", () => {
  it("multiplica el reparto por la cantidad", () => {
    expect(scaleSplit({ dumpling: 3, gyoza: 3 }, 2)).toEqual({ dumpling: 6, gyoza: 6 });
  });

  it("con una sola unidad no repite el total", () => {
    expect(describeItemSplit({ dumpling: 3, gyoza: 3 }, 1)).toEqual({ each: "3 dumplings y 3 gyozas", total: null });
  });

  it("con varias unidades muestra el total que hay que hacer", () => {
    expect(describeItemSplit({ dumpling: 4, gyoza: 2 }, 3)).toEqual({
      each: "4 dumplings y 2 gyozas",
      total: "12 dumplings y 6 gyozas",
    });
  });
});

describe("newOrderIds", () => {
  it("no avisa en la primera carga", () => {
    expect(newOrderIds(null, ["a", "b"])).toEqual([]);
  });

  it("avisa solo de los pedidos que no estaban", () => {
    expect(newOrderIds(new Set(["a", "b"]), ["a", "b", "c"])).toEqual(["c"]);
    expect(newOrderIds(new Set(["a", "b"]), ["b"])).toEqual([]);
  });
});

describe("relleno en cocina", () => {
  it("describe el relleno de cada pieza y el total por hacer si piden varios", async () => {
    const { describeItemFillings } = await import("./queue");
    expect(describeItemFillings({ Puerco: 4, Res: 2 }, 1)).toEqual({ each: "4 de puerco y 2 de res", total: null });
    expect(describeItemFillings({ Puerco: 4, Res: 2 }, 3)).toEqual({ each: "4 de puerco y 2 de res", total: "12 de puerco y 6 de res" });
  });

  it("con relleno por tipo dice cuántos dumplings y cuántas gyozas de cada relleno", async () => {
    const { describeItemFillings } = await import("./queue");
    const mix = { "dumpling|Res": 3, "gyoza|Puerco": 3 };
    expect(describeItemFillings(mix, 1)).toEqual({ each: "3 dumplings de res y 3 gyozas de puerco", total: null });
    expect(describeItemFillings(mix, 2)).toEqual({
      each: "3 dumplings de res y 3 gyozas de puerco",
      total: "6 dumplings de res y 6 gyozas de puerco",
    });
  });
});
