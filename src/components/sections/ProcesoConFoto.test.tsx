// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { proceso, procesoFoto, procesoFotoEtiqueta } from "@/lib/data/process";
import { ProcesoConFoto } from "./ProcesoConFoto";

type Callback = (entries: { isIntersecting: boolean }[]) => void;
let observers: { callback: Callback; disconnect: ReturnType<typeof vi.fn> }[] = [];

beforeEach(() => {
  observers = [];
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      disconnect = vi.fn();
      constructor(callback: Callback) {
        observers.push({ callback, disconnect: this.disconnect });
      }
      observe() {}
    },
  );
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const view = () => render(<ProcesoConFoto foto={procesoFoto!} etiqueta={procesoFotoEtiqueta} pasos={proceso} />);
const root = (container: HTMLElement) => container.firstElementChild as HTMLElement;

describe("ProcesoConFoto (efecto del rodillo)", () => {
  it("muestra la foto, los 4 pasos y la etiqueta", () => {
    view();
    expect(screen.getByRole("img", { name: procesoFoto!.alt })).toBeTruthy();
    for (const paso of proceso) expect(screen.getByText(paso.title)).toBeTruthy();
    expect(screen.getByText(procesoFotoEtiqueta)).toBeTruthy();
  });

  it("queda oculto esperando y se revela (una sola vez) cuando la sección entra en pantalla", () => {
    const { container } = view();
    expect(root(container).dataset.phase).toBe("armed");

    act(() => observers[0].callback([{ isIntersecting: false }]));
    expect(root(container).dataset.phase).toBe("armed");

    act(() => observers[0].callback([{ isIntersecting: true }]));
    expect(root(container).dataset.phase).toBe("shown");
    expect(observers[0].disconnect).toHaveBeenCalled();
  });

  it("con 'reducir movimiento' todo se ve de inmediato y no hay rodillo", () => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: true, media: query, addEventListener() {}, removeEventListener() {} }));
    const { container } = view();
    expect(root(container).dataset.phase).toBe("idle");
    expect(observers).toHaveLength(0);
    expect(container.querySelector("svg")).toBeNull();
  });

  it("si el navegador no soporta el efecto, el contenido se ve igual", () => {
    vi.stubGlobal("IntersectionObserver", undefined);
    const { container } = view();
    expect(root(container).dataset.phase).toBe("idle");
    expect(screen.getByText(proceso[0].title)).toBeTruthy();
  });

  it("sin etiqueta no se dibuja el sticker", () => {
    render(<ProcesoConFoto foto={procesoFoto!} etiqueta="" pasos={proceso} />);
    expect(screen.queryByText(procesoFotoEtiqueta)).toBeNull();
  });
});
