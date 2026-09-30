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

// Fotos reales del cliente. Se muestran en este orden; para agregar una, sumar el archivo en
// /public/productos/ (WebP, ~1000 px de alto) y una entrada aquí con su tamaño real.
export const galeria: FotoProducto[] = [
  {
    src: "/productos/producto-5.webp",
    alt: "Tazón visto desde arriba con dumplings, gyozas, rollitos primavera y salsa",
    width: 1000,
    height: 1000,
  },
  {
    src: "/productos/producto-4.webp",
    alt: "Dumplings y rollitos primavera dorados con salsa, sobre fondo azul",
    width: 577,
    height: 1000,
  },
  {
    src: "/productos/producto-1.webp",
    alt: "Tazón lleno de dumplings con cebollín, ajonjolí y salsa",
    width: 577,
    height: 1000,
  },
  {
    src: "/productos/producto-3.webp",
    alt: "Pedido sellado con la etiqueta de Oh My Dimsum!, sostenido frente a un helecho",
    width: 577,
    height: 1000,
  },
  {
    src: "/productos/producto-6.webp",
    alt: "Tazón cerrado con etiqueta de Oh My Dimsum!, dumplings, rollitos y salsa",
    width: 927,
    height: 1000,
  },
  {
    src: "/productos/producto-2.webp",
    alt: "Varios pedidos en tazones de cartón con la etiqueta de Oh My Dimsum!",
    width: 975,
    height: 1000,
  },
];
