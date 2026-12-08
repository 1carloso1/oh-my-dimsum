// Optimiza las imágenes de /public (también las que están dentro de subcarpetas, como public/productos/platos/).
//  - Los .webp se reducen sin cambiar su nombre. Solo se reemplazan si el resultado pesa menos
//    (el original queda en git: git restore para volver).
//  - Los .jpg / .jpeg (fotos nuevas de cámara o celular) se convierten a .webp con el mismo nombre
//    (platos/plato-1.jpg → platos/plato-1.webp) y el .jpg se BORRA al terminar de convertirlo (así no se suben
//    fotos pesadas al repositorio). Si ya existe ese .webp NO se pisa ni se borra nada: cámbiale el nombre a la foto.
// Uso:  npm run optimize:images                    (revisa todo public/ y borra los .jpg convertidos)
//       npm run optimize:images -- --dry           (solo muestra qué haría, sin escribir ni borrar nada)
//       npm run optimize:images -- --conservar     (convierte pero deja los .jpg donde están)
// En cada foto nueva imprime la línea lista para pegar en menuSheets.ts (src, width y height reales).
import { access, readdir, readFile, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT = "public";
const DRY = process.argv.includes("--dry");
const KEEP_ORIGINALS = process.argv.includes("--conservar");

// Lado más largo máximo (px) según para qué se usa la imagen. Next/Image ya sirve versiones más chicas
// al visitante; esto aligera el repositorio y el trabajo de Vercel la primera vez que optimiza cada imagen.
// Se compara con la ruta con "/" (en Windows llega con "\\").
const MAX_SIDE = [
  [/\/reseñas?\//, 1600], // public/productos/reseñas/: fotos de celular de 4032 px
  [/reseña-/, 1600],
  [/logo-oh-my-dimsum/, 1024], // se muestra a 480 px como máximo
  [/mascota-/, 1000],
  [/\/productos\//, 1000], // platos, paquetes, congelados, procesos…: cuadradas de 1000×1000 (el `width` y `height` de menuSheets.ts)
];
const DEFAULT_MAX_SIDE = 1600;
const QUALITY = 80;

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else if (/\.(webp|jpe?g)$/i.test(entry.name)) yield full;
  }
}

const kb = (bytes) => `${Math.round(bytes / 1024)} KB`;
const exists = (file) => access(file).then(() => true, () => false);
let before = 0;
let after = 0;

for await (const file of walk(ROOT)) {
  const input = await readFile(file);
  const url = file.split(path.sep).join("/"); // "public/productos/platos/a.webp"
  const max = MAX_SIDE.find(([re]) => re.test(`/${url}`))?.[1] ?? DEFAULT_MAX_SIDE;
  const isJpg = /\.jpe?g$/i.test(file);
  const target = isJpg ? file.replace(/\.jpe?g$/i, ".webp") : file;

  if (isJpg && (await exists(target))) {
    console.log(`⚠ ${file}: ya existe ${target}, no se pisa. Cámbiale el nombre a la foto nueva (o borra el .webp viejo).`);
    continue;
  }

  const { data: output, info } = await sharp(input)
    .rotate() // respeta la orientación EXIF de fotos de celular
    .resize({ width: max, height: max, fit: "inside", withoutEnlargement: true })
    .webp({ quality: QUALITY, effort: 5 })
    .toBuffer({ resolveWithObject: true });

  const original = (await stat(file)).size;
  before += original;

  if (isJpg) {
    after += output.length;
    // Solo las fotos del menú van en un marco cuadrado; las de procesos y reseñas pueden ser de cualquier forma.
    const inMenuFrame = /\/productos\/(platos|paquetes|congelados|extras)\//.test(`/${url}`);
    const square = !inMenuFrame ? "" : info.width === info.height ? ", cuadrada" : ", NO es cuadrada (el marco del menú la recortará)";
    console.log(`✔ ${file} → ${target}: ${kb(original)} → ${kb(output.length)} | ${info.width}×${info.height}${square}`);
    console.log(`    src: "/${url.replace(/^public\//, "").replace(/\.jpe?g$/i, ".webp")}", width: ${info.width}, height: ${info.height},`);
    if (!DRY) {
      await writeFile(target, output);
      // Solo se borra el .jpg si el .webp quedó escrito y no está vacío
      if (!KEEP_ORIGINALS && (await stat(target)).size > 0) {
        await unlink(file);
        console.log(`    🗑 borrado ${file}`);
      }
    } else if (!KEEP_ORIGINALS) {
      console.log(`    (se borraría ${file})`);
    }
  } else if (output.length < original * 0.95) {
    after += output.length;
    console.log(`✔ ${file}: ${kb(original)} → ${kb(output.length)}`);
    if (!DRY) await writeFile(file, output);
  } else {
    after += original;
    console.log(`· ${file}: ${kb(original)} (ya está optimizada)`);
  }
}

console.log(`\nTotal: ${kb(before)} → ${kb(after)}${DRY ? "  (simulación, no se escribió nada)" : ""}`);
