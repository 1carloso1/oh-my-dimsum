import type { FotoProducto, MenuSheet } from "@/types";

/**
 * "Hojas" del menú: cada una es una pestaña que agrupa categorías de menu.ts.
 * - label: texto corto de la pestaña.
 * - categoryIds: ids de menu.ts que se muestran en esa hoja, en orden (cada categoría va en una sola hoja).
 * - photos: fotos de la hoja, se ven en un carrusel (opcional). Sin fotos se muestra la mascota (menuFallbackPhoto).
 *   Para agregar una foto: archivo en /public/productos/ (WebP; npm run optimize:images) + una entrada aquí
 *   con su `alt` y su tamaño real en píxeles. Se muestran en el orden del arreglo.
 *   El marco es cuadrado (1:1) en todas las pantallas y la foto se recorta para llenarlo, así que no hay que
 *   editarlas: cualquier tamaño sirve. Lo ideal es 1000×1000 (nada se recorta); en una foto vertical u horizontal
 *   se pierden los bordes. Si se corta algo importante, agrega `position` a la foto (ej. "center top" o "50% 30%").
 */
export const menuSheets: MenuSheet[] = [
  {
    id: "platos",
    label: "Platos y rollos",
    categoryIds: ["gyozas-dumplings", "rollos"],
    photos: [
      {
        src: "/productos/platos/plato-1.webp",
        alt: "Tazón en la mano con arroz y ajonjolí negro, verdura y dumplings",
        width: 1000,
        height: 1000,
      },
      {
        src: "/productos/platos/plato-2.webp",
        alt: "Dumpling levantado con palillos sobre un tazón con arroz, verdura y salsa",
        width: 1000,
        height: 1000,
      },
      {
        src: "/productos/platos/plato-3.webp",
        alt: "Tazón de dumplings con verdura, cebollín y ajonjolí sobre una mesa de madera",
        width: 1000,
        height: 1000,
      },
      {
        src: "/productos/platos/plato-4.webp",
        alt: "Tazón visto desde arriba con dumplings, cebollín, ajonjolí y salsa",
        width: 1000,
        height: 1000,
      },
    ],
  },
  {
    id: "paquetes",
    label: "Paquetes",
    categoryIds: ["paquetes-rollitos", "paquetes-arroz"],
    photos: [
      {
        src: "/productos/paquetes/paquete-1.webp",
        alt: "Varios tazones cerrados con etiqueta rosa de Oh My Dimsum!",
        width: 1000,
        height: 1000,
      },
      {
        src: "/productos/paquetes/paquete-2.webp",
        alt: "Tazón abierto con dumplings, un rollito primavera, cebollín y salsa",
        width: 1000,
        height: 1000,
      },
    ],
  },
  {
    id: "congelados",
    label: "Congelados",
    categoryIds: ["congelados"],
  },
  {
    id: "extras",
    label: "Extras",
    categoryIds: ["extras"],
  },
];

/** Imagen de las hojas que aún no tienen foto. */
export const menuFallbackPhoto: FotoProducto = {
  src: "/brand/mascota-delicioso.webp",
  alt: "Mascota de Oh My Dimsum!: una perrita con mandil y un letrero que dice Delicioso",
  width: 888,
  height: 1275,
};

/** Texto del botón al final de cada hoja ("Ver Paquetes"). */
export const menuNextLabel = "Ver";
export const menuTablistLabel = "Secciones del menú";
