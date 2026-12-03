// @vitest-environment jsdom
import type { ReactNode } from "react";
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { MenuItem } from "@/types";
import { OrderProvider, useOrder } from "./useOrder";

const plato: MenuItem = { id: "gd-6", name: "Plato de 6 piezas", price: 125 };
const rollo: MenuItem = { id: "rp-3", name: "Rollo primavera (3 pzas.)", price: 90 };
// Mismo "tamaño" que otro paquete pero distinto id: antes del arreglo de ids compartían id y se mezclaban.
const paqueteRollos: MenuItem = { id: "pq-8", name: "8 gyozas/dumplings y 2 rollos primavera", price: 240 };
const paqueteArroz: MenuItem = { id: "pa-8", name: "8 gyozas/dumplings y 1 porción de arroz", price: 190 };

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
      result.current.add(plato);
      result.current.add(plato);
      result.current.add(rollo);
    });
    expect(result.current.quantityOf("gd-6")).toBe(2);
    expect(result.current.totalItems).toBe(3);
    expect(result.current.totalPrice).toBe(2 * 125 + 90);
  });

  it("quitar baja de uno en uno y elimina la línea al llegar a cero", () => {
    const { result } = setup();
    act(() => {
      result.current.add(plato);
      result.current.add(plato);
    });
    act(() => result.current.remove(plato));
    expect(result.current.quantityOf("gd-6")).toBe(1);
    act(() => result.current.remove(plato));
    expect(result.current.lines).toEqual([]);
  });

  it("removeLine quita la línea completa", () => {
    const { result } = setup();
    act(() => {
      result.current.add(plato);
      result.current.add(plato);
      result.current.add(rollo);
    });
    act(() => result.current.removeLine(plato));
    expect(result.current.quantityOf("gd-6")).toBe(0);
    expect(result.current.quantityOf("rp-3")).toBe(1);
  });

  it("productos con distinto id nunca se mezclan en una línea", () => {
    const { result } = setup();
    act(() => {
      result.current.add(paqueteRollos);
      result.current.add(paqueteArroz);
    });
    expect(result.current.lines).toHaveLength(2);
    expect(result.current.totalPrice).toBe(240 + 190);
  });

  it("clear vacía el pedido y la nota", () => {
    const { result } = setup();
    act(() => {
      result.current.add(plato);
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

  it("lanza un error claro fuera de <OrderProvider>", () => {
    expect(() => renderHook(() => useOrder())).toThrow(/OrderProvider/);
  });
});
