import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { menuFallbackPhoto, menuSheets } from "./menuSheets";
import { hero } from "./site";
import { procesoFoto } from "./process";
import { testimonios } from "./testimonials";

/**
 * Cuida las fotos: si mueves una foto de carpeta o la renombras y el código sigue apuntando a la ruta vieja,
 * la página la mostraría rota. Aquí falla `npm test` diciendo cuál ruta no existe.
 */
const root = process.cwd();
const publicDir = join(root, "public");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [full] : [];
  });
}

/** Rutas de imagen escritas en el código: "/productos/platos/x.webp" o "/brand/x.webp". */
function referencedImages(): { file: string; src: string }[] {
  const found: { file: string; src: string }[] = [];
  for (const file of sourceFiles(join(root, "src"))) {
    const text = readFileSync(file, "utf8");
    for (const m of text.matchAll(/["'`](\/(?:productos|brand)\/[^"'`\s]+\.(?:webp|jpe?g|png|svg))["'`]/gi)) {
      found.push({ file: file.slice(root.length + 1), src: m[1] });
    }
  }
  return found;
}

describe("fotos del sitio", () => {
  it("toda foto que usa el código existe en public/", () => {
    const missing = referencedImages().filter(({ src }) => !existsSync(join(publicDir, src)));
    expect(
      missing.map((m) => `${m.src}  (en ${m.file})`),
      "Estas fotos no existen en public/: revisa la carpeta y el nombre",
    ).toEqual([]);
  });

  it("las fotos declaran las proporciones reales (si no, se ven deformes o cortadas)", async () => {
    const photos = [
      ...menuSheets.flatMap((s) => s.photos ?? []),
      menuFallbackPhoto,
      ...testimonios.flatMap((t) => (t.foto ? [t.foto] : [])),
      ...(procesoFoto ? [procesoFoto] : []),
      hero.image.escritorio,
      hero.image.movil,
    ];
    for (const p of photos) {
      const file = join(publicDir, p.src);
      if (!existsSync(file)) continue; // ya lo avisa la prueba anterior
      const real = await sharp(file).metadata();
      const declared = p.width / p.height;
      const actual = real.width! / real.height!;
      expect(
        Math.abs(declared - actual) < 0.01,
        `${p.src}: el código dice ${p.width}×${p.height} pero la foto mide ${real.width}×${real.height}`,
      ).toBe(true);
    }
  });
});
