// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { TestimoniosCarousel } from "./TestimoniosCarousel";

const scrollBy = vi.fn();
let reducirMovimiento = true;
let observadores: Array<(entries: { isIntersecting: boolean }[]) => void> = [];

beforeEach(() => {
  reducirMovimiento = true;
  observadores = [];
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
        observadores.push(callback);
      }
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
      unobserve() {}
    },
  );
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reducirMovimiento && query.includes("reduce"),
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

  it("con 'reducir movimiento' las tarjetas quedan visibles desde el inicio (sin ocultarlas)", () => {
    const { container } = renderCarousel();
    expect(container.firstElementChild?.getAttribute("data-phase")).toBe("idle");
    expect(screen.getByRole("list").className).not.toContain("opacity-0");
  });

  describe("entrada escalonada", () => {
    beforeEach(() => {
      reducirMovimiento = false;
      vi.useFakeTimers();
    });
    afterEach(() => vi.useRealTimers());

    it("las tarjetas esperan ocultas, entran al llegar a la sección y luego se libera el hover", () => {
      const { container } = renderCarousel();
      const raiz = container.firstElementChild as HTMLElement;
      expect(raiz.getAttribute("data-phase")).toBe("armed");
      expect(screen.getByRole("list").className).toContain("[&>li]:opacity-0");

      act(() => observadores.forEach((cb) => cb([{ isIntersecting: false }])));
      expect(raiz.getAttribute("data-phase")).toBe("armed");

      act(() => observadores.forEach((cb) => cb([{ isIntersecting: true }])));
      expect(raiz.getAttribute("data-phase")).toBe("shown");
      expect(screen.getByRole("list").className).not.toContain("[&>li]:opacity-0");

      act(() => {
        vi.advanceTimersByTime(1600);
      });
      expect(raiz.getAttribute("data-phase")).toBe("done");
      expect(screen.getByRole("list").className).toContain("[&>li:hover]:-translate-y-1");
    });
  });
});
