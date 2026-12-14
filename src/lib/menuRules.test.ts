import { describe, expect, it } from "vitest";
import { deliveryPoints, entregas } from "@/lib/data/schedule";
import { resumenConHoras, type DeliveryTimes } from "@/lib/deliveryTimes";
import { anticipationText, buildMenuRules } from "./menuRules";

describe("anticipationText", () => {
  it("dice cuándo hay que pedir según los días de anticipación", () => {
    expect(anticipationText(0)).toBe("Puedes pedir el mismo día de tu entrega");
    expect(anticipationText(1)).toBe("Pide hasta el día anterior a tu entrega");
    expect(anticipationText(3)).toBe("Pide con 3 días de anticipación");
  });
});

describe("buildMenuRules", () => {
  it("da tres reglas: cuándo pedir, cuándo se entrega y cómo se paga", () => {
    const rules = buildMenuRules();
    expect(rules).toHaveLength(3);
    expect(rules[0]).toBe("Pide hasta el día anterior a tu entrega.");
    // el sitio usa espacios sin salto dentro de la hora para que "3 a 5 pm" no se parta en dos renglones
    expect(rules[1].replace(/\u00a0/g, " ")).toBe("Entregas: jueves y sábados, 3 a 5 pm.");
    expect(rules[2]).toBe("Pago en efectivo o transferencia.");
  });

  it("usa los horarios capturados en el panel", () => {
    const times: DeliveryTimes = { defaults: Object.fromEntries(deliveryPoints.map((p) => [p.id, "20:00"])), days: {} };
    const [, entregasRule] = buildMenuRules(times);
    expect(entregasRule).toBe(`Entregas: ${resumenConHoras(entregas, times).join("; ")}.`);
    expect(entregasRule).toMatch(/8\spm/);
  });
});
