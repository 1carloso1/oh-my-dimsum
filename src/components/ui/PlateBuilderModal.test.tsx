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
  it("con dos rellenos visibles pide gyoza/dumpling Y relleno, y no deja agregar hasta completar ambos", () => {
    setup("disponible");
    const forma = screen.getByRole("region", { name: "Gyoza o dumpling" });
    const relleno = screen.getByRole("region", { name: "Relleno" });
    expect(within(relleno).getByText("Carne de puerco con calabaza, zanahoria, apio y cebollín.")).toBeTruthy();
    expect(add().disabled).toBe(true);

    fireEvent.click(within(forma).getByRole("button", { name: "Mitad y mitad" }));
    expect(add().disabled).toBe(true); // falta el relleno
    expect(screen.getByText(/Falta elegir el relleno/)).toBeTruthy();

    fireEvent.click(within(relleno).getByRole("button", { name: "Solo puerco" }));
    expect(add().disabled).toBe(false);
    fireEvent.click(add());
    expect(cart()).toEqual(["gd-6|dumpling:3,gyoza:3|r:puerco:6"]);
  });

  it("el relleno se puede repartir pieza por pieza (4 de puerco y 2 de res)", () => {
    setup("disponible");
    const forma = screen.getByRole("region", { name: "Gyoza o dumpling" });
    const relleno = screen.getByRole("region", { name: "Relleno" });
    fireEvent.click(within(forma).getByRole("button", { name: "Solo gyozas" }));
    fireEvent.click(within(relleno).getByRole("button", { name: "Mitad y mitad" })); // 3 y 3
    fireEvent.click(within(relleno).getByRole("button", { name: "Agregar una pieza de relleno puerco" })); // 4 y 2
    expect(within(relleno).getByLabelText("4 de relleno puerco")).toBeTruthy();
    expect(within(relleno).getByLabelText("2 de relleno res")).toBeTruthy();
    fireEvent.click(add());
    expect(cart()).toEqual(["gd-6|gyoza:6|r:puerco:4,res:2"]);
  });

  it("con un solo relleno visible no pregunta el relleno: todo como antes", () => {
    setup("oculto");
    expect(screen.queryByRole("region", { name: "Relleno" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Mitad y mitad" }));
    fireEvent.click(add());
    expect(cart()).toEqual(["gd-6|dumpling:3,gyoza:3"]);
  });

  it("si la res está agotada se ve con su etiqueta, no se puede elegir y el puerco ya viene elegido", () => {
    setup("agotado");
    const relleno = screen.getByRole("region", { name: "Relleno" });
    expect(within(relleno).getByText("Agotado")).toBeTruthy();
    expect((within(relleno).getByRole("button", { name: "Agregar una pieza de relleno res" }) as HTMLButtonElement).disabled).toBe(true);
    expect(within(relleno).queryByRole("button", { name: "Mitad y mitad" })).toBeNull();
    fireEvent.click(within(screen.getByRole("region", { name: "Gyoza o dumpling" })).getByRole("button", { name: "Solo dumplings" }));
    expect(add().disabled).toBe(false);
    fireEvent.click(add());
    expect(cart()).toEqual(["gd-6|dumpling:6|r:puerco:6"]);
  });
});
