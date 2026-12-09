// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { TestimoniosCarousel } from "./TestimoniosCarousel";

const scrollBy = vi.fn();

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
      unobserve() {}
    },
  );
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("reduce"),
    media: query,
    addEventListener() {},
    removeEventListener() {},
  }));
  Element.prototype.scrollBy = scrollBy as unknown as typeof Element.prototype.scrollBy;
  // jsdom no calcula medidas: simulamos un carril de 1000 px de contenido en 300 px visibles (hay más reseñas por ver).
  Object.defineProperty(HTMLElement.prototype, "scrollWidth", { configurable: true, value: 1000 });
  Object.defineProperty(HTMLElement.prototype, "clientWidth", { configurable: true, value: 300 });
});

afterEach(() => {
  cleanup();
  scrollBy.mockReset();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(HTMLElement.prototype, "scrollWidth");
  Reflect.deleteProperty(HTMLElement.prototype, "clientWidth");
});

function renderCarousel() {
  return render(
    <TestimoniosCarousel label="Reseñas de clientes">
      <li>Una</li>
      <li>Dos</li>
      <li>Tres</li>
      <li>Cuatro</li>
    </TestimoniosCarousel>,
  );
}

describe("TestimoniosCarousel", () => {
  it("muestra todas las reseñas dentro de una lista con nombre accesible y enfocable", () => {
    renderCarousel();
    const lista = screen.getByRole("list", { name: "Reseñas de clientes" });
    expect(lista.getAttribute("tabindex")).toBe("0");
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
  });

  it("al inicio la flecha de 'anteriores' está desactivada y la de 'más' activa", () => {
    renderCarousel();
    expect((screen.getByRole("button", { name: "Reseñas anteriores" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Más reseñas" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("la flecha 'Más reseñas' desplaza el carril hacia la derecha (sin animación si se pidió reducir movimiento)", () => {
    renderCarousel();
    fireEvent.click(screen.getByRole("button", { name: "Más reseñas" }));
    expect(scrollBy).toHaveBeenCalledTimes(1);
    const arg = scrollBy.mock.calls[0][0];
    expect(arg.behavior).toBe("auto");
  });
});
