import type { MenuCategory } from "@/types";

// Transcrito del menú impreso del cliente (menu.png). Precios en MXN.
export const menu: MenuCategory[] = [
  {
    id: "gyozas-dumplings",
    title: "Gyozas y dumplings",
    tone: "blush",
    items: [
      { id: "gd-6", name: "Plato de 6 piezas", price: 80 },
      { id: "gd-8", name: "Plato de 8 piezas", price: 100 },
      { id: "gd-12", name: "Plato de 12 piezas", price: 150 },
    ],
  },
  {
    id: "rollos",
    title: "Nuestros rollos",
    tone: "coral",
    items: [
      { id: "rp-1", name: "Rollo primavera (1 pza.)", price: 30 },
      { id: "rp-3", name: "Rollo primavera (3 pzas.)", price: 80 },
      { id: "rp-5", name: "Rollo primavera (5 pzas.)", price: 140 },
    ],
  },
  {
    id: "paquetes",
    title: "Paquetes",
    tone: "cream",
    items: [
      { id: "pq-6", name: "6 gyozas/dumplings y 1 rollo primavera", price: 110 },
      { id: "pq-8", name: "8 gyozas/dumplings y 2 rollos primavera", price: 170 },
      { id: "pq-12", name: "12 gyozas/dumplings y 3 rollos primavera", price: 230 },
    ],
  },
  {
    id: "extras",
    title: "Extras",
    tone: "outline",
    items: [
      { id: "ex-pieza", name: "1 pieza de gyoza/dumpling", price: 15 },
      { id: "ex-verduras", name: "Porción extra de verduras", price: 10 },
      { id: "ex-salsa", name: "Porción extra de salsa", price: 5 },
    ],
  },
];
