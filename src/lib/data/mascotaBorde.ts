/**
 * Lizzy asomándose por el borde de una sección, "agarrada" de la orilla de la sección de abajo.
 *
 * Cada entrada se coloca en `src/app/page.tsx` con <MascotaBorde id="..." />, justo ANTES de la sección que
 * que va debajo de ella (Lizzy se sostiene con las patitas de la orilla de esa sección). El id es solo el nombre de la mascota.
 *
 * - `src`: imagen en public/brand, ya recortada para que las patitas toquen el borde inferior (sin espacio vacío).
 * - `width`/`height`: medidas reales de la imagen (si no coinciden, `npm test` avisa).
 * - `lado`: de qué lado de la página se asoma ("izquierda" | "derecha").
 * - `bajar`: cuánto se baja la imagen sobre el borde, en % de su alto (0 = las patitas quedan justo ENCIMA de la
 *   orilla; ~3.8 = las patitas se montan un poco sobre la sección de abajo, como si se agarraran). Mover la imagen así
 *   NO recorre el borde ni el resto de la página.
 * - `alt`: lo que lee un lector de pantalla (la burbuja ya viene dibujada dentro de la imagen).
 *
 * Para cambiar de lugar a Lizzy basta con mover su <MascotaBorde /> en page.tsx; para cambiar de lado, `lado`.
 */
export interface MascotaBordeData {
  src: string;
  width: number;
  height: number;
  lado: "izquierda" | "derecha";
  bajar: number;
  alt: string;
}

export const mascotasBorde = {
  /** Entre el menú y "Lo que preparamos". */
  menu: {
    src: "/brand/mascota_borde_1.webp",
    width: 640,
    height: 702,
    lado: "derecha",
    bajar: 3.8,
    alt: "Lizzy asomándose por el borde, con la lengua afuera, pensando: «¡Guau, qué rico!»",
  },
  /** Entre las preguntas frecuentes y el contacto. */
  contacto: {
    src: "/brand/mascota_borde_2.webp",
    width: 640,
    height: 699,
    lado: "izquierda",
    bajar: 3.8,
    alt: "Lizzy asomándose por el borde con cara de hambre, pensando: «¡Ya me dio hambre!»",
  },
} satisfies Record<string, MascotaBordeData>;

export type MascotaBordeId = keyof typeof mascotasBorde;
