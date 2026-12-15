// @vitest-environment jsdom
import type { ReactNode } from "react";
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import type { MenuItem } from "@/types";
import { LAST_ORDER_KEY, ORDER_KEY } from "@/lib/orderStorage";
import { MenuProvider } from "./useMenu";
import { OrderProvider, useOrder } from "./useOrder";
import { buildLiveMenu } from "@/lib/menu/build";
import { codeMenuRows } from "@/lib/menu/fallback";

const plato: MenuItem = { id: "gd-6", name: "Plato de 6 piezas", price: 125, pieces: 6 };
const mitad = { dumpling: 3, gyoza: 3 };
const rollo: MenuItem = { id: "rp-3", name: "Rollo primavera (3 pzas.)", price: 90 };
// Mismo "tamaño" que otro paquete pero distinto id: antes del arreglo de ids compartían id y se mezclaban.
const paqueteRollos: MenuItem = { id: "pq-8", name: "8 gyozas/dumplings y 2 rollos primavera", price: 240, pieces: 8 };
const paqueteArroz: MenuItem = { id: "pa-8", name: "8 gyozas/dumplings y 1 porción de arroz", price: 190, pieces: 8 };

beforeEach(() => window.localStorage.clear());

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

  it("clear vacía los productos y la nota, pero conserva nombre, punto y pago", () => {
    const { result } = setup();
    act(() => {
      result.current.add(rollo);
      result.current.setDetails({ name: "Ana", pointId: "otro", payment: "efectivo", note: "Sin picante" });
    });
    act(() => result.current.clear());
    expect(result.current.lines).toEqual([]);
    expect(result.current.details).toMatchObject({ name: "Ana", pointId: "otro", payment: "efectivo", note: "" });
  });

  it("setDetails cambia solo los campos indicados", () => {
    const { result } = setup();
    act(() => result.current.setDetails({ name: "Ana" }));
    act(() => result.current.setDetails({ payment: "transferencia" }));
    expect(result.current.details).toMatchObject({ name: "Ana", payment: "transferencia", note: "" });
  });

  describe("guardado en el navegador", () => {
    it("guarda el pedido y lo recupera al volver a abrir la página", () => {
      const first = setup();
      act(() => {
        first.result.current.add(plato, mitad);
        first.result.current.add(rollo);
        first.result.current.setDetails({ name: "Ana" });
      });
      first.unmount();

      const second = setup();
      expect(second.result.current.quantityOf("gd-6")).toBe(1);
      expect(second.result.current.lines.find((l) => l.item.id === "gd-6")?.split).toEqual(mitad);
      expect(second.result.current.quantityOf("rp-3")).toBe(1);
      expect(second.result.current.details.name).toBe("Ana");
    });

    it("no guarda precios: al recuperar usa los del menú actual", () => {
      const first = setup();
      act(() => first.result.current.add(rollo));
      const raw = window.localStorage.getItem(ORDER_KEY)!;
      expect(raw).not.toContain("90");
      window.localStorage.setItem(ORDER_KEY, raw.replace('"quantity":1', '"quantity":2'));
      first.unmount();
      expect(setup().result.current.totalPrice).toBe(2 * 90);
    });

    it("descarta lo guardado que ya no es válido y no se rompe con datos corruptos", () => {
      window.localStorage.setItem(
        ORDER_KEY,
        JSON.stringify({
          lines: [
            { id: "producto-que-ya-no-existe", quantity: 1 },
            { id: "gd-6", quantity: 1, split: { dumpling: 1, gyoza: 1 } },
            { id: "rp-3", quantity: 2 },
          ],
          details: { name: "Ana", pointId: "lugar-inventado" },
        }),
      );
      const { result } = setup();
      expect(result.current.lines.map((l) => l.item.id)).toEqual(["rp-3"]);
      expect(result.current.details.pointId).toBe("");

      window.localStorage.setItem(ORDER_KEY, "{esto no es json");
      expect(setup().result.current.lines).toEqual([]);
    });

    it("vaciar todo borra lo guardado", () => {
      const { result } = setup();
      act(() => result.current.add(rollo));
      expect(window.localStorage.getItem(ORDER_KEY)).not.toBeNull();
      act(() => result.current.removeLine("rp-3"));
      expect(window.localStorage.getItem(ORDER_KEY)).toBeNull();
    });

    it("pedir de nuevo: carga el último pedido enviado sin el día ni la nota", () => {
      const first = setup();
      act(() => {
        first.result.current.add(plato, mitad);
        first.result.current.setDetails({ name: "Ana", dayKey: "2026-12-10", payment: "efectivo", note: "Sin picante" });
      });
      act(() => first.result.current.rememberOrder());
      expect(window.localStorage.getItem(LAST_ORDER_KEY)).not.toBeNull();
      act(() => first.result.current.clear());
      first.unmount();

      const second = setup();
      expect(second.result.current.hasLastOrder).toBe(true);
      act(() => second.result.current.repeatLastOrder());
      expect(second.result.current.quantityOf("gd-6")).toBe(1);
      expect(second.result.current.details).toMatchObject({ name: "Ana", payment: "efectivo", dayKey: "", note: "" });
    });

    it("sin pedido anterior no hay nada que repetir", () => {
      expect(setup().result.current.hasLastOrder).toBe(false);
    });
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

describe("useOrder con el menú de la base", () => {
  const withMenu = (change: (r: ReturnType<typeof codeMenuRows>) => void) => {
    const rows = codeMenuRows();
    change(rows);
    const live = buildLiveMenu(rows, "2026-12-13");
    const wrapper = ({ children }: { children: ReactNode }) => (
      <MenuProvider menu={live}>
        <OrderProvider>{children}</OrderProvider>
      </MenuProvider>
    );
    return renderHook(() => useOrder(), { wrapper });
  };
  const saved = (lines: { id: string; quantity: number }[]) =>
    window.localStorage.setItem(ORDER_KEY, JSON.stringify({ lines, details: { name: "", dayKey: "", pointId: "", payment: "", note: "" } }));

  it("las líneas de productos agotados se marcan en soldOutLines", () => {
    const { result } = withMenu((r) => {
      r.items.find((i) => i.id === "rp-3")!.status = "agotado";
    });
    act(() => result.current.add(rollo));
    expect(result.current.soldOutLines.map((l) => l.item.id)).toEqual(["rp-3"]);
  });

  it("un pedido guardado en el navegador se vuelve a leer con los precios de hoy y sin lo oculto", () => {
    saved([{ id: "rp-3", quantity: 2 }, { id: "ex-arroz", quantity: 1 }]);
    const { result } = withMenu((r) => {
      r.items.find((i) => i.id === "rp-3")!.price = 95;
      r.items.find((i) => i.id === "ex-arroz")!.status = "oculto";
    });
    expect(result.current.lines.map((l) => [l.item.id, l.item.price, l.quantity])).toEqual([["rp-3", 95, 2]]);
    expect(result.current.totalPrice).toBe(190);
  });

  it("sin MenuProvider usa el menú del código (todo disponible)", () => {
    const { result } = setup();
    act(() => result.current.add(rollo));
    expect(result.current.soldOutLines).toEqual([]);
  });
});

describe("useOrder con rellenos", () => {
  const menuWith = (res: "disponible" | "agotado" | "oculto") => {
    const r = structuredClone(codeMenuRows());
    r.fillings!.find((f) => f.id === "res")!.status = res;
    return buildLiveMenu(r, "2026-12-15");
  };
  const setupWith = (res: "disponible" | "agotado" | "oculto") => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <MenuProvider menu={menuWith(res)}>
        <OrderProvider>{children}</OrderProvider>
      </MenuProvider>
    );
    return renderHook(() => useOrder(), { wrapper });
  };

  it("con dos rellenos visibles no agrega un plato sin relleno (o con un relleno que no suma)", () => {
    const { result } = setupWith("disponible");
    act(() => {
      result.current.add(plato, mitad);
      result.current.add(plato, mitad, { "dumpling|puerco": 3 }); // faltan las gyozas
      result.current.add(plato, mitad, { "dumpling|puerco": 3, "gyoza|res": 4 }); // las gyozas no suman 3
      result.current.add(plato, mitad, { "dumpling|pollo": 3, "gyoza|res": 3 }); // relleno que no existe
      result.current.add(plato, mitad, { puerco: 6 }); // formato anterior
    });
    expect(result.current.lines).toEqual([]);
  });

  it("agrega con relleno; mismo reparto con otro relleno es otra línea; los productos sin piezas no piden relleno", () => {
    const { result } = setupWith("disponible");
    act(() => {
      result.current.add(plato, mitad, { "dumpling|puerco": 3, "gyoza|res": 3 });
      result.current.add(plato, mitad, { "gyoza|res": 3, "dumpling|puerco": 3 }); // mismo relleno, otro orden
      result.current.add(plato, mitad, { "dumpling|res": 3, "gyoza|puerco": 3 }); // mismos tipos, rellenos cruzados
      result.current.add(rollo);
    });
    expect(result.current.lines.map((l) => [l.key, l.quantity])).toEqual([
      ["gd-6|dumpling:3,gyoza:3|r:dumpling|puerco:3,gyoza|res:3", 2],
      ["gd-6|dumpling:3,gyoza:3|r:dumpling|res:3,gyoza|puerco:3", 1],
      ["rp-3", 1],
    ]);
  });

  it("un relleno que se agota después marca la línea como agotada (hay que quitarla para enviar)", () => {
    const { result, rerender } = setupWith("disponible");
    act(() => result.current.add(plato, mitad, { "dumpling|puerco": 3, "gyoza|res": 3 }));
    expect(result.current.soldOutLines).toEqual([]);
    // Se recarga con la res agotada: el pedido guardado se vuelve a leer
    const again = setupWith("agotado");
    void rerender;
    expect(again.result.current.soldOutLines.map((l) => l.key)).toEqual(["gd-6|dumpling:3,gyoza:3|r:dumpling|puerco:3,gyoza|res:3"]);
    expect(again.result.current.soldOutFillingNames(again.result.current.lines[0])).toEqual(["Res"]);
  });

  it("con un solo relleno visible todo funciona como antes (sin relleno)", () => {
    const { result } = setupWith("oculto");
    act(() => result.current.add(plato, mitad));
    expect(result.current.lines[0].fillings).toBeUndefined();
    expect(result.current.lines[0].key).toBe("gd-6|dumpling:3,gyoza:3");
  });
});
