import { existsSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { mascotasBorde } from "./mascotaBorde";

/** Las mascotas del borde deben existir, declarar sus medidas reales y tener fondo transparente. */
describe("mascotas del borde", () => {
  for (const [id, m] of Object.entries(mascotasBorde)) {
    it(`${id}: la imagen existe, mide lo que dice el archivo de datos y es transparente`, async () => {
      const file = join(process.cwd(), "public", m.src);
      expect(existsSync(file), `${m.src} no existe en public/`).toBe(true);
      const real = await sharp(file).metadata();
      expect(
        real.width === m.width && real.height === m.height,
        `${m.src}: en mascotaBorde.ts dice ${m.width}×${m.height} pero mide ${real.width}×${real.height}`,
      ).toBe(true);
      expect(real.hasAlpha, `${m.src}: debe tener fondo transparente`).toBe(true);
    });
  }
});
