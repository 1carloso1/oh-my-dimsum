import { describe, expect, it } from "vitest";
import type { DeliveryPoint, Entrega } from "@/types";
import { datesForPoint, upcomingDeliveryDates } from "./deliveryDates";

const jueSab: Entrega[] = [{ days: "jueves y sábados", weekdays: [4, 6], hours: "3 a 5 pm", zones: [] }];
// 2 dic 2026 es miércoles.
const miercoles = new Date(2026, 11, 2, 22, 30);

describe("upcomingDeliveryDates", () => {
  it("ofrece solo el jueves y el sábado más cercanos, en orden de fecha", () => {
    const dates = upcomingDeliveryDates(miercoles, jueSab, 1, 1);
    expect(dates.map((d) => d.key)).toEqual(["2026-12-03", "2026-12-05"]);
    expect(dates.map((d) => d.label)).toEqual(["Jueves 3 dic", "Sábado 5 dic"]);
    expect(dates.map((d) => d.weekday)).toEqual([4, 6]);
  });

  it("el mismo día de la entrega ya no cuenta (hasta el día anterior): el jueves pasa al siguiente", () => {
    const jueves = new Date(2026, 11, 3, 9, 0);
    expect(upcomingDeliveryDates(jueves, jueSab, 1, 1).map((d) => d.key)).toEqual(["2026-12-05", "2026-12-10"]);
  });

  it("con más anticipación se recorren las fechas", () => {
    expect(upcomingDeliveryDates(miercoles, jueSab, 2, 1).map((d) => d.key)).toEqual(["2026-12-05", "2026-12-10"]);
  });

  it("puede ofrecer más de una fecha por día", () => {
    expect(upcomingDeliveryDates(miercoles, jueSab, 1, 2).map((d) => d.key)).toEqual([
      "2026-12-03",
      "2026-12-05",
      "2026-12-10",
      "2026-12-12",
    ]);
  });

  it("cruza fin de mes y de año", () => {
    const dates = upcomingDeliveryDates(new Date(2026, 11, 30), jueSab, 1, 1);
    expect(dates.map((d) => d.key)).toEqual(["2026-12-31", "2027-01-02"]);
  });

  it("agregar un día en `weekdays` agrega su fecha sin tocar nada más", () => {
    const conViernes: Entrega[] = [{ ...jueSab[0], weekdays: [4, 5, 6] }];
    expect(upcomingDeliveryDates(miercoles, conViernes, 1, 1).map((d) => d.label)).toEqual([
      "Jueves 3 dic",
      "Viernes 4 dic",
      "Sábado 5 dic",
    ]);
  });

  it("une los días de varios horarios y no repite días", () => {
    const varios: Entrega[] = [
      { days: "jueves", weekdays: [4], hours: "3 a 5 pm", zones: [] },
      { days: "jueves y domingos", weekdays: [4, 0], hours: "10 am a 12 pm", zones: [] },
    ];
    expect(upcomingDeliveryDates(miercoles, varios, 1, 1).map((d) => d.weekday)).toEqual([4, 0]);
  });

  it("sin días configurados no se cuelga ni devuelve fechas", () => {
    expect(upcomingDeliveryDates(miercoles, [], 1, 1)).toEqual([]);
  });
});

describe("datesForPoint", () => {
  const dates = upcomingDeliveryDates(miercoles, [{ ...jueSab[0], weekdays: [4, 5, 6] }], 1, 1);
  const soloSabado: DeliveryPoint = { id: "x", label: "X", city: "Y", weekdays: [6], hours: "10 am" };

  it("un punto ofrece solo los días que le tocan", () => {
    expect(datesForPoint(dates, soloSabado).map((d) => d.label)).toEqual(["Sábado 5 dic"]);
  });

  it("sin punto fijo (aún sin elegir u otra ubicación) se ofrecen todas", () => {
    expect(datesForPoint(dates, undefined)).toHaveLength(3);
  });
});
