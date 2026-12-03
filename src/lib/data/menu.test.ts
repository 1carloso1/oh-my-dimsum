import { describe, expect, it } from "vitest";
import { menu } from "./menu";

const items = menu.flatMap((cat) => cat.items);

describe("menú", () => {
  it("no repite ids de productos (el pedido se agrupa por id)", () => {
    const repetidos = items.map((i) => i.id).filter((id, idx, todos) => todos.indexOf(id) !== idx);
    expect(repetidos).toEqual([]);
  });

  it("no repite ids de categorías", () => {
    const ids = menu.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("los ids son simples: minúsculas, números y guiones (sin espacios)", () => {
    for (const id of [...menu.map((c) => c.id), ...items.map((i) => i.id)]) {
      expect(id, `id inválido: "${id}"`).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    }
  });

  it("cada categoría tiene productos y cada producto tiene nombre y precio entero positivo", () => {
    for (const cat of menu) {
      expect(cat.items.length, `categoría vacía: ${cat.id}`).toBeGreaterThan(0);
      for (const item of cat.items) {
        expect(item.name.trim(), `sin nombre: ${item.id}`).not.toBe("");
        expect(Number.isInteger(item.price) && item.price > 0, `precio inválido: ${item.id}`).toBe(true);
      }
    }
  });

  it("los congelados son paquetes fijos: no se reparten piezas", () => {
    const congelados = menu.find((c) => c.id === "congelados");
    expect(congelados).toBeDefined();
    for (const item of congelados!.items) expect(item.pieces, `congelado con piezas: ${item.id}`).toBeUndefined();
  });

  it("los platos, paquetes y la pieza extra sí reparten piezas (enteros positivos)", () => {
    const conPiezas = items.filter((i) => i.pieces !== undefined);
    expect(conPiezas.map((i) => i.id).sort()).toEqual(
      ["ex-pieza", "gd-12", "gd-6", "gd-8", "pa-12", "pa-6", "pa-8", "pq-12", "pq-6", "pq-8"].sort(),
    );
    for (const i of conPiezas) expect(Number.isInteger(i.pieces) && i.pieces! > 0, `piezas inválidas: ${i.id}`).toBe(true);
  });
});
