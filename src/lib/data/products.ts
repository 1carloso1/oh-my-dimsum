import type { Producto } from "@/types";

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
