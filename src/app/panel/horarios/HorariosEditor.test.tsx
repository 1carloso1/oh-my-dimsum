// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { deliveryPoints } from "@/lib/data/schedule";
import { adjustableDays } from "@/lib/deliveryTimesAdmin";
import type { DeliveryTimes } from "@/lib/deliveryTimes";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
const setDeliveryTime = vi.fn();
vi.mock("./actions", () => ({ setDeliveryTime: (...a: unknown[]) => setDeliveryTime(...a) }));

import { HorariosEditor } from "./HorariosEditor";

const sams = deliveryPoints.find((p) => p.label === "Sam's Club")!;
const items = deliveryPoints.map((point) => ({ point, days: adjustableDays(point, "2026-12-12") }));
const none: DeliveryTimes = { defaults: {}, days: {} };

beforeEach(() => setDeliveryTime.mockResolvedValue({ ok: true }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const saveFor = (id: string) => usualInput(id).parentElement!.querySelector("button")!;
const usualInput = (id: string) => document.getElementById(`${id}-usual`) as HTMLInputElement;

describe("HorariosEditor", () => {
  it("lista cada punto agrupado por ciudad, con el horario general mientras no hay hora", () => {
    render(<HorariosEditor items={items} times={none} />);
    expect(screen.getByRole("heading", { name: "Guadalupe, Zac." })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Zacatecas, Zac." })).toBeTruthy();
    expect(screen.getAllByText(/Sin hora: en la página se ve el horario general/)).toHaveLength(deliveryPoints.length);
  });

  it("guarda la hora de siempre de un punto", async () => {
    render(<HorariosEditor items={items} times={none} />);
    fireEvent.change(usualInput(sams.id), { target: { value: "15:00" } });
    fireEvent.click(saveFor(sams.id));
    await waitFor(() => expect(setDeliveryTime).toHaveBeenCalledWith(sams.id, "15:00"));
    expect(await screen.findByText("Guardado")).toBeTruthy();
    expect(refresh).toHaveBeenCalled();
  });

  it("'Guardar' está apagado hasta que cambias la hora", () => {
    render(<HorariosEditor items={items} times={{ defaults: { [sams.id]: "15:00" }, days: {} }} />);
    const input = usualInput(sams.id);
    expect(input.value).toBe("15:00");
    const save = saveFor(sams.id);
    expect(save.disabled).toBe(true);
    fireEvent.change(input, { target: { value: "16:00" } });
    expect(save.disabled).toBe(false);
  });

  it("quita la hora de siempre", async () => {
    render(<HorariosEditor items={items} times={{ defaults: { [sams.id]: "15:00" }, days: {} }} />);
    fireEvent.click(screen.getByRole("button", { name: "Quitar" }));
    await waitFor(() => expect(setDeliveryTime).toHaveBeenCalledWith(sams.id, ""));
    expect(await screen.findByText("Quitado")).toBeTruthy();
  });

  it("ajusta un día concreto y puede volver a la hora de siempre", async () => {
    const day = items.find((i) => i.point.id === sams.id)!.days[1]; // jueves 17 dic
    const times: DeliveryTimes = { defaults: { [sams.id]: "15:00" }, days: { [day.key]: { [sams.id]: "16:30" } } };
    render(<HorariosEditor items={items} times={times} />);
    expect(screen.getByText("Este día es a las 4:30 pm.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Usar la de siempre" }));
    await waitFor(() => expect(setDeliveryTime).toHaveBeenCalledWith(sams.id, "", day.key));
  });

  it("muestra el error si no se pudo guardar", async () => {
    setDeliveryTime.mockResolvedValue({ ok: false, error: "No se pudo guardar el horario." });
    render(<HorariosEditor items={items} times={none} />);
    fireEvent.change(usualInput(sams.id), { target: { value: "15:00" } });
    fireEvent.click(saveFor(sams.id));
    expect((await screen.findByRole("alert")).textContent).toMatch(/No se pudo guardar/);
  });
});
