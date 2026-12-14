// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { HERO_CTA_ID } from "@/lib/heroCta";

let totalItems = 0;
vi.mock("@/hooks/useOrder", () => ({ useOrder: () => ({ totalItems }) }));

import { WhatsAppFloat } from "./WhatsAppFloat";

type Callback = (entries: { isIntersecting: boolean }[]) => void;
let callbacks: Callback[] = [];
let observed: Element[] = [];

beforeEach(() => {
  totalItems = 0;
  callbacks = [];
  observed = [];
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(cb: Callback) {
        callbacks.push(cb);
      }
      observe(el: Element) {
        observed.push(el);
      }
      disconnect() {}
    },
  );
});
afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

const addHeroCta = () => {
  const a = document.createElement("a");
  a.id = HERO_CTA_ID;
  document.body.appendChild(a);
  return a;
};
const boton = () => document.querySelector('a[aria-label="Escríbenos por WhatsApp"]') as HTMLAnchorElement;
const oculto = () => boton().className.includes("opacity-0") && boton().getAttribute("aria-hidden") === "true";

describe("WhatsAppFloat", () => {
  it("vigila el botón de WhatsApp del hero", () => {
    const cta = addHeroCta();
    render(<WhatsAppFloat />);
    expect(observed).toEqual([cta]);
  });

  it("se oculta mientras el botón del hero se ve y aparece cuando deja de verse", () => {
    addHeroCta();
    render(<WhatsAppFloat />);
    expect(oculto()).toBe(true); // arranca oculto, sin parpadeo sobre el hero
    expect(boton().tabIndex).toBe(-1);
    act(() => callbacks[0]([{ isIntersecting: false }]));
    expect(oculto()).toBe(false);
    expect(boton().getAttribute("tabindex")).toBeNull();
    act(() => callbacks[0]([{ isIntersecting: true }]));
    expect(oculto()).toBe(true);
  });

  it("si no hay botón en el hero (otra página), se muestra siempre", () => {
    render(<WhatsAppFloat />);
    expect(oculto()).toBe(false);
    expect(screen.getByLabelText("Escríbenos por WhatsApp")).toBeTruthy();
  });

  it("sin soporte de IntersectionObserver se muestra", () => {
    addHeroCta();
    vi.stubGlobal("IntersectionObserver", undefined);
    render(<WhatsAppFloat />);
    expect(oculto()).toBe(false);
  });

  it("no aparece cuando hay productos en el pedido (ya está la barra del pedido)", () => {
    totalItems = 2;
    render(<WhatsAppFloat />);
    expect(boton()).toBeNull();
  });
});
