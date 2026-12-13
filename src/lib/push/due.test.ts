import { describe, expect, it, vi } from "vitest";
import { deliveryPoints } from "@/lib/data/schedule";
import type { DeliveryTimes } from "@/lib/deliveryTimes";
import { runDueAlerts, type DueDeps } from "./due";

const sams = deliveryPoints.find((p) => p.label === "Sam's Club")!;
const times: DeliveryTimes = { defaults: { [sams.id]: "15:00" }, days: {} };
const orders = [{ deliveryDay: "2026-12-12", deliveryPoint: `${sams.label} (${sams.city})`, status: "nueva" }];

function deps(now: Date, over: Partial<DueDeps> = {}) {
  const claimed = new Set<string>();
  const d: DueDeps = {
    now: () => now,
    loadTimes: vi.fn(async () => times),
    loadOrders: vi.fn(async () => orders),
    loadLocalEnd: vi.fn(async () => null),
    claim: vi.fn(async (k) => (claimed.has(k) ? false : (claimed.add(k), true))),
    notify: vi.fn(async () => ({ sent: 1 })),
    ...over,
  };
  return d;
}

describe("runDueAlerts", () => {
  it("manda el aviso que toca y lo reserva", async () => {
    const d = deps(new Date(2026, 11, 12, 14, 40));
    expect(await runDueAlerts(d)).toEqual({ due: 1, sent: 1 });
    expect(d.loadTimes).toHaveBeenCalledWith("2026-12-12");
    expect(d.notify).toHaveBeenCalledWith(expect.objectContaining({ title: "Hoy a las 3:00 pm: Sam's Club" }));
  });

  it("la segunda vuelta del cron no repite el aviso", async () => {
    const d = deps(new Date(2026, 11, 12, 14, 40));
    await runDueAlerts(d);
    expect(await runDueAlerts(d)).toEqual({ due: 1, sent: 0 });
    expect(d.notify).toHaveBeenCalledTimes(1);
  });

  it("si no toca ningún aviso no manda nada", async () => {
    const d = deps(new Date(2026, 11, 12, 9, 0));
    expect(await runDueAlerts(d)).toEqual({ due: 0, sent: 0 });
    expect(d.claim).not.toHaveBeenCalled();
    expect(d.notify).not.toHaveBeenCalled();
  });

  it("avisa de atrasado y reserva antes de mandar", async () => {
    const order: string[] = [];
    const d = deps(new Date(2026, 11, 12, 15, 20), {
      claim: async () => (order.push("claim"), true),
      notify: async () => void order.push("notify"),
    });
    expect(await runDueAlerts(d)).toEqual({ due: 1, sent: 1 });
    expect(order).toEqual(["claim", "notify"]);
  });
});

describe("runDueAlerts con venta local", () => {
  const hoy = "2026-12-12";
  const ventaLocal = [{ deliveryDay: hoy, deliveryPoint: "Recoger en la venta local: Bazar", status: "nueva", createdDay: hoy }];

  it("avisa contra la hora final de la venta y la pide para hoy", async () => {
    const d = deps(new Date(2026, 11, 12, 19, 40), { loadOrders: async () => ventaLocal, loadLocalEnd: vi.fn(async () => "20:00") });
    expect(await runDueAlerts(d)).toEqual({ due: 1, sent: 1 });
    expect(d.loadLocalEnd).toHaveBeenCalledWith(hoy);
    expect(d.notify).toHaveBeenCalledWith(expect.objectContaining({ title: "Venta local: termina a las 8:00 pm" }));
  });

  it("sin hora final no hay aviso de venta local", async () => {
    const d = deps(new Date(2026, 11, 12, 19, 40), { loadOrders: async () => ventaLocal });
    expect(await runDueAlerts(d)).toEqual({ due: 0, sent: 0 });
  });
});
