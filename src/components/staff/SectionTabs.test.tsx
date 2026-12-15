// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SectionTabs } from "./SectionTabs";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const links = [
  { id: "a", label: "Uno", href: "/uno" },
  { id: "b", label: "Dos", href: "/dos", count: 3 },
];

describe("SectionTabs", () => {
  it("con href son enlaces; la activa lleva aria-current y el contador se muestra", () => {
    render(<SectionTabs label="Secciones" tabs={links} activeId="a" />);
    expect(screen.getByRole("link", { name: "Uno" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: /Dos/ }).getAttribute("aria-current")).toBeNull();
    expect(screen.getByRole("link", { name: /Dos/ }).textContent).toContain("3");
    expect(screen.getByRole("link", { name: "Uno" }).getAttribute("href")).toBe("/uno");
  });

  it("al tocar un enlace la pestaña se marca al instante, sin esperar la pantalla nueva", () => {
    render(<SectionTabs label="Secciones" tabs={links} activeId="a" />);
    fireEvent.click(screen.getByRole("link", { name: /Dos/ }));
    expect(screen.getByRole("link", { name: /Dos/ }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Uno" }).getAttribute("aria-current")).toBeNull();
  });

  it("cuando llega la pantalla nueva manda la ruta real; si nunca llega, vuelve a la anterior", () => {
    vi.useFakeTimers();
    const { rerender } = render(<SectionTabs label="Secciones" tabs={links} activeId="a" />);
    fireEvent.click(screen.getByRole("link", { name: /Dos/ }));
    act(() => void vi.advanceTimersByTime(9000));
    expect(screen.getByRole("link", { name: "Uno" }).getAttribute("aria-current")).toBe("page");
    fireEvent.click(screen.getByRole("link", { name: /Dos/ }));
    rerender(<SectionTabs label="Secciones" tabs={links} activeId="b" />);
    expect(screen.getByRole("link", { name: /Dos/ }).getAttribute("aria-current")).toBe("page");
  });

  it("un clic con Ctrl (abrir en otra pestaña) no cambia la marca", () => {
    render(<SectionTabs label="Secciones" tabs={links} activeId="a" />);
    fireEvent.click(screen.getByRole("link", { name: /Dos/ }), { ctrlKey: true });
    expect(screen.getByRole("link", { name: "Uno" }).getAttribute("aria-current")).toBe("page");
  });

  it("sin href son botones que avisan con onSelect", () => {
    const onSelect = vi.fn();
    render(<SectionTabs label="Caja" tabs={[{ id: "x", label: "Vender" }, { id: "y", label: "Ventas", count: 0 }]} activeId="x" onSelect={onSelect} />);
    expect(screen.getByRole("button", { name: "Vender" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: /Ventas/ }));
    expect(onSelect).toHaveBeenCalledWith("y");
    expect(screen.getByRole("button", { name: /Ventas/ }).textContent).toContain("0");
  });
});
