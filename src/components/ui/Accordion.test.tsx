// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Accordion } from "./Accordion";

const items = [
  { question: "Primera", answer: "Respuesta uno" },
  { id: "alergenos", question: "Alérgenos", answer: "Respuesta alérgenos" },
];

const abierta = (name: string) => screen.getByRole("button", { name }).getAttribute("aria-expanded") === "true";

beforeEach(() => {
  window.location.hash = "";
});
afterEach(() => cleanup());

describe("Accordion", () => {
  it("abre la primera pregunta al cargar", () => {
    render(<Accordion items={items} />);
    expect(abierta("Primera")).toBe(true);
    expect(abierta("Alérgenos")).toBe(false);
  });

  it("la pregunta con id lleva el ancla #faq-<id>", () => {
    const { container } = render(<Accordion items={items} />);
    expect(container.querySelector("#faq-alergenos")).not.toBeNull();
  });

  it("abre la pregunta si la página carga con su enlace", () => {
    window.location.hash = "#faq-alergenos";
    render(<Accordion items={items} />);
    expect(abierta("Alérgenos")).toBe(true);
    expect(abierta("Primera")).toBe(false);
  });

  it("abre la pregunta al tocar un enlace #faq-<id> de la página, aunque ya estuviera ese ancla puesta", () => {
    render(
      <>
        <a href="#faq-alergenos">Ver más</a>
        <Accordion items={items} />
      </>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Primera" })); // se cierra
    expect(abierta("Alérgenos")).toBe(false);
    act(() => {
      fireEvent.click(screen.getByText("Ver más"));
    });
    expect(abierta("Alérgenos")).toBe(true);
    // la cierra a mano y vuelve a tocar el mismo enlace
    fireEvent.click(screen.getByRole("button", { name: "Alérgenos" }));
    expect(abierta("Alérgenos")).toBe(false);
    fireEvent.click(screen.getByText("Ver más"));
    expect(abierta("Alérgenos")).toBe(true);
  });

  it("ignora enlaces de otras secciones", () => {
    render(
      <>
        <a href="#menu">Menú</a>
        <Accordion items={items} />
      </>,
    );
    fireEvent.click(screen.getByText("Menú"));
    expect(abierta("Primera")).toBe(true);
  });
});
