import type { FotoProducto, PasoProceso } from "@/types";

// Basado en la descripción del proceso del cliente (cuestionario B3).
export const procesoIntro =
  "Cada uno de nuestros platillos se elabora de manera artesanal y al momento, para recrear la auténtica experiencia del dim sum.";

/**
 * Foto de la sección "Cómo lo hacemos" (opcional: con null la sección se ve centrada y solo con los pasos).
 * Va archivo en /public/productos/procesos/ (npm run optimize:images) y su tamaño real en píxeles.
 * Se ve completa (sin recortar) en un marco 3:4, ideal para fotos verticales.
 */
export const procesoFoto: FotoProducto | null = {
  src: "/productos/procesos/proceso-1.webp",
  alt: "Dumplings crudos recién doblados sobre una charola con harina, junto a un rodillo de cocina",
  width: 750,
  height: 1000,
};

/** Etiqueta tipo sticker sobre la foto (poner "" para quitarla). */
export const procesoFotoEtiqueta = "Doblados a mano";

export const proceso: PasoProceso[] = [
  {
    title: "Masas y rellenos desde cero",
    description: "Preparamos nuestras masas y rellenos desde cero, con ingredientes frescos.",
  },
  {
    title: "Doblado a mano",
    description: "Cada gyoza y cada dumpling lleva el doblado tradicional, hecho a mano.",
  },
  {
    title: "Al vapor o a la plancha",
    description: "Cuidamos los tiempos exactos de cocción, al vapor o dorados a la plancha.",
  },
  {
    title: "Listos para compartir",
    description: "Llegan a tu mesa en su punto ideal de temperatura y frescura.",
  },
];
