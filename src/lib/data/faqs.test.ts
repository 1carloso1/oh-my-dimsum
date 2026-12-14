import { describe, expect, it } from "vitest";
import { menuAlergenos } from "./menuInfo";
import { buildFaqs } from "./faqs";

const faqs = buildFaqs();

describe("preguntas frecuentes", () => {
  it("no repiten preguntas ni ids", () => {
    const preguntas = faqs.map((f) => f.question);
    expect(new Set(preguntas).size).toBe(preguntas.length);
    const ids = faqs.flatMap((f) => (f.id ? [f.id] : []));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("el relleno es de carne de puerco con verduras (ya no hay de solo verduras)", () => {
    const rellenos = faqs.find((f) => f.question === "¿De qué están rellenos?")!;
    expect(rellenos.answer).toMatch(/puerco/);
    expect(rellenos.answer).toMatch(/calabaza, zanahoria, apio y cebollín/);
    expect(rellenos.answer).not.toMatch(/2 tipos/);
    // los rollitos primavera van rellenos de la ensalada de verduras
    expect(rellenos.answer).toMatch(/rollitos primavera van rellenos de la ensalada de verduras/);
    expect(rellenos.answer).toMatch(/cebolla morada, repollo y poro/);
  });

  it("explica la diferencia entre gyoza y dumpling", () => {
    const f = faqs.find((x) => /gyoza y dumpling/.test(x.question))!;
    expect(f.answer).toMatch(/misma masa/);
    expect(f.answer).toMatch(/solo al vapor/);
  });

  it("la pregunta de alérgenos existe con el id que enlaza el aviso del menú", () => {
    const f = faqs.find((x) => x.id === menuAlergenos.faqId)!;
    expect(f).toBeDefined();
    for (const a of ["gluten", "soya", "ajonjolí", "cacahuate"]) expect(f.answer).toMatch(new RegExp(a));
    expect(f.answer).toMatch(/no lleva huevo/);
    // el aviso del menú nombra lo mismo que el detalle
    for (const a of ["gluten", "soya", "ajonjolí", "cacahuate"]) expect(menuAlergenos.aviso).toMatch(new RegExp(a));
  });
});
