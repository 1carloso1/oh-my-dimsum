import { describe, expect, it } from "vitest";
import { menu } from "./menu";
import { menuSheets } from "./menuSheets";

describe("hojas del menú", () => {
  const usados = menuSheets.flatMap((s) => s.categoryIds);

  it("todas las categorías de menu.ts aparecen en alguna hoja", () => {
    const faltantes = menu.map((c) => c.id).filter((id) => !usados.includes(id));
    expect(faltantes).toEqual([]);
  });

  it("cada categoría aparece en una sola hoja y existe en menu.ts", () => {
    expect(new Set(usados).size).toBe(usados.length);
    const existentes = menu.map((c) => c.id);
    expect(usados.filter((id) => !existentes.includes(id))).toEqual([]);
  });

  it("los ids de las hojas son únicos y tienen etiqueta", () => {
    const ids = menuSheets.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of menuSheets) expect(s.label.trim(), `hoja sin etiqueta: ${s.id}`).not.toBe("");
  });

  it("las fotos de cada hoja tienen texto alternativo, tamaño y no se repiten", () => {
    const todas = menuSheets.flatMap((s) => s.photos ?? []);
    for (const f of todas) {
      expect(f.alt.trim(), `foto sin alt: ${f.src}`).not.toBe("");
      expect(f.width > 0 && f.height > 0, `tamaño inválido: ${f.src}`).toBe(true);
    }
    for (const s of menuSheets) {
      const srcs = (s.photos ?? []).map((f) => f.src);
      expect(new Set(srcs).size, `fotos repetidas en la hoja ${s.id}`).toBe(srcs.length);
    }
  });
});
