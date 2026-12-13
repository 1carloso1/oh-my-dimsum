// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
const start = vi.fn();
const end = vi.fn();
const setEnd = vi.fn();
vi.mock("./localSaleActions", () => ({
  startLocalSale: (...a: unknown[]) => start(...a),
  endLocalSale: (...a: unknown[]) => end(...a),
  setLocalSaleEnd: (...a: unknown[]) => setEnd(...a),
}));

import { LocalSaleControl } from "./LocalSaleControl";

beforeEach(() => {
  start.mockResolvedValue({ ok: true });
  setEnd.mockResolvedValue({ ok: true });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const off = { state: "off" } as const;
const on = (endsAt = "") => ({ state: "on", place: "Bazar", city: "", since: "2026-12-12T16:00:00Z", endsAt }) as const;

describe("LocalSaleControl: hora final", () => {
  it("al empezar manda lugar, zona y la hora final elegida", async () => {
    render(<LocalSaleControl status={off} />);
    fireEvent.click(screen.getByRole("button", { name: "Empezar venta local" }));
    fireEvent.change(screen.getByLabelText(/¿Dónde estás vendiendo/), { target: { value: "Bazar" } });
    fireEvent.change(screen.getByLabelText(/¿Hasta qué hora vendes hoy\? \(opcional\)/), { target: { value: "20:00" } });
    fireEvent.click(screen.getByRole("button", { name: "Empezar" }));
    await waitFor(() => expect(start).toHaveBeenCalledWith("Bazar", "", "20:00"));
  });

  it("la hora final es opcional: sin ella manda vacío", async () => {
    render(<LocalSaleControl status={off} />);
    fireEvent.click(screen.getByRole("button", { name: "Empezar venta local" }));
    fireEvent.click(screen.getByRole("button", { name: "Empezar" }));
    await waitFor(() => expect(start).toHaveBeenCalledWith("", "", ""));
  });

  it("activa con hora final: la muestra y permite cambiarla o quitarla", async () => {
    render(<LocalSaleControl status={on("20:00")} />);
    expect(screen.getByText(/hasta las 8:00 pm/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cambiar hora final" }));
    const input = screen.getByLabelText("¿Hasta qué hora vendes hoy?") as HTMLInputElement;
    expect(input.value).toBe("20:00");
    fireEvent.change(input, { target: { value: "21:30" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(setEnd).toHaveBeenCalledWith("21:30"));
    fireEvent.click(await screen.findByRole("button", { name: "Cambiar hora final" }));
    fireEvent.click(screen.getByRole("button", { name: "Quitar hora" }));
    await waitFor(() => expect(setEnd).toHaveBeenCalledWith(""));
  });

  it("activa sin hora final ofrece ponerla", () => {
    render(<LocalSaleControl status={on()} />);
    expect(screen.getByRole("button", { name: "Poner hora final" })).toBeTruthy();
  });

  it("muestra el error si no se pudo guardar", async () => {
    setEnd.mockResolvedValue({ ok: false, error: "Corre el SQL de hora final." });
    render(<LocalSaleControl status={on()} />);
    fireEvent.click(screen.getByRole("button", { name: "Poner hora final" }));
    fireEvent.change(screen.getByLabelText("¿Hasta qué hora vendes hoy?"), { target: { value: "20:00" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/SQL de hora final/);
  });
});
