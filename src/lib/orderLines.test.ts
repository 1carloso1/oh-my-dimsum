import { describe, expect, it } from "vitest";
import {
  allOf,
  decrementSplit,
  describeSplit,
  evenSplit,
  incrementSplit,
  isValidSplit,
  lineKey,
  normalizeSplit,
  splitTotal,
} from "./orderLines";

describe("lineKey", () => {
  it("sin reparto es el id del producto", () => {
    expect(lineKey("rp-3")).toBe("rp-3");
  });

  it("con reparto incluye los tipos en orden fijo, sin importar cómo llegó el objeto", () => {
    expect(lineKey("gd-6", { gyoza: 3, dumpling: 3 })).toBe("gd-6|dumpling:3,gyoza:3");
  });

  it("ignora tipos en cero: 6 gyozas es lo mismo con o sin dumpling:0", () => {
    expect(lineKey("gd-6", { dumpling: 0, gyoza: 6 })).toBe(lineKey("gd-6", { gyoza: 6 }));
  });

  it("repartos distintos dan llaves distintas", () => {
    expect(lineKey("gd-6", { dumpling: 3, gyoza: 3 })).not.toBe(lineKey("gd-6", { dumpling: 4, gyoza: 2 }));
  });
});

describe("normalizeSplit / splitTotal", () => {
  it("quita ceros y suma", () => {
    const s = normalizeSplit({ dumpling: 0, gyoza: 4 });
    expect(s).toEqual({ gyoza: 4 });
    expect(splitTotal({ dumpling: 2, gyoza: 4 })).toBe(6);
  });
});

describe("isValidSplit", () => {
  it("exige que sume exactamente las piezas", () => {
    expect(isValidSplit({ dumpling: 3, gyoza: 3 }, 6)).toBe(true);
    expect(isValidSplit({ dumpling: 3, gyoza: 2 }, 6)).toBe(false);
    expect(isValidSplit({ dumpling: 4, gyoza: 3 }, 6)).toBe(false);
  });

  it("rechaza tipos desconocidos, negativos, decimales y la ausencia de reparto", () => {
    expect(isValidSplit({ pastor: 6 }, 6)).toBe(false);
    expect(isValidSplit({ dumpling: 8, gyoza: -2 }, 6)).toBe(false);
    expect(isValidSplit({ dumpling: 2.5, gyoza: 3.5 }, 6)).toBe(false);
    expect(isValidSplit(undefined, 6)).toBe(false);
  });
});

describe("describeSplit", () => {
  it("usa singular y plural y une con 'y'", () => {
    expect(describeSplit({ dumpling: 3, gyoza: 3 })).toBe("3 dumplings y 3 gyozas");
    expect(describeSplit({ gyoza: 6 })).toBe("6 gyozas");
    expect(describeSplit({ dumpling: 1 })).toBe("1 dumpling");
    expect(describeSplit({ dumpling: 1, gyoza: 5 })).toBe("1 dumpling y 5 gyozas");
  });
});

describe("evenSplit (mitad y mitad)", () => {
  it("reparte en partes iguales los platos de 6, 8 y 12", () => {
    expect(evenSplit(6)).toEqual({ dumpling: 3, gyoza: 3 });
    expect(evenSplit(8)).toEqual({ dumpling: 4, gyoza: 4 });
    expect(evenSplit(12)).toEqual({ dumpling: 6, gyoza: 6 });
  });

  it("no aplica cuando no se divide exacto (1 pieza)", () => {
    expect(evenSplit(1)).toBeNull();
  });
});

describe("incrementSplit / decrementSplit", () => {
  it("suma al tipo mientras falten piezas", () => {
    expect(incrementSplit({}, "gyoza", 6)).toEqual({ gyoza: 1 });
    expect(incrementSplit({ gyoza: 1 }, "dumpling", 6)).toEqual({ gyoza: 1, dumpling: 1 });
  });

  it("con todas las piezas repartidas, la pieza nueva se la quita al otro tipo", () => {
    expect(incrementSplit({ dumpling: 3, gyoza: 3 }, "gyoza", 6)).toEqual({ dumpling: 2, gyoza: 4 });
    expect(incrementSplit(allOf("gyoza", 6), "dumpling", 6)).toEqual({ gyoza: 5, dumpling: 1 });
  });

  it("si ya son todas de ese tipo, no cambia", () => {
    const s = allOf("gyoza", 6);
    expect(incrementSplit(s, "gyoza", 6)).toEqual(s);
  });

  it("nunca pasa de las piezas del producto ni baja de cero", () => {
    let s = {};
    for (let i = 0; i < 20; i++) s = incrementSplit(s, i % 2 ? "gyoza" : "dumpling", 6);
    expect(splitTotal(s)).toBe(6);
    expect(decrementSplit({ gyoza: 0 }, "gyoza")).toEqual({ gyoza: 0 });
    expect(decrementSplit({ gyoza: 2 }, "gyoza")).toEqual({ gyoza: 1 });
  });
});
