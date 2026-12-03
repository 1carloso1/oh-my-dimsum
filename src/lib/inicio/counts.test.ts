import { describe, expect, it } from "vitest";
import { countActive } from "./counts";

describe("countActive", () => {
  it("separa lo que falta preparar de lo que ya está listo y no cuenta pedidos cerrados", () => {
    const rows = [
      { status: "nueva" },
      { status: "preparando" },
      { status: "lista" },
      { status: "entregada" },
      { status: "cancelada" },
    ];
    expect(countActive(rows)).toEqual({ toPrepare: 2, ready: 1 });
  });

  it("ignora datos raros", () => {
    expect(countActive(null)).toEqual({ toPrepare: 0, ready: 0 });
    expect(countActive([null, 5, {}, { status: "otra" }])).toEqual({ toPrepare: 0, ready: 0 });
  });
});
