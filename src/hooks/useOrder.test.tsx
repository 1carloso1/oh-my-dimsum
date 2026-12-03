// @vitest-environment jsdom
import type { ReactNode } from "react";
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { MenuItem } from "@/types";
import { OrderProvider, useOrder } from "./useOrder";

const plato: MenuItem = { id: "gd-6", name: "Plato de 6 piezas", price: 125, pieces: 6 };
const mitad = { dumpling: 3, gyoza: 3 };
const rollo: MenuItem = { id: "rp-3", name: "Rollo primavera (3 pzas.)", price: 90 };
// Mismo "tamaño" que otro paquete pero distinto id: antes del arreglo de ids compartían id y se mezclaban.
const paqueteRollos: MenuItem = { id: "pq-8", name: "8 gyozas/dumplings y 2 rollos primavera", price: 240, pieces: 8 };
const paqueteArroz: MenuItem = { id: "pa-8", name: "8 gyozas/dumplings y 1 porción de arroz", price: 190, pieces: 8 };

function setup() {
  const wrapper = ({ children }: { children: ReactNode }) => <OrderProvider>{children}</OrderProvider>;
  return renderHook(() => useOrder(), { wrapper });
}

describe("useOrder", () => {
  it("empieza vacío", () => {
    const { result } = setup();
    expect(result.current.lines).toEqual([]);
    expect(result.current.totalItems).toBe(0);
    expect(result.current.totalPrice).toBe(0);
  });

  it("agrega y suma cantidades y total", () => {
    const { result } = setup();
    act(() => {
      result.current.add(plato, mitad);
      result.current.add(plato, mitad);
      result.current.add(rollo);
    });
    expect(result.current.quantityOf("gd-6")).toBe(2);
    expect(result.current.totalItems).toBe(3);
    expect(result.current.totalPrice).toBe(2 * 125 + 90);
  });

  it("el mismo plato con el mismo reparto es una sola línea; con otro reparto, otra línea", () => {
    const { result } = setup();
    act(() => {
      result.current.add(plato, { dumpling: 3, gyoza: 3 });
      result.current.add(plato, { gyoza: 3, dumpling: 3 });
      result.current.add(plato, { gyoza: 6 });
    });
    expect(result.current.lines).toHaveLength(2);
    expect(result.current.lines[0].quantity).toBe(2);
    expect(result.current.lines[0].split).toEqual({ dumpling: 3, gyoza: 3 });
    expect(result.current.quantityOf("gd-6")).toBe(3);
    expect(result.current.totalPrice).toBe(3 * 125);
  });

  it("un producto con piezas no se agrega sin un reparto válido", () => {
    const { result } = setup();
    act(() => {
      result.current.add(plato);
      result.current.add(plato, { dumpling: 2, gyoza: 3 });
      result.current.add(plato, { pastor: 6 });
    });
    expect(result.current.lines).toEqual([]);
  });

  it("un producto sin piezas (rollo, congelado) se agrega directo con su id como llave", () => {
    const { result } = setup();
    act(() => result.current.add(rollo));
    expect(result.current.lines[0].key).toBe("rp-3");
    expect(result.current.lines[0].split).toBeUndefined();
  });

  it("decrement baja de uno en uno y elimina la línea al llegar a cero", () => {
    const { result } = setup();
    act(() => {
      result.current.add(rollo);
      result.current.add(rollo);
    });
    act(() => result.current.decrement("rp-3"));
    expect(result.current.quantityOf("rp-3")).toBe(1);
    act(() => result.current.decrement("rp-3"));
    expect(result.current.lines).toEqual([]);
  });

  it("increment y decrement solo tocan la línea de su llave", () => {
    const { result } = setup();
    act(() => {
      result.current.add(plato, mitad);
      result.current.add(plato, { gyoza: 6 });
    });
    const [a, b] = result.current.lines;
    act(() => result.current.increment(a.key));
    expect(result.current.lines.find((l) => l.key === a.key)?.quantity).toBe(2);
    expect(result.current.lines.find((l) => l.key === b.key)?.quantity).toBe(1);
    act(() => result.current.decrement(b.key));
    expect(result.current.lines).toHaveLength(1);
    expect(result.current.quantityOf("gd-6")).toBe(2);
  });

  it("una llave inexistente no cambia nada", () => {
    const { result } = setup();
    act(() => result.current.add(rollo));
    act(() => {
      result.current.increment("no-existe");
      result.current.decrement("no-existe");
      result.current.removeLine("no-existe");
    });
    expect(result.current.quantityOf("rp-3")).toBe(1);
  });

  it("removeLine quita solo esa línea, sin importar la cantidad", () => {
    const { result } = setup();
    act(() => {
      result.current.add(plato, mitad);
      result.current.add(plato, mitad);
      result.current.add(plato, { gyoza: 6 });
      result.current.add(rollo);
    });
    act(() => result.current.removeLine(result.current.lines[0].key));
    expect(result.current.quantityOf("gd-6")).toBe(1);
    expect(result.current.quantityOf("rp-3")).toBe(1);
  });

  it("productos con distinto id nunca se mezclan en una línea", () => {
    const { result } = setup();
    act(() => {
      result.current.add(paqueteRollos, { gyoza: 8 });
      result.current.add(paqueteArroz, { gyoza: 8 });
    });
    expect(result.current.lines).toHaveLength(2);
    expect(result.current.totalPrice).toBe(240 + 190);
  });

  it("clear vacía el pedido y la nota", () => {
    const { result } = setup();
    act(() => {
      result.current.add(rollo);
      result.current.setNote("Sin picante");
    });
    act(() => result.current.clear());
    expect(result.current.lines).toEqual([]);
    expect(result.current.note).toBe("");
  });

  it("abre y cierra el resumen", () => {
    const { result } = setup();
    act(() => result.current.open());
    expect(result.current.isOpen).toBe(true);
    act(() => result.current.close());
    expect(result.current.isOpen).toBe(false);
  });

  it("abre y cierra la ventana de reparto", () => {
    const { result } = setup();
    expect(result.current.builderItem).toBeNull();
    act(() => result.current.openBuilder(plato));
    expect(result.current.builderItem).toEqual(plato);
    act(() => result.current.closeBuilder());
    expect(result.current.builderItem).toBeNull();
  });

  it("lanza un error claro fuera de <OrderProvider>", () => {
    expect(() => renderHook(() => useOrder())).toThrow(/OrderProvider/);
  });
});
