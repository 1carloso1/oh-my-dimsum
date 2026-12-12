import { describe, expect, it } from "vitest";
import { deliveryPoints } from "@/lib/data/schedule";
import { dayLabel, lateMessage, newOrderMessage, pointOfPlace, reminderMessage } from "./message";

const sams = deliveryPoints.find((p) => p.label === "Sam's Club")!;
const place = `${sams.label} (${sams.city})`;

describe("dayLabel y pointOfPlace", () => {
  it("escribe el día como en la página", () => {
    expect(dayLabel("2026-12-17")).toBe("Jueves 17 dic");
    expect(dayLabel("2026-12-19")).toBe("Sábado 19 dic");
    expect(dayLabel("mañana")).toBe("mañana");
  });
  it("reconoce el punto por el lugar guardado en el pedido", () => {
    expect(pointOfPlace(place)?.id).toBe(sams.id);
    expect(pointOfPlace("Venta local: Bazar")).toBeUndefined();
    expect(pointOfPlace(null)).toBeUndefined();
  });
});

describe("mensajes", () => {
  it("pedido nuevo: folio, quién, total, día y punto (con hora si ya está capturada)", () => {
    const base = { number: 12, name: "Ana", total: 1340, deliveryDay: "2026-12-17", place };
    expect(newOrderMessage(base)).toEqual({
      title: "Pedido nuevo #12",
      body: "Ana · $1,340 · Jueves 17 dic, Sam's Club",
      url: "/panel",
      tag: "pedido-12",
    });
    expect(newOrderMessage({ ...base, time: "15:00" }).body).toBe("Ana · $1,340 · Jueves 17 dic, Sam's Club, 3:00 pm");
  });

  it("pedido nuevo con un lugar que no es punto fijo muestra el lugar tal cual", () => {
    expect(newOrderMessage({ number: 3, name: "Luis", total: 90, deliveryDay: "2026-12-17", place: "Otra ubicación: Calle 5" }).body).toContain(
      "Otra ubicación: Calle 5",
    );
  });

  it("recordatorio y atrasado hablan en singular y plural", () => {
    expect(reminderMessage("Sam's Club", "15:00", 1, "k")).toMatchObject({ title: "Hoy a las 3:00 pm: Sam's Club", body: "1 pedido por entregar." });
    expect(reminderMessage("Sam's Club", "15:00", 4, "k").body).toBe("4 pedidos por entregar.");
    expect(lateMessage("Sam's Club", "15:00", 2, "k2")).toEqual({
      title: "Atrasado: Sam's Club",
      body: "Era a las 3:00 pm y faltan 2 pedidos por entregar.",
      url: "/panel",
      tag: "k2",
    });
  });
});
