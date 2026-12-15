// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import type { MenuItem } from "@/types";
import { MenuProvider } from "@/hooks/useMenu";
import { OrderProvider, useOrder } from "@/hooks/useOrder";
import { buildLiveMenu } from "@/lib/menu/build";
import { codeMenuRows } from "@/lib/menu/fallback";
import { PlateBuilderModal } from "./PlateBuilderModal";

// jsdom no trae <dialog>.showModal
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
});
afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

const plato: MenuItem = { id: "gd-6", name: "Plato de 6 piezas", price: 125, pieces: 6 };

function Harness() {
  const { openBuilder, lines } = useOrder();
  return (
    <>
      <button onClick={() => openBuilder(plato)}>abrir</button>
      <ul aria-label="carrito">
        {lines.map((l) => (
          <li key={l.key}>{l.key}</li>
        ))}
      </ul>
      <PlateBuilderModal />
    </>
  );
}

function setup(res: "oculto" | "disponible" | "agotado") {
  const rows = structuredClone(codeMenuRows());
  rows.fillings!.find((f) => f.id === "res")!.status = res;
  render(
    <MenuProvider menu={buildLiveMenu(rows, "2026-12-15")}>
      <OrderProvider>
        <Harness />
      </OrderProvider>
    </MenuProvider>,
  );
  fireEvent.click(screen.getByText("abrir"));
}

const add = () => screen.getByRole("button", { name: /Agregar al pedido/ }) as HTMLButtonElement;
const cart = () => within(screen.getByRole("list", { name: "carrito" })).queryAllByRole("listitem").map((li) => li.textContent);

describe("armar un plato con relleno", () => {
  const forma = () => screen.getByRole("region", { name: "Gyoza o dumpling" });
  const de = (name: string) => screen.getByRole("region", { name });

  it("con dos rellenos visibles pide el relleno de CADA tipo de pieza y no deja agregar hasta completar todo", () => {
    setup("disponible");
    expect(add().disabled).toBe(true);

    fireEvent.click(within(forma()).getByRole("button", { name: "Mitad y mitad" })); // 3 dumplings y 3 gyozas
    expect(add().disabled).toBe(true);
    expect(screen.getByText(/Falta elegir el relleno de 3 dumplings/)).toBeTruthy();
    expect(within(de("Relleno de 3 dumplings")).getByText("Carne de puerco con calabaza, zanahoria, apio y cebollín.")).toBeTruthy();

    fireEvent.click(within(de("Relleno de 3 dumplings")).getByRole("button", { name: "Solo puerco" }));
    expect(add().disabled).toBe(true); // faltan las gyozas
    expect(screen.getByText(/Falta elegir el relleno de 3 gyozas/)).toBeTruthy();

    fireEvent.click(within(de("Relleno de 3 gyozas")).getByRole("button", { name: "Solo res" }));
    expect(add().disabled).toBe(false);
    fireEvent.click(add());
    expect(cart()).toEqual(["gd-6|dumpling:3,gyoza:3|r:dumpling|puerco:3,gyoza|res:3"]);
  });

  it("cada tipo se reparte pieza por pieza (de las 6 gyozas, 4 de puerco y 2 de res)", () => {
    setup("disponible");
    fireEvent.click(within(forma()).getByRole("button", { name: "Solo gyozas" }));
    expect(screen.queryByRole("region", { name: /Relleno de .* dumplings/ })).toBeNull();
    const relleno = de("Relleno de 6 gyozas");
    fireEvent.click(within(relleno).getByRole("button", { name: "Mitad y mitad" })); // 3 y 3
    fireEvent.click(within(relleno).getByRole("button", { name: "Agregar una pieza de relleno puerco en gyozas" })); // 4 y 2
    expect(within(relleno).getByLabelText("4 de relleno puerco en gyozas")).toBeTruthy();
    expect(within(relleno).getByLabelText("2 de relleno res en gyozas")).toBeTruthy();
    fireEvent.click(add());
    expect(cart()).toEqual(["gd-6|gyoza:6|r:gyoza|puerco:4,gyoza|res:2"]);
  });

  it("si cambia el reparto de gyoza/dumpling, el relleno que ya no cuadra se vuelve a elegir", () => {
    setup("disponible");
    fireEvent.click(within(forma()).getByRole("button", { name: "Solo gyozas" }));
    fireEvent.click(within(de("Relleno de 6 gyozas")).getByRole("button", { name: "Solo res" }));
    expect(add().disabled).toBe(false);
    fireEvent.click(within(forma()).getByRole("button", { name: "Mitad y mitad" }));
    // las gyozas bajaron de 6 a 3: su relleno se pide otra vez, y los dumplings también
    expect(add().disabled).toBe(true);
    expect(de("Relleno de 3 gyozas")).toBeTruthy();
    expect(de("Relleno de 3 dumplings")).toBeTruthy();
  });

  it("con un solo relleno visible no pregunta el relleno: todo como antes", () => {
    setup("oculto");
    expect(screen.queryByRole("region", { name: /Relleno/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Mitad y mitad" }));
    fireEvent.click(add());
    expect(cart()).toEqual(["gd-6|dumpling:3,gyoza:3"]);
  });

  it("si la res está agotada se ve con su etiqueta, no se puede elegir y el puerco ya viene elegido", () => {
    setup("agotado");
    fireEvent.click(within(forma()).getByRole("button", { name: "Solo dumplings" }));
    const relleno = de("Relleno de 6 dumplings");
    expect(within(relleno).getByText("Agotado")).toBeTruthy();
    expect((within(relleno).getByRole("button", { name: "Agregar una pieza de relleno res en dumplings" }) as HTMLButtonElement).disabled).toBe(true);
    expect(within(relleno).queryByRole("button", { name: "Mitad y mitad" })).toBeNull();
    expect(add().disabled).toBe(false);
    fireEvent.click(add());
    expect(cart()).toEqual(["gd-6|dumpling:6|r:dumpling|puerco:6"]);
  });
});
