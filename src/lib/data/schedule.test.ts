import { describe, expect, it } from "vitest";
import { OTHER_POINT_ID, deliveryPoints, describeWeekdays, entregas } from "./schedule";

describe("entregas", () => {
  it("cada horario tiene días de la semana válidos (0 a 6)", () => {
    for (const e of entregas) {
      expect(e.weekdays.length, `sin días: ${e.days}`).toBeGreaterThan(0);
      for (const d of e.weekdays) expect(Number.isInteger(d) && d >= 0 && d <= 6).toBe(true);
    }
  });

  it("los puntos de entrega tienen ids únicos, simples y distintos de la opción 'otro'", () => {
    const ids = deliveryPoints.map((p) => p.id);
    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(id).not.toBe(OTHER_POINT_ID);
    }
  });

  it("hay un punto por cada lugar de las zonas", () => {
    const lugares = entregas.flatMap((e) => e.zones.flatMap((z) => z.places));
    expect(deliveryPoints.map((p) => p.label)).toEqual(lugares);
  });

  it("el texto de los días se genera de `weekdays`", () => {
    expect(describeWeekdays([4, 6])).toBe("jueves y sábados");
    expect(describeWeekdays([6, 4])).toBe("jueves y sábados");
    expect(describeWeekdays([1, 3, 5])).toBe("lunes, miércoles y viernes");
    expect(describeWeekdays([0])).toBe("domingos");
    for (const e of entregas) expect(e.days).toBe(describeWeekdays(e.weekdays));
  });

  it("cada punto hereda los días y el horario de su bloque", () => {
    for (const e of entregas) {
      for (const label of e.zones.flatMap((z) => z.places)) {
        const p = deliveryPoints.find((x) => x.label === label)!;
        expect(p.weekdays).toEqual(e.weekdays);
        expect(p.hours).toBe(e.hours);
      }
    }
  });
});
