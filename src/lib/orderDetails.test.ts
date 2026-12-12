import { describe, expect, it } from "vitest";
import type { OrderDetails } from "@/types";
import { deliveryPoints } from "@/lib/data/schedule";
import type { DeliveryDate } from "@/lib/deliveryDates";
import { describeOrderInfo, emptyDetails, sanitizeDetails, validateDetails } from "./orderDetails";

const dates: DeliveryDate[] = [
  { key: "2026-12-03", label: "Jueves 3 dic", weekday: 4 },
  { key: "2026-12-05", label: "Sábado 5 dic", weekday: 6 },
];
const punto = deliveryPoints[0];
const completo: OrderDetails = {
  name: "Ana",
  dayKey: "2026-12-05",
  pointId: punto.id,
  otherPlace: "",
  payment: "efectivo",
  note: "",
};

describe("validateDetails", () => {
  it("un pedido vacío pide nombre, día, punto y pago", () => {
    expect(Object.keys(validateDetails(emptyDetails, dates)).sort()).toEqual(["dayKey", "name", "payment", "pointId"]);
  });

  it("un pedido completo no tiene errores; la nota es opcional", () => {
    expect(validateDetails(completo, dates)).toEqual({});
  });

  it("el día debe aplicar al punto elegido", () => {
    // Mismo sábado, pero un punto que solo entrega los jueves no lo acepta.
    const p = deliveryPoints[0];
    const original = [...p.weekdays];
    p.weekdays.splice(0, p.weekdays.length, 4);
    try {
      expect(validateDetails(completo, dates).dayKey).toBeDefined();
      expect(validateDetails({ ...completo, dayKey: "2026-12-03" }, dates)).toEqual({});
    } finally {
      p.weekdays.splice(0, p.weekdays.length, ...original);
    }
  });

  it("el nombre no puede ser solo espacios", () => {
    expect(validateDetails({ ...completo, name: "   " }, dates).name).toBeDefined();
  });

  it("el día debe ser una de las fechas que se ofrecen (una fecha guardada que ya pasó no vale)", () => {
    expect(validateDetails({ ...completo, dayKey: "2026-11-26" }, dates).dayKey).toBeDefined();
    expect(validateDetails(completo, []).dayKey).toBeDefined();
  });

  it("con 'otra ubicación' exige escribir dónde", () => {
    const otro = { ...completo, pointId: "otro" };
    expect(validateDetails({ ...otro, otherPlace: "" }, dates).otherPlace).toBeDefined();
    expect(validateDetails({ ...otro, otherPlace: "Calle Hidalgo 12" }, dates)).toEqual({});
  });

  it("un punto inventado no vale", () => {
    expect(validateDetails({ ...completo, pointId: "lugar-inventado" }, dates).pointId).toBeDefined();
  });
});

describe("describeOrderInfo", () => {
  it("devuelve null si falta algo", () => {
    expect(describeOrderInfo(emptyDetails, dates)).toBeNull();
  });

  it("en un punto fijo: día con horario y lugar con ciudad", () => {
    const info = describeOrderInfo({ ...completo, name: "  Ana  " }, dates)!;
    expect(info.name).toBe("Ana");
    expect(info.delivery).toBe(`Sábado 5 dic, ${punto.hours}`);
    expect(info.place).toBe(`${punto.label} (${punto.city})`);
    expect(info.payment).toBe("Efectivo");
    expect(info.extraCost).toBe(false);
  });

  it("con la hora del punto capturada en el panel, el mensaje dice a qué hora (y el ajuste del día gana)", () => {
    const times = { defaults: { [punto.id]: "15:00" }, days: { "2026-12-05": { [punto.id]: "16:30" } } };
    expect(describeOrderInfo(completo, dates, times)!.delivery).toBe("Sábado 5 dic, a las 4:30 pm");
    expect(describeOrderInfo({ ...completo, dayKey: "2026-12-03" }, dates, times)!.delivery).toBe("Jueves 3 dic, a las 3:00 pm");
  });

  it("en otra ubicación: sin horario fijo, con aviso de disponibilidad y costo extra", () => {
    const info = describeOrderInfo({ ...completo, pointId: "otro", otherPlace: "Calle Hidalgo 12" }, dates)!;
    expect(info.delivery).toBe("Sábado 5 dic (horario por confirmar)");
    expect(info.place).toContain("Calle Hidalgo 12");
    expect(info.place).toMatch(/disponibilidad/);
    expect(info.extraCost).toBe(true);
  });
});

describe("sanitizeDetails", () => {
  it("ignora basura y recorta textos largos", () => {
    const d = sanitizeDetails({ name: "x".repeat(500), dayKey: "mañana", pointId: 7, payment: "bitcoin", note: null });
    expect(d.name).toHaveLength(60);
    expect(d.dayKey).toBe("");
    expect(d.pointId).toBe("");
    expect(d.payment).toBe("");
    expect(d.note).toBe("");
  });

  it("acepta valores válidos", () => {
    expect(sanitizeDetails(completo)).toEqual(completo);
    expect(sanitizeDetails(null)).toEqual(emptyDetails);
  });
});
