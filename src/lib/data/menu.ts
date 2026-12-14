import type { MenuCategory } from "@/types";

// Transcrito del menú impreso del cliente (menu.png). Precios en MXN.
// `pieces`: piezas de gyoza/dumpling que el cliente reparte entre los tipos de lib/data/pieceTypes.ts.
// Sin `pieces` el producto se agrega directo (rollos, extras de verdura/arroz/salsa y congelados, que son paquetes fijos).
// `description` (opcional) en categorías y productos: se ve bajo el título o bajo el nombre.
const incluye = "una porción de salsa de soya picante y una porción de ensalada de verduras";
const rolloRelleno = "rellenos de ensalada de verduras";

export const menu: MenuCategory[] = [
  {
    id: "gyozas-dumplings",
    title: "Gyozas y dumplings",
    tone: "blush",
    description: `Rellenos de carne de puerco con verduras (calabaza, zanahoria, apio y cebollín). Cada plato incluye ${incluye}.`,
    items: [
      { id: "gd-6", name: "Plato de 6 piezas", price: 125, pieces: 6 },
      { id: "gd-8", name: "Plato de 8 piezas", price: 175, pieces: 8 },
      { id: "gd-12", name: "Plato de 12 piezas", price: 235, pieces: 12 },
    ],
  },
  {
    id: "rollos",
    title: "Nuestros rollos",
    tone: "coral",
    description: `Rollitos primavera ${rolloRelleno} (calabaza, zanahoria, apio, cebolla morada, repollo y poro).`,
    items: [
      { id: "rp-1", name: "Rollo primavera (1 pza.)", price: 35 },
      { id: "rp-3", name: "Rollo primavera (3 pzas.)", price: 90 },
      { id: "rp-5", name: "Rollo primavera (5 pzas.)", price: 160 },
    ],
  },
  {
    id: "paquetes-rollitos",
    title: "Paquetes de rollitos primavera",
    tone: "cream",
    description: `Gyozas y dumplings rellenos de carne de puerco con verduras, y rollitos primavera ${rolloRelleno}. Cada paquete incluye ${incluye}.`,
    items: [
      { id: "pq-6", name: "6 gyozas/dumplings y 1 rollo primavera", price: 155, pieces: 6 },
      { id: "pq-8", name: "8 gyozas/dumplings y 2 rollos primavera", price: 240, pieces: 8 },
      { id: "pq-12", name: "12 gyozas/dumplings y 3 rollos primavera", price: 325, pieces: 12 },
    ],
  },
    {
    id: "paquetes-arroz",
    title: "Paquetes de arroz",
    tone: "cream",
    description: `Gyozas y dumplings rellenos de carne de puerco con verduras. Cada paquete incluye ${incluye}.`,
    items: [
      { id: "pa-6", name: "6 gyozas/dumplings y 1 porción de arroz", price: 140, pieces: 6 },
      { id: "pa-8", name: "8 gyozas/dumplings y 1 porción de arroz", price: 190, pieces: 8 },
      { id: "pa-12", name: "12 gyozas/dumplings y 2 porciones de arroz", price: 265, pieces: 12 },
    ],
  },
    {
    id: "congelados",
    title: "Congelados",
    tone: "ice",
    items: [
      { id: "co-10", name: "10 gyozas/dumplings", price: 125 },
      { id: "co-20", name: "20 gyozas/dumplings", price: 240 },
      { id: "co-30", name: "30 gyozas/dumplings", price: 345 },
    ],
  },
  {
    id: "extras",
    title: "Extras",
    tone: "outline",
    items: [
      { id: "ex-pieza", name: "1 pieza de gyoza/dumpling", price: 25, pieces: 1 },
      {
        id: "ex-verduras",
        name: "Porción extra de verduras",
        price: 20,
        description:
          "Ensalada de calabaza, zanahoria, apio, cebolla morada, repollo y poro, frita y sazonada con salsa de soya y vinagre de arroz.",
      },
      { id: "ex-arroz", name: "Porción extra de arroz", price: 20, description: "Arroz blanco al vapor." },
      {
        id: "ex-salsa",
        name: "Porción extra de salsa",
        price: 10,
        description: "Salsa de soya con salsa macha, limón y rebanadas de chile serrano.",
      },
    ],
  },
];
