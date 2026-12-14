import { describe, expect, it } from "vitest";
import { modeOf, parseCategoryInput, parseItemInput, parseSheetInput, planMove, slugify, statusPatch, uniqueId } from "./admin";

describe("parseItemInput", () => {
  it("limpia y acepta un producto válido", () => {
    expect(parseItemInput({ name: "  Gyoza   rica ", price: "$125", description: "  a\n\n  b  ", pieces: "" })).toEqual({
      ok: true,
      value: { name: "Gyoza rica", price: 125, description: "a\nb", pieces: null },
    });
    expect(parseItemInput({ name: "X", price: 10, pieces: 6 })).toMatchObject({ ok: true, value: { pieces: 6 } });
  });
  it("rechaza lo que no es un precio de pesos enteros", () => {
    for (const price of ["", "12.5", "1e3", "-1", "0", "diez", "100001", null, undefined, {}]) {
      expect(parseItemInput({ name: "X", price }), String(price)).toMatchObject({ ok: false });
    }
  });
  it("rechaza nombre vacío, largo o que no es texto", () => {
    expect(parseItemInput({ name: "", price: "1" })).toMatchObject({ ok: false });
    expect(parseItemInput({ name: "a".repeat(101), price: "1" })).toMatchObject({ ok: false });
    expect(parseItemInput({ name: 5, price: "1" })).toMatchObject({ ok: false });
    expect(parseItemInput(null)).toMatchObject({ ok: false });
  });
  it("las piezas: vacío = ninguna; entre 1 y 100", () => {
    expect(parseItemInput({ name: "X", price: "1", pieces: "0" })).toMatchObject({ ok: false });
    expect(parseItemInput({ name: "X", price: "1", pieces: "101" })).toMatchObject({ ok: false });
    expect(parseItemInput({ name: "X", price: "1", pieces: "2.5" })).toMatchObject({ ok: false });
  });
});

describe("parseCategoryInput / parseSheetInput", () => {
  it("categoría", () => {
    expect(parseCategoryInput({ title: " Bebidas ", description: "", tone: "ice" })).toEqual({ ok: true, value: { title: "Bebidas", description: "", tone: "ice" } });
    expect(parseCategoryInput({ title: "B", tone: "morado" })).toMatchObject({ ok: false });
    expect(parseCategoryInput({ title: "", tone: "ice" })).toMatchObject({ ok: false });
    expect(parseCategoryInput({ title: "B", tone: "ice", description: "a".repeat(401) })).toMatchObject({ ok: false });
  });
  it("hoja", () => {
    expect(parseSheetInput({ label: " Postres " })).toEqual({ ok: true, value: { label: "Postres" } });
    expect(parseSheetInput({ label: "" })).toMatchObject({ ok: false });
    expect(parseSheetInput({ label: "a".repeat(41) })).toMatchObject({ ok: false });
  });
});

describe("estado", () => {
  it("statusPatch", () => {
    expect(statusPatch("hoy", "2026-12-14")).toEqual({ status: "agotado", sold_out_until: "2026-12-14" });
    expect(statusPatch("agotado", "2026-12-14")).toEqual({ status: "agotado", sold_out_until: null });
    expect(statusPatch("oculto", "2026-12-14")).toEqual({ status: "oculto", sold_out_until: null });
    expect(statusPatch("disponible", "2026-12-14")).toEqual({ status: "disponible", sold_out_until: null });
    expect(statusPatch("xx", "2026-12-14")).toBeNull();
  });
  it("modeOf: un 'agotado hoy' de un día pasado se muestra como disponible", () => {
    expect(modeOf("disponible", null, "2026-12-14")).toBe("disponible");
    expect(modeOf("agotado", null, "2026-12-14")).toBe("agotado");
    expect(modeOf("agotado", "2026-12-14", "2026-12-14")).toBe("hoy");
    expect(modeOf("agotado", "2026-12-13", "2026-12-14")).toBe("disponible");
    expect(modeOf("oculto", null, "2026-12-14")).toBe("oculto");
  });
});

describe("slugify / uniqueId", () => {
  it("ids válidos para la base", () => {
    for (const t of ["Gyoza de queso", "Ñoquis & más", "  --  ", "🥟", "a".repeat(80), "Rollo (3 pzas.)"]) {
      expect(slugify(t)).toMatch(/^[a-z0-9][a-z0-9-]{0,39}$/);
    }
    expect(slugify("Rollo (3 pzas.)")).toBe("rollo-3-pzas");
  });
  it("no repite ids", () => {
    expect(uniqueId("a", new Set())).toBe("a");
    expect(uniqueId("a", new Set(["a"]))).toBe("a-2");
    expect(uniqueId("a", new Set(["a", "a-2"]))).toBe("a-3");
  });
});

describe("planMove", () => {
  const s = [{ id: "a", position: 10 }, { id: "b", position: 20 }, { id: "c", position: 30 }];
  it("intercambia con la vecina y renumera solo lo que cambia", () => {
    expect(planMove(s, "b", "up")).toEqual([{ id: "b", position: 10 }, { id: "a", position: 20 }]);
    expect(planMove(s, "b", "down")).toEqual([{ id: "c", position: 20 }, { id: "b", position: 30 }]);
  });
  it("en la orilla o con un id desconocido no cambia nada", () => {
    expect(planMove(s, "a", "up")).toEqual([]);
    expect(planMove(s, "c", "down")).toEqual([]);
    expect(planMove(s, "z", "up")).toEqual([]);
  });
  it("con posiciones repetidas las separa", () => {
    const tie = [{ id: "a", position: 0 }, { id: "b", position: 0 }, { id: "c", position: 0 }];
    const moved = planMove(tie, "c", "up");
    expect(new Set(moved.map((m) => m.position)).size).toBe(moved.length);
  });
});
