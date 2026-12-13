import { describe, expect, it } from "vitest";
import { parseLocalSale, parseLocalSaleResponse, parseLocalSaleStatus } from "./localSale";

describe("parseLocalSale", () => {
  it("acepta día y lugar, recortando espacios y largo", () => {
    expect(parseLocalSale({ day: "2026-12-06", place: "  Bazar Plaza  " })).toEqual({ day: "2026-12-06", place: "Bazar Plaza", city: "" });
    expect(parseLocalSale({ day: "2026-12-06", place: "x".repeat(200) })!.place).toHaveLength(80);
    expect(parseLocalSale({ day: "2026-12-06" })).toEqual({ day: "2026-12-06", place: "", city: "" });
  });

  it("solo acepta una zona de entrega; cualquier otra cosa es 'Otra' (vacío)", () => {
    expect(parseLocalSale({ day: "2026-12-06", place: "Bazar", city: "Guadalupe, Zac." })!.city).toBe("Guadalupe, Zac.");
    expect(parseLocalSale({ day: "2026-12-06", place: "Bazar", city: " Zacatecas, Zac. " })!.city).toBe("Zacatecas, Zac.");
    expect(parseLocalSale({ day: "2026-12-06", city: "Fresnillo" })!.city).toBe("");
    expect(parseLocalSale({ day: "2026-12-06", city: 5 })!.city).toBe("");
  });

  it("descarta lo que no tiene forma", () => {
    for (const bad of [null, undefined, 5, "x", {}, { day: 5 }, { day: "hoy" }, { day: "2026-1-1" }]) {
      expect(parseLocalSale(bad), String(JSON.stringify(bad))).toBeNull();
    }
  });
});

describe("parseLocalSaleResponse", () => {
  it("lee { sale } y tolera respuestas raras", () => {
    expect(parseLocalSaleResponse({ sale: { day: "2026-12-06", place: "Plaza" } })).toEqual({ day: "2026-12-06", place: "Plaza", city: "" });
    expect(parseLocalSaleResponse({ sale: null })).toBeNull();
    expect(parseLocalSaleResponse(null)).toBeNull();
    expect(parseLocalSaleResponse("hola")).toBeNull();
  });
});

describe("parseLocalSaleStatus", () => {
  it("activa: fila de hoy sin ended_at", () => {
    expect(
      parseLocalSaleStatus([{ day: "2026-12-06", place: "Plaza", started_at: "2026-12-06T16:00:00Z", ended_at: null }], null),
    ).toEqual({ state: "on", place: "Plaza", city: "", since: "2026-12-06T16:00:00Z", endsAt: "" });
    expect(
      parseLocalSaleStatus([{ day: "2026-12-06", place: "", ends_at: "20:00:00", started_at: "2026-12-06T16:00:00Z", ended_at: null }], null),
    ).toMatchObject({ endsAt: "20:00" });
  });

  it("apagada: sin fila o con ended_at", () => {
    expect(parseLocalSaleStatus([], null)).toEqual({ state: "off" });
    expect(parseLocalSaleStatus(null, null)).toEqual({ state: "off" });
    expect(parseLocalSaleStatus([{ day: "2026-12-06", ended_at: "2026-12-06T22:00:00Z" }], null)).toEqual({ state: "off" });
  });

  it("no disponible si la consulta falla (p. ej. falta correr el SQL)", () => {
    expect(parseLocalSaleStatus(null, { message: "relation does not exist" })).toEqual({ state: "unavailable" });
  });
});
