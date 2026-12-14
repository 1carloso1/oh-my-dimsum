import { describe, expect, it } from "vitest";
import { afterLoginPath, isProtectedPath, safeNextPath } from "./routes";

describe("isProtectedPath", () => {
  it("protege el inicio, el panel, la caja y la cocina, y todo lo que cuelga de ellos", () => {
    for (const p of ["/inicio", "/panel", "/panel/", "/panel/cierre", "/panel/menu", "/caja", "/caja/nueva", "/cocina", "/cocina/pedidos/3"]) {
      expect(isProtectedPath(p), p).toBe(true);
    }
  });

  it("no protege el sitio público ni el login", () => {
    for (const p of ["/", "/login", "/sitemap.xml", "/cajas", "/panelito", "/iniciox", "/menu"]) {
      expect(isProtectedPath(p), p).toBe(false);
    }
  });
});

describe("safeNextPath", () => {
  it("acepta rutas privadas internas, con su consulta", () => {
    expect(safeNextPath("/caja")).toBe("/caja");
    expect(safeNextPath("/cocina?mesa=2")).toBe("/cocina?mesa=2");
  });

  it("sin valor o con algo raro, regresa al inicio", () => {
    for (const v of [undefined, null, 42, "", "caja", "/", "/menu", "/login"]) {
      expect(safeNextPath(v), String(v)).toBe(afterLoginPath);
    }
  });

  it("nunca redirige a otro sitio", () => {
    for (const v of ["//evil.com", "//evil.com/caja", "https://evil.com/caja", "/\\evil.com", "javascript:alert(1)", "/caja\nSet-Cookie: x=1"]) {
      expect(safeNextPath(v), v).toBe(afterLoginPath);
    }
  });
});
