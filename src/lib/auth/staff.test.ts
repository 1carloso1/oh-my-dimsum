import { describe, expect, it } from "vitest";
import { isAllowedStaff } from "./staff";

describe("isAllowedStaff", () => {
  it("sin lista, cualquier usuario con sesión tiene acceso", () => {
    expect(isAllowedStaff("ana@correo.com", "")).toBe(true);
    expect(isAllowedStaff("ana@correo.com", undefined)).toBe(true);
    expect(isAllowedStaff("ana@correo.com", " , ")).toBe(true);
  });

  it("con lista, solo entran los correos de la lista (sin importar mayúsculas ni espacios)", () => {
    const lista = " Carlos@Correo.com , caja@correo.com ";
    expect(isAllowedStaff("carlos@correo.com", lista)).toBe(true);
    expect(isAllowedStaff("CAJA@correo.com", lista)).toBe(true);
    expect(isAllowedStaff("otro@correo.com", lista)).toBe(false);
  });

  it("con lista, un usuario sin correo no entra", () => {
    expect(isAllowedStaff("", "carlos@correo.com")).toBe(false);
    expect(isAllowedStaff(undefined, "carlos@correo.com")).toBe(false);
    expect(isAllowedStaff(null, "carlos@correo.com")).toBe(false);
  });
});
