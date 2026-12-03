// Reduce el peso de las imágenes de /public sin cambiar su nombre ni su formato (.webp).
// Uso:  npm run optimize:images           (revisa todo public/**/*.webp)
//       npm run optimize:images -- --dry  (solo muestra cuánto ahorraría, sin escribir nada)
// Solo reemplaza un archivo si el resultado pesa menos. El original queda en git (git restore para volver).
import { readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT = "public";
const DRY = process.argv.includes("--dry");

// Lado más largo máximo (px) según para qué se usa la imagen. Next/Image ya sirve versiones más chicas
// al visitante; esto aligera el repositorio y el trabajo de Vercel la primera vez que optimiza cada imagen.
const MAX_SIDE = [
  [/reseña-/, 1600], // fotos de celular de 4032 px
  [/logo-oh-my-dimsum/, 1024], // se muestra a 480 px como máximo
  [/mascota-/, 1000],
  [/producto-/, 1200],
];
const DEFAULT_MAX_SIDE = 1600;
const QUALITY = 80;

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else if (entry.name.toLowerCase().endsWith(".webp")) yield full;
  }
}

const kb = (bytes) => `${Math.round(bytes / 1024)} KB`;
let before = 0;
let after = 0;

for await (const file of walk(ROOT)) {
  const input = await readFile(file);
  const max = MAX_SIDE.find(([re]) => re.test(file))?.[1] ?? DEFAULT_MAX_SIDE;
  const output = await sharp(input)
    .rotate() // respeta la orientación EXIF de fotos de celular
    .resize({ width: max, height: max, fit: "inside", withoutEnlargement: true })
    .webp({ quality: QUALITY, effort: 5 })
    .toBuffer();

  const original = (await stat(file)).size;
  before += original;
  if (output.length < original * 0.95) {
    after += output.length;
    console.log(`✔ ${file}: ${kb(original)} → ${kb(output.length)}`);
    if (!DRY) await writeFile(file, output);
  } else {
    after += original;
    console.log(`· ${file}: ${kb(original)} (ya está optimizada)`);
  }
}

console.log(`\nTotal: ${kb(before)} → ${kb(after)}${DRY ? "  (simulación, no se escribió nada)" : ""}`);
