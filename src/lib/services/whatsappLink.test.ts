import { describe, expect, it } from "vitest";
import type { OrderLine } from "@/types";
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
    expect(msg).toContain(`Total: ${formatMXN(260)}`);
  });

  it("un producto sin reparto no lleva paréntesis", () => {
    expect(buildOrderMessage(lines, 260)).toContain("• 1 × Porción extra de salsa — ");
    expect(buildOrderMessage(lines, 260)).not.toContain("salsa (");
  });

  it("agrega la nota solo si tiene texto", () => {
    expect(buildOrderMessage(lines, 260, "   ")).not.toContain("Nota:");
    expect(buildOrderMessage(lines, 260, "  Sin picante ")).toContain("Nota: Sin picante");
  });
});
