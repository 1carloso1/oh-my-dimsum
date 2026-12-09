import type { FotoProducto, Producto } from "@/types";

// Textos tal cual los entregó el cliente (cuestionario B3).
// image: agregar cuando se tengan las fotos originales (carpeta de Drive) → /public/productos/*.webp
export const productos: Producto[] = [
  {
    id: "dumplings",
    name: "Dumplings",
    description:
      "La definición de la comodidad: un bocado tierno que esconde jugosos sabores, perfectos para disfrutar en compañía.",
  },
  {
    id: "gyozas",
    name: "Gyozas",
    description:
      "Le dan un toque crujiente a la tradición, con una textura dorada que complementa el relleno lleno de sabor.",
  },
  {
    id: "rollitos",
    name: "Rollitos primavera",
    description:
      "Pura felicidad crujiente: cada bocado es una sorpresa ligera que despierta el apetito.",
  },
];

// Galería de "Lo que preparamos" (carrusel). Se muestran en este orden; para agregar una, sumar el archivo en
// /public/productos/ (WebP, 1000 px de lado) y una entrada aquí con su tamaño real. Si el arreglo está vacío, el
// carrusel no se muestra (la sección queda con las ilustraciones y los textos).
// Ahora está vacía a propósito: las rutas anteriores (/productos/producto-N.webp) ya no existen desde que las fotos
// se ordenaron en carpetas, y las fotos nuevas ya salen en el menú. Conviene usar aquí fotos DISTINTAS a las del menú
// (por ejemplo, un acercamiento de cada tipo: dumpling, gyoza y rollito).
export const galeria: FotoProducto[] = [];

