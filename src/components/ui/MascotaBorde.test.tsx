// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { MascotaBorde } from "./MascotaBorde";
import { mascotasBorde } from "@/lib/data/mascotaBorde";

let reducirMovimiento = false;
let observadores: Array<(entries: { isIntersecting: boolean }[]) => void> = [];

beforeEach(() => {
  reducirMovimiento = false;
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
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reducirMovimiento && query.includes("reduce"),
    media: query,
    addEventListener() {},
    removeEventListener() {},
  }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("MascotaBorde", () => {
  it("muestra a Lizzy con el texto alternativo de la lista de datos", () => {
    render(<MascotaBorde id="menu" />);
    expect(screen.getByAltText(mascotasBorde.menu.alt)).toBeTruthy();
  });

  it("se esconde detrás del borde y sube al llegar a la pantalla", () => {
    const { container } = render(<MascotaBorde id="contacto" />);
    const raiz = container.firstElementChild as HTMLElement;
    const img = screen.getByAltText(mascotasBorde.contacto.alt);
    expect(raiz.getAttribute("data-phase")).toBe("armed");
    expect(img.style.transform).toContain("100%");

    act(() => observadores.forEach((cb) => cb([{ isIntersecting: true }])));
    expect(raiz.getAttribute("data-phase")).toBe("shown");
    expect(img.style.transform).toBe(`translateY(${mascotasBorde.contacto.bajar}%)`);
  });

  it("con 'reducir movimiento' queda visible desde el inicio", () => {
    reducirMovimiento = true;
    const { container } = render(<MascotaBorde id="menu" />);
    expect((container.firstElementChild as HTMLElement).getAttribute("data-phase")).toBe("idle");
    expect(screen.getByAltText(mascotasBorde.menu.alt).style.transform).toBe(`translateY(${mascotasBorde.menu.bajar}%)`);
  });

  it("respeta el lado configurado en los datos", () => {
    const { container, rerender } = render(<MascotaBorde id="menu" />);
    expect(container.querySelector(".justify-end")).not.toBeNull();
    rerender(<MascotaBorde id="contacto" />);
    expect(container.querySelector(".justify-start")).not.toBeNull();
  });
});
