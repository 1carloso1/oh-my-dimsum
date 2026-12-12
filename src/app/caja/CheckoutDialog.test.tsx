// @vitest-environment jsdom
import { useEffect } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OrderProvider, useOrder, type StorageKeys } from "@/hooks/useOrder";
import { deliveryPoints } from "@/lib/data/schedule";
import type { MenuItem } from "@/types";
import { CheckoutDialog, type CompletedSale } from "./CheckoutDialog";

const createSale = vi.fn();
vi.mock("./actions", () => ({ createSale: (raw: unknown) => createSale(raw) }));

const keys: StorageKeys = { order: "test:caja:venta", last: "test:caja:ultima" };
const plato: MenuItem = { id: "gd-6", name: "Plato de 6 piezas", price: 125, pieces: 6 };

// Martes 1 dic 2026, 10:00 en Zacatecas: hay fechas de entrega para los puntos fijos.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-01T16:00:00Z"));
  window.localStorage.clear();
  createSale.mockReset();
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, json: async () => ({}) })));
  // jsdom no trae <dialog>.showModal/close
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute("open");
  };
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function Seed() {
  const { add } = useOrder();
  useEffect(() => add(plato, { dumpling: 3, gyoza: 3 }), [add]);
  return null;
}

function setup() {
  const onDone = vi.fn<(sale: CompletedSale) => void>();
  render(
    <OrderProvider storageKeys={keys}>
      <Seed />
      <CheckoutDialog open onClose={() => {}} onDone={onDone} />
    </OrderProvider>,
  );
  return onDone;
}

const point = deliveryPoints[0];

describe("CheckoutDialog · pedido de WhatsApp", () => {
  it("por defecto cobra en el momento: pide efectivo recibido y no muestra datos de entrega", () => {
    setup();
    expect(screen.getByRole("heading", { name: "Cobrar" })).toBeTruthy();
    expect(screen.getByLabelText("El cliente dio")).toBeTruthy();
    expect(screen.queryByText("Nombre del cliente")).toBeNull();
  });

  it("al elegir 'Pedido de WhatsApp' aparecen los datos de entrega y desaparece el efectivo recibido", () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Pedido de WhatsApp" }));
    expect(screen.getByRole("heading", { name: "Pedido de WhatsApp" })).toBeTruthy();
    expect(screen.getByLabelText("Nombre del cliente")).toBeTruthy();
    expect(screen.getByRole("radio", { name: new RegExp(point.label) })).toBeTruthy();
    expect(screen.queryByLabelText("El cliente dio")).toBeNull();
    expect(screen.getByRole("button", { name: /Registrar pedido/ })).toBeTruthy();
  });

  it("sin datos de entrega no se envía y se marcan los campos", async () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Pedido de WhatsApp" }));
    fireEvent.click(screen.getByRole("button", { name: /Registrar pedido/ }));
    expect(createSale).not.toHaveBeenCalled();
    expect((await screen.findAllByRole("alert")).length).toBeGreaterThan(1);
    expect(screen.getByText("Escribe tu nombre")).toBeTruthy();
  });

  it("con todos los datos manda el pedido con kind whatsapp (sin precios) y avisa con la entrega", async () => {
    createSale.mockResolvedValue({
      ok: true,
      id: "1",
      number: 7,
      total: 125,
      change: null,
      whatsapp: { name: "Luis", delivery: "Jueves 3 dic, 3 a 5 pm", place: `${point.label} (${point.city})` },
    });
    const onDone = setup();
    fireEvent.click(screen.getByRole("button", { name: "Pedido de WhatsApp" }));
    fireEvent.change(screen.getByLabelText("Nombre del cliente"), { target: { value: "Luis" } });
    fireEvent.click(screen.getByRole("radio", { name: new RegExp(point.label) }));
    const day = within(screen.getByRole("group", { name: "Día de entrega" })).getAllByRole("radio")[0];
    fireEvent.click(day);
    fireEvent.click(within(screen.getByRole("group", { name: "Forma de pago" })).getByRole("radio", { name: "Transferencia" }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Registrar pedido/ }));
    });

    await waitFor(() => expect(createSale).toHaveBeenCalledTimes(1));
    const sent = createSale.mock.calls[0][0];
    expect(sent.kind).toBe("whatsapp");
    expect(sent.lines).toEqual([{ id: "gd-6", quantity: 1, split: { dumpling: 3, gyoza: 3 } }]);
    expect(sent.details).toMatchObject({ name: "Luis", pointId: point.id, payment: "transferencia" });
    expect(JSON.stringify(sent)).not.toContain("price");
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(onDone.mock.calls[0][0]).toMatchObject({ number: 7, payment: "transferencia", whatsapp: { name: "Luis" } });
  });

  it("si el servidor rechaza el pedido se muestra el aviso y no se cierra", async () => {
    createSale.mockResolvedValue({ ok: false, error: "Faltan datos de entrega o ya no están vigentes.", fields: { dayKey: "Elige un día de entrega" } });
    const onDone = setup();
    fireEvent.click(screen.getByRole("button", { name: "Pedido de WhatsApp" }));
    fireEvent.change(screen.getByLabelText("Nombre del cliente"), { target: { value: "Luis" } });
    fireEvent.click(screen.getByRole("radio", { name: new RegExp(point.label) }));
    fireEvent.click(within(screen.getByRole("group", { name: "Día de entrega" })).getAllByRole("radio")[0]);
    fireEvent.click(within(screen.getByRole("group", { name: "Forma de pago" })).getByRole("radio", { name: "Efectivo" }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Registrar pedido/ }));
    });
    expect(await screen.findByText("Elige un día de entrega")).toBeTruthy();
    expect(onDone).not.toHaveBeenCalled();
  });
});
