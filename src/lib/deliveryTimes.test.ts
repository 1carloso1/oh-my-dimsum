import { describe, expect, it } from "vitest";
import { deliveryPoints, entregas } from "@/lib/data/schedule";
import {
  entregasParaFaqConHoras,
  formatHour,
  hoursText,
  noTimes,
  normalizeTime,
  parseDeliveryTimes,
  parseHoursRange,
  formatRange,
  placeGroups,
  readDeliveryTimes,
  resumenConHoras,
  scheduleHours,
  timeFor,
  type DeliveryTimes,
  type DeliveryTimesReader,
} from "./deliveryTimes";

const sams = deliveryPoints.find((p) => p.label === "Sam's Club")!;
const depot = deliveryPoints.find((p) => p.label === "Office Depot")!;
const oxxo = deliveryPoints.find((p) => p.label === "OXXO de la Isabelica")!;

const todos: DeliveryTimes = { defaults: { [depot.id]: "15:00", [sams.id]: "15:00", [oxxo.id]: "17:00" }, days: {} };

describe("normalizeTime y formatHour", () => {
  it("acepta HH:MM y HH:MM:00 de Postgres, y rechaza lo demás", () => {
    expect(normalizeTime("15:00")).toBe("15:00");
    expect(normalizeTime("15:00:00")).toBe("15:00");
    for (const bad of ["24:00", "9:00", "15:60", "15:00:30", "", "tres", 3, null, undefined]) expect(normalizeTime(bad)).toBeNull();
  });

  it("escribe la hora en 12 horas", () => {
    expect(formatHour("15:00")).toBe("3:00 pm");
    expect(formatHour("17:30")).toBe("5:30 pm");
    expect(formatHour("00:05")).toBe("12:05 am");
    expect(formatHour("12:00")).toBe("12:00 pm");
    expect(formatHour("09:00")).toBe("9:00 am");
  });
});

describe("parseDeliveryTimes", () => {
  it("se queda solo con puntos que existen, horas válidas y fechas bien escritas", () => {
    const t = parseDeliveryTimes({
      defaults: { [sams.id]: "15:00:00", inventado: "10:00", [oxxo.id]: "25:00" },
      days: { "2026-12-17": { [oxxo.id]: "18:00", inventado: "10:00" }, "17/12": { [oxxo.id]: "18:00" } },
    });
    expect(t).toEqual({ defaults: { [sams.id]: "15:00" }, days: { "2026-12-17": { [oxxo.id]: "18:00" } } });
  });

  it("con basura regresa vacío", () => {
    for (const raw of [null, undefined, 5, "x", [], { defaults: 3, days: "x" }]) expect(parseDeliveryTimes(raw)).toEqual(noTimes);
  });
});

describe("timeFor y hoursText", () => {
  const t: DeliveryTimes = { defaults: { [oxxo.id]: "17:00" }, days: { "2026-12-17": { [oxxo.id]: "18:00" } } };

  it("el ajuste del día gana a la hora de siempre", () => {
    expect(timeFor(t, oxxo.id, "2026-12-17")).toBe("18:00");
    expect(timeFor(t, oxxo.id, "2026-12-19")).toBe("17:00");
    expect(timeFor(t, sams.id, "2026-12-19")).toBeNull();
  });

  it("sin hora capturada se queda con el horario general del punto", () => {
    expect(hoursText(oxxo, "2026-12-17", t)).toBe("a las 6:00 pm");
    expect(hoursText(oxxo, "2026-12-19", t)).toBe("a las 5:00 pm");
    expect(hoursText(sams, "2026-12-19", t)).toBe(sams.hours);
    expect(hoursText(sams, "2026-12-19", noTimes)).toBe("3 a 5 pm");
  });
});

