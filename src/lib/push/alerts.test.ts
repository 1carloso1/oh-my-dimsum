import { describe, expect, it } from "vitest";
import { deliveryPoints } from "@/lib/data/schedule";
import type { DeliveryTimes } from "@/lib/deliveryTimes";
import { alertConfig, computeAlerts, type DueOrder } from "./alerts";

const sams = deliveryPoints.find((p) => p.label === "Sam's Club")!;
const depot = deliveryPoints.find((p) => p.label === "Office Depot")!;
const oxxo = deliveryPoints.find((p) => p.label === "OXXO de la Isabelica")!;
const lugar = (p: typeof sams) => `${p.label} (${p.city})`;

// Sábado 12 dic 2026 (los puntos entregan jueves y sábados)
const at = (h: number, m = 0, day = 12) => new Date(2026, 11, day, h, m);
const TODAY = "2026-12-12";
const times: DeliveryTimes = { defaults: { [sams.id]: "15:00", [depot.id]: "15:00", [oxxo.id]: "17:00" }, days: {} };
const order = (p: typeof sams, over: Partial<DueOrder> = {}): DueOrder => ({ deliveryDay: TODAY, deliveryPoint: lugar(p), status: "nueva", ...over });

describe("computeAlerts: recordatorio", () => {
  it("avisa 30 minutos antes con cuántos pedidos hay por entregar en ese punto", () => {
    const alerts = computeAlerts(at(14, 30), [order(sams), order(sams, { status: "lista" }), order(oxxo)], times);
    const sam = alerts.find((a) => a.key.includes(sams.id))!;
    expect(sam.message).toMatchObject({ title: "Hoy a las 3:00 pm: Sam's Club", body: "2 pedidos por entregar." });
    // OXXO es a las 5: todavía falta
    expect(alerts.some((a) => a.key.includes(oxxo.id))).toBe(false);
  });

  it("no avisa antes de la ventana, ni a la hora exacta, ni sin pedidos pendientes", () => {
    expect(computeAlerts(at(14, 29), [order(sams)], times)).toEqual([]);
    expect(computeAlerts(at(15, 0), [order(sams)], times)).toEqual([]);
    expect(computeAlerts(at(14, 45), [], times)).toEqual([]);
  });

  it("la clave es la misma en toda la ventana (así no se repite)", () => {
    const a = computeAlerts(at(14, 35), [order(sams)], times)[0].key;
    const b = computeAlerts(at(14, 55), [order(sams)], times)[0].key;
    expect(a).toBe(b);
  });
});

describe("computeAlerts: atrasado", () => {
  it("avisa pasada la tolerancia si siguen pedidos sin entregar", () => {
    expect(computeAlerts(at(15, 9), [order(sams)], times)).toEqual([]);
    const [late] = computeAlerts(at(15, 10), [order(sams)], times);
    expect(late.message).toMatchObject({ title: "Atrasado: Sam's Club", body: "Era a las 3:00 pm y faltan 1 pedido por entregar." });
  });

  it("se repite cada 30 minutos, máximo 3 veces, con una clave distinta cada vez", () => {
    const keys = [at(15, 10), at(15, 39), at(15, 40), at(16, 10), at(16, 40), at(18, 0)].map((d) => computeAlerts(d, [order(sams)], times)[0]?.key);
    expect(keys[0]).toBe(keys[1]);
    expect(new Set(keys.slice(0, 5).filter(Boolean)).size).toBe(3);
    expect(keys[4]).toBeUndefined(); // 16:40 ya es la 4ª ronda
    expect(keys[5]).toBeUndefined();
  });

  it("ya no avisa cuando todo está entregado o cancelado", () => {
    const done = [order(sams, { status: "entregada" }), order(sams, { status: "cancelada" })];
    expect(computeAlerts(at(15, 30), done, times)).toEqual([]);
  });
});

