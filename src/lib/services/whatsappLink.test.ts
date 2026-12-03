import { describe, expect, it } from "vitest";
import type { OrderLine } from "@/types";
import type { OrderMessageInfo } from "@/lib/orderDetails";
import { formatMXN } from "@/lib/utils";
import { buildOrderMessage, buildWhatsAppLink, formatPhone, getWhatsAppNumber } from "./whatsappLink";

const lines: OrderLine[] = [
  {
    key: "gd-6|dumpling:3,gyoza:3",
    item: { id: "gd-6", name: "Plato de 6 piezas", price: 125, pieces: 6 },
    quantity: 2,
    split: { dumpling: 3, gyoza: 3 },
  },
  { key: "ex-salsa", item: { id: "ex-salsa", name: "Porción extra de salsa", price: 10 }, quantity: 1 },
];

describe("formatPhone", () => {
  it("quita la lada 52 y agrupa 3-3-2-2", () => {
    expect(formatPhone("524922007299")).toBe("492 200 72 99");
  });

  it("deja el número como viene si no tiene 10 dígitos locales", () => {
    expect(formatPhone("12345")).toBe("12345");
  });
});

describe("buildWhatsAppLink", () => {
  it("apunta al número del sitio, solo con dígitos", () => {
    const link = buildWhatsAppLink();
    expect(link.startsWith(`https://wa.me/${getWhatsAppNumber()}?text=`)).toBe(true);
    expect(getWhatsAppNumber()).toMatch(/^\d+$/);
  });

  it("codifica el mensaje para URL", () => {
    const link = buildWhatsAppLink("Hola & adiós");
    expect(link).toContain(encodeURIComponent("Hola & adiós"));
    expect(link).not.toContain(" ");
  });
});

describe("buildOrderMessage", () => {
  it("lista cada producto con cantidad y subtotal, y el total", () => {
    const msg = buildOrderMessage(lines, 260);
    expect(msg).toContain(`• 2 × Plato de 6 piezas (3 dumplings y 3 gyozas) — ${formatMXN(250)}`);
    expect(msg).toContain(`• 1 × Porción extra de salsa — ${formatMXN(10)}`);
    expect(msg).toContain(`*Total:* ${formatMXN(260)}`);
  });

  it("un producto sin reparto no lleva paréntesis", () => {
    expect(buildOrderMessage(lines, 260)).toContain("• 1 × Porción extra de salsa — ");
    expect(buildOrderMessage(lines, 260)).not.toContain("salsa (");
  });

  const info: OrderMessageInfo = {
    name: "Ana",
    delivery: "Jueves 10 dic, 3 a 5 pm",
    place: "Sam's Club (Guadalupe, Zac.)",
    placeShort: "Sam's Club (Guadalupe, Zac.)",
    payment: "Efectivo",
    note: "",
    extraCost: false,
  };

  it("con folio, lo incluye en el saludo", () => {
    expect(buildOrderMessage(lines, 260, info, 12)).toContain("¡Hola! Quiero hacer este pedido *#12*");
    expect(buildOrderMessage(lines, 260, info)).not.toContain("#");
  });

  it("con datos de entrega, los pone ordenados antes del pedido", () => {
    const msg = buildOrderMessage(lines, 260, info);
    expect(msg).toContain("*Nombre:* Ana");
    expect(msg).toContain("*Entrega:* Jueves 10 dic, 3 a 5 pm");
    expect(msg).toContain("*Lugar:* Sam's Club (Guadalupe, Zac.)");
    expect(msg).toContain("*Pago:* Efectivo");
    expect(msg.indexOf("*Nombre:*")).toBeLessThan(msg.indexOf("*Pedido:*"));
    expect(msg).not.toContain("costo extra");
    expect(msg).not.toContain("Nota:");
  });

  it("agrega la nota solo si tiene texto", () => {
    expect(buildOrderMessage(lines, 260, { ...info, note: "" })).not.toContain("Nota:");
    expect(buildOrderMessage(lines, 260, { ...info, note: "Sin picante" })).toContain("Nota: Sin picante");
  });

  it("en otra ubicación avisa que el total no incluye el costo extra", () => {
    const msg = buildOrderMessage(lines, 260, { ...info, extraCost: true });
    expect(msg).toContain("más el costo extra de entrega, por confirmar");
  });
});