describe("textos para la página", () => {
  it("sin horas capturadas todo sigue igual que antes", () => {
    expect(resumenConHoras(entregas, noTimes)).toEqual(entregas.map((e) => `${e.days}, ${e.hours.replace(/ /g, " ")}`));
    expect(scheduleHours(entregas[0], noTimes)).toBe(entregas[0].hours);
    expect(entregasParaFaqConHoras(entregas, noTimes)).toContain(`de ${entregas[0].hours}.`);
  });

  it("con todas las horas capturadas el resumen va de la más próxima a la más lejana", () => {
    expect(scheduleHours(entregas[0], todos)).toBe("3 a 5 pm");
    expect(scheduleHours(entregas[0], { defaults: { ...todos.defaults, [oxxo.id]: "20:00" }, days: {} })).toBe("3 a 8 pm");
    expect(placeGroups("Guadalupe, Zac.", ["Office Depot", "Sam's Club"], todos)).toEqual(["Office Depot y Sam's Club (3:00 pm)"]);
    expect(placeGroups("Zacatecas, Zac.", ["OXXO de la Isabelica"], todos)).toEqual(["OXXO de la Isabelica (5:00 pm)"]);
    const faq = entregasParaFaqConHoras(entregas, todos);
    expect(faq).toContain("Guadalupe, Zac.: Office Depot y Sam's Club (3:00 pm).");
    expect(faq).toContain("Zacatecas, Zac.: OXXO de la Isabelica (5:00 pm).");
  });

  it("con horas a medias, el punto sin hora cuenta con el horario general (3 a 5 pm) y se ve así en la lista", () => {
    // Solo OXXO a las 8 pm; Office Depot y Sam's Club siguen con el general 3 a 5 pm
    const parcial: DeliveryTimes = { defaults: { [oxxo.id]: "20:00" }, days: {} };
    expect(scheduleHours(entregas[0], parcial)).toBe("3 a 8 pm");
    expect(placeGroups("Guadalupe, Zac.", ["Office Depot", "Sam's Club"], parcial)).toEqual(["Office Depot y Sam's Club (3 a 5 pm)"]);
    // Dos con hora y uno sin ella
    const dos: DeliveryTimes = { defaults: { [depot.id]: "16:00", [oxxo.id]: "20:00" }, days: {} };
    expect(scheduleHours(entregas[0], dos)).toBe("3 a 8 pm");
    expect(placeGroups("Guadalupe, Zac.", ["Office Depot", "Sam's Club"], dos)).toEqual(["Sam's Club (3 a 5 pm)", "Office Depot (4:00 pm)"]);
    expect(entregasParaFaqConHoras(entregas, dos)).toContain("Jueves y sábados, de 3 a 8 pm.");
  });

  it("una hora más temprana que el general también amplía el rango, y con minutos se escriben", () => {
    expect(scheduleHours(entregas[0], { defaults: { [oxxo.id]: "10:30" }, days: {} })).toBe("10:30 am a 5 pm");
    expect(scheduleHours(entregas[0], { defaults: { [oxxo.id]: "17:45" }, days: {} })).toBe("3 a 5:45 pm");
    expect(resumenConHoras(entregas, { defaults: { [oxxo.id]: "20:00" }, days: {} })).toEqual([
      `${entregas[0].days}, ${"3 a 8 pm".replace(/ /g, "\u00A0")}`,
    ]);
  });
});

describe("parseHoursRange y formatRange", () => {
  it("lee los horarios generales de uso común", () => {
    expect(parseHoursRange("3 a 5 pm")).toEqual([900, 1020]);
    expect(parseHoursRange("10 a 2 pm")).toEqual([600, 840]);
    expect(parseHoursRange("9:30 am a 1 pm")).toEqual([570, 780]);
    expect(parseHoursRange("12 a 3 pm")).toEqual([720, 900]);
  });
  it("devuelve null con textos que no entiende", () => {
    for (const t of ["por la tarde", "", "3 pm", "5 a 3 pm x", "13 a 15 pm"]) expect(parseHoursRange(t)).toBeNull();
  });
  it("escribe el rango sin repetir am/pm ni :00", () => {
    expect(formatRange("15:00", "20:00")).toBe("3 a 8 pm");
    expect(formatRange("10:00", "14:00")).toBe("10 am a 2 pm");
    expect(formatRange("15:00", "15:00")).toBe("3 pm");
    expect(formatRange("15:30", "20:00")).toBe("3:30 a 8 pm");
  });
});

describe("readDeliveryTimes", () => {
  const reader = (tables: Record<string, { data?: unknown; error?: string }>): DeliveryTimesReader & { filters: string[] } => {
    const filters: string[] = [];
    return {
      filters,
      from(table) {
        const result = { data: tables[table].data ?? null, error: tables[table].error ? { message: tables[table].error! } : null };
        const q = {
          gte: (c: string, v: string) => (filters.push(`${table}.${c}>=${v}`), q),
          then: (ok: (r: typeof result) => unknown) => Promise.resolve(result).then(ok),
        };
        return { select: () => q as never };
      },
    };
  };

  it("arma los horarios con lo que regresa la base (hora en HH:MM:SS) y pide solo de hoy en adelante", async () => {
    const db = reader({
      delivery_point_times: { data: [{ point_id: sams.id, at: "15:00:00" }] },
      delivery_day_times: { data: [{ day: "2026-12-17", point_id: oxxo.id, at: "18:00:00" }] },
    });
    const { times, error } = await readDeliveryTimes(db, "2026-12-12");
    expect(error).toBeNull();
    expect(times).toEqual({ defaults: { [sams.id]: "15:00" }, days: { "2026-12-17": { [oxxo.id]: "18:00" } } });
    expect(db.filters).toEqual(["delivery_day_times.day>=2026-12-12"]);
  });

  it("si faltan las tablas regresa vacío con el error (la página sigue con el horario general)", async () => {
    const { times, error } = await readDeliveryTimes(
      reader({ delivery_point_times: { error: "relation does not exist" }, delivery_day_times: { error: "relation does not exist" } }),
      "2026-12-12",
    );
    expect(times).toEqual(noTimes);
    expect(error).toMatch(/does not exist/);
  });
});