describe("computeAlerts: qué cuenta", () => {
  it("solo pedidos de hoy, en puntos fijos y con hora capturada", () => {
    const orders = [
      order(sams, { deliveryDay: "2026-12-17" }),
      order(sams, { deliveryPoint: "Venta local: Bazar" }),
      order(sams, { deliveryPoint: null }),
      order(oxxo),
    ];
    expect(computeAlerts(at(15, 30), orders, times)).toEqual([]);
    // Sin hora capturada para el OXXO no hay aviso aunque haya pedidos
    expect(computeAlerts(at(17, 30), [order(oxxo)], { defaults: {}, days: {} })).toEqual([]);
  });

  it("usa el ajuste del día en lugar de la hora de siempre", () => {
    const ajustado: DeliveryTimes = { ...times, days: { [TODAY]: { [sams.id]: "18:00" } } };
    expect(computeAlerts(at(15, 30), [order(sams)], ajustado)).toEqual([]);
    expect(computeAlerts(at(17, 40), [order(sams)], ajustado)[0].message.title).toBe("Hoy a las 6:00 pm: Sam's Club");
  });

  it("no avisa en un día en que el punto no entrega (por ejemplo, un miércoles con venta local)", () => {
    const miercoles = at(14, 40, 9);
    expect(computeAlerts(miercoles, [order(sams, { deliveryDay: "2026-12-09" })], times)).toEqual([]);
  });

  it("cada punto avisa por separado", () => {
    const alerts = computeAlerts(at(14, 40), [order(sams), order(depot)], times);
    expect(alerts.map((a) => a.message.title).sort()).toEqual(["Hoy a las 3:00 pm: Office Depot", "Hoy a las 3:00 pm: Sam's Club"]);
  });

  it("la configuración por defecto es 30 min antes, 10 de tolerancia, cada 30 min, 3 veces", () => {
    expect(alertConfig).toEqual({ reminderMin: 30, lateToleranceMin: 10, lateRepeatMin: 30, lateMaxAlerts: 3 });
  });
});

describe("computeAlerts: venta local (hora final)", () => {
  // Pedidos hechos HOY para hoy: solo existen con venta local activa
  const local = (over: Partial<DueOrder> = {}): DueOrder => ({
    deliveryDay: TODAY,
    deliveryPoint: "Recoger en la venta local: Bazar",
    status: "nueva",
    createdDay: TODAY,
    ...over,
  });
  const opts = { localEnd: "20:00" };

  it("recordatorio 30 min antes de la hora final con los pedidos de hoy por entregar", () => {
    const [a] = computeAlerts(at(19, 35), [local(), local({ status: "lista" })], { defaults: {}, days: {} }, opts);
    expect(a.message).toMatchObject({ title: "Venta local: termina a las 8:00 pm", body: "2 pedidos por entregar." });
    expect(a.key).toBe(`recordatorio:${TODAY}:venta-local:20:00`);
    expect(computeAlerts(at(19, 29), [local()], times, opts).filter((x) => x.key.includes("venta-local"))).toEqual([]);
  });

  it("atrasado después de la hora final, y se repite como los demás", () => {
    const [a] = computeAlerts(at(20, 10), [local()], times, opts).filter((x) => x.key.includes("venta-local"));
    expect(a.message).toMatchObject({ title: "Atrasado: venta local", body: "Terminaba a las 8:00 pm y faltan 1 pedido por entregar." });
    expect(a.key).toBe(`atrasado:${TODAY}:venta-local:20:00:0`);
    expect(computeAlerts(at(20, 40), [local()], times, opts).find((x) => x.key.includes("venta-local"))?.key).toBe(`atrasado:${TODAY}:venta-local:20:00:1`);
  });

  it("un pedido de hoy hecho hoy en un punto fijo cuenta en la venta local, no en la hora del punto", () => {
    // Sábado 3:30 pm: Sam's tiene su hora (3 pm) y ya pasó; este pedido NO debe dar "atrasado de Sam's"
    const delSams = local({ deliveryPoint: lugar(sams) });
    const alerts = computeAlerts(at(15, 40), [delSams], times, opts);
    expect(alerts.some((a) => a.key.includes(sams.id))).toBe(false);
    const tarde = computeAlerts(at(20, 15), [delSams], times, opts);
    expect(tarde.map((a) => a.message.title)).toEqual(["Atrasado: venta local"]);
  });

  it("los pedidos de siempre (hechos otro día) siguen con la hora de su punto aunque haya venta local", () => {
    const regular = order(sams, { createdDay: "2026-12-10" });
    const alerts = computeAlerts(at(14, 40), [regular, local()], times, opts);
    expect(alerts.map((a) => a.message.title)).toEqual(["Hoy a las 3:00 pm: Sam's Club"]);
  });

  it("sin hora final no hay avisos de venta local, y entregados/cancelados no cuentan", () => {
    expect(computeAlerts(at(19, 40), [local()], times)).toEqual([]);
    expect(computeAlerts(at(19, 40), [local({ status: "entregada" }), local({ status: "cancelada" })], times, opts)).toEqual([]);
  });
});
