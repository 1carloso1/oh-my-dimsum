import { describe, expect, it } from "vitest";
import { isActiveSection, panelSections } from "./PanelTabs";

describe("isActiveSection", () => {
  it("Pedidos solo en /panel exacto (no en las demás secciones)", () => {
    expect(isActiveSection("/panel", "/panel")).toBe(true);
    expect(isActiveSection("/panel", "/panel/menu")).toBe(false);
    expect(isActiveSection("/panel", "/panel/cierre")).toBe(false);
  });
  it("las demás, en su ruta y subrutas, sin confundirse por prefijo", () => {
    expect(isActiveSection("/panel/menu", "/panel/menu")).toBe(true);
    expect(isActiveSection("/panel/menu", "/panel/menu/algo")).toBe(true);
    expect(isActiveSection("/panel/menu", "/panel/menus")).toBe(false);
    expect(isActiveSection("/panel/cierre", "/panel/horarios")).toBe(false);
  });
  it("son las cuatro secciones, en orden", () => {
    expect(panelSections.map((s) => s.label)).toEqual(["Pedidos", "Menú", "Horarios", "Cierre"]);
  });
});
