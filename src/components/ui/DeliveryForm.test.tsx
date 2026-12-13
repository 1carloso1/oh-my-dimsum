// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LOCAL_POINT_ID, deliveryPoints, entregaVentaLocal, zonaHoraria } from "@/lib/data/schedule";
import { deliveryDatesFor, nowInZone } from "@/lib/deliveryDates";
import type { LocalSaleDay } from "@/lib/localSale";
import { emptyDetails } from "@/lib/orderDetails";
import type { DeliveryTimes } from "@/lib/deliveryTimes";
import { DeliveryTimesProvider } from "@/hooks/useDeliveryTimes";
import { DeliveryForm } from "./DeliveryForm";

afterEach(cleanup);

// Domingo 6 dic 2026, 10:00 en Zacatecas
const today = nowInZone(zonaHoraria, new Date("2026-12-06T16:00:00Z"));
const sale: LocalSaleDay = { day: "2026-12-06", place: "Bazar Plaza" };
const dates = deliveryDatesFor(today, sale);
const otra = () => screen.getByRole("radio", { name: /Otra ubicación/ }) as HTMLInputElement;

function setup(details = emptyDetails, withSale = true, localSale: LocalSaleDay = sale) {
  const onChange = vi.fn();
  render(
    <DeliveryForm
      details={details}
      onChange={onChange}
      dates={withSale ? dates : deliveryDatesFor(today, null)}
      errors={{}}
      localSale={withSale ? localSale : null}
    />,
  );
  return onChange;
}

describe("DeliveryForm con venta local", () => {
  it("ofrece recoger en la venta local, con el lugar", () => {
    setup();
    expect(screen.getByRole("radio", { name: /Recoger en la venta local/ })).toBeTruthy();
    expect(screen.getByText(/Bazar Plaza/)).toBeTruthy();
  });

  it("al elegir recoger en la venta se marca solo el día de hoy", () => {
    const onChange = setup();
    fireEvent.click(screen.getByRole("radio", { name: /Recoger en la venta local/ }));
    expect(onChange).toHaveBeenCalledWith({ pointId: LOCAL_POINT_ID, dayKey: "2026-12-06" });
  });

  it("con hoy elegido, 'Otra ubicación' se deshabilita y explica por qué", () => {
    setup({ ...emptyDetails, pointId: deliveryPoints[0].id, dayKey: "2026-12-06" });
    expect(otra().disabled).toBe(true);
    expect(screen.getByText(entregaVentaLocal.otherUnavailable)).toBeTruthy();
  });

  it("con otro día elegido, 'Otra ubicación' sigue disponible", () => {
    setup({ ...emptyDetails, pointId: deliveryPoints[0].id, dayKey: "2026-12-10" });
    expect(otra().disabled).toBe(false);
  });

  it("sin venta local no hay opción de recoger ni se deshabilita nada", () => {
    setup(emptyDetails, false);
    expect(screen.queryByRole("radio", { name: /Recoger en la venta local/ })).toBeNull();
    expect(otra().disabled).toBe(false);
  });

  it("sin zona, la venta local va en el grupo 'Otra', junto a 'Otra ubicación'", () => {
    setup();
    const group = screen.getByText("Otra").parentElement!;
    expect(group.contains(screen.getByRole("radio", { name: /Recoger en la venta local/ }))).toBe(true);
    expect(group.contains(otra())).toBe(true);
  });

  it("con zona, la venta local va con los puntos de su ciudad y 'Otra' queda aparte", () => {
    setup(emptyDetails, true, { ...sale, city: "Guadalupe, Zac." });
    const guadalupe = screen.getByText("Guadalupe, Zac.").parentElement!;
    const otraGroup = screen.getByText("Otra").parentElement!;
    const local = screen.getByRole("radio", { name: /Recoger en la venta local/ });
    expect(guadalupe.contains(local)).toBe(true);
    expect(guadalupe.contains(screen.getByRole("radio", { name: /Office Depot/ }))).toBe(true);
    expect(otraGroup.contains(local)).toBe(false);
    expect(otraGroup.contains(otra())).toBe(true);
    expect(screen.getByText("Zacatecas, Zac.").parentElement!.contains(otra())).toBe(false);
  });

  it("sin venta local, 'Otra ubicación' se muestra bajo el título 'Otra', no bajo Zacatecas", () => {
    setup(emptyDetails, false);
    expect(screen.getByText("Otra").parentElement!.contains(otra())).toBe(true);
  });
});

describe("DeliveryForm con horarios por punto", () => {
  const punto = deliveryPoints[0];
  const base = { ...emptyDetails, pointId: punto.id, dayKey: "2026-12-10" };
  const times: DeliveryTimes = { defaults: { [punto.id]: "15:00" }, days: { "2026-12-10": { [punto.id]: "16:30" } } };

  function withTimes(t: DeliveryTimes | undefined, details = base) {
    render(
      <DeliveryTimesProvider times={t ?? { defaults: {}, days: {} }}>
        <DeliveryForm details={details} onChange={vi.fn()} dates={deliveryDatesFor(today, null)} errors={{}} />
      </DeliveryTimesProvider>,
    );
  }

  it("sin hora capturada dice el horario general", () => {
    withTimes(undefined);
    expect(screen.getByText(`Entregas de ${punto.hours}.`)).toBeTruthy();
  });

  it("con hora de siempre dice a qué hora", () => {
    withTimes({ defaults: times.defaults, days: {} });
    expect(screen.getByText("Entrega a las 3:00 pm.")).toBeTruthy();
  });

  it("con ajuste para el día elegido usa esa hora", () => {
    withTimes(times);
    expect(screen.getByText("Entrega a las 4:30 pm.")).toBeTruthy();
  });
});

describe("DeliveryForm con hora final de la venta local", () => {
  const withEnd: LocalSaleDay = { ...sale, endsAt: "20:00" };
  const datesEnd = deliveryDatesFor(today, withEnd);
  const base = { ...emptyDetails, dayKey: "2026-12-06" };

  function render2(pointId: string) {
    render(<DeliveryForm details={{ ...base, pointId }} onChange={vi.fn()} dates={datesEnd} errors={{}} localSale={withEnd} />);
  }

  it("la opción de recoger en la venta dice hasta qué hora, en lugar de 'por confirmar'", () => {
    render2("");
    expect(screen.getByText(/hasta las 8:00 pm/)).toBeTruthy();
    expect(screen.queryByText(/horario por confirmar por WhatsApp/)).toBeNull();
  });

  it("elegido recoger en la venta, avisa 'Recoge hoy hasta las 8:00 pm.'", () => {
    render2(LOCAL_POINT_ID);
    expect(screen.getByText("Recoge hoy hasta las 8:00 pm.")).toBeTruthy();
  });

  it("elegido un punto de entrega para hoy, avisa que es después de esa hora y se confirma", () => {
    render2(deliveryPoints[0].id);
    expect(screen.getByText(/Entrega hoy después de las 8:00 pm\. Te confirmamos el horario por WhatsApp\./)).toBeTruthy();
  });
});
