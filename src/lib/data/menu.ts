import type { MenuCategory } from "@/types";

// Transcrito del menú impreso del cliente (menu.png). Precios en MXN.
export const menu: MenuCategory[] = [
  {
    id: "gyozas-dumplings",
    title: "Gyozas y dumplings",
    tone: "blush",
    items: [
      { id: "gd-6", name: "Plato de 6 piezas", price: 125 },
      { id: "gd-8", name: "Plato de 8 piezas", price: 175 },
      { id: "gd-12", name: "Plato de 12 piezas", price: 235 },
    ],
  },
  {
    id: "rollos",
    title: "Nuestros rollos",
    tone: "coral",
    items: [
      { id: "rp-1", name: "Rollo primavera (1 pza.)", price: 35 },
      { id: "rp-3", name: "Rollo primavera (3 pzas.)", price: 90 },
      { id: "rp-5", name: "Rollo primavera (5 pzas.)", price: 160 },
    ],
  },
  {
    id: "paquetes rollitos",
    title: "Paquetes de rollitos primavera",
    tone: "cream",
    items: [
      { id: "pq-6", name: "6 gyozas/dumplings y 1 rollo primavera", price: 155 },
      { id: "pq-8", name: "8 gyozas/dumplings y 2 rollos primavera", price: 240 },
      { id: "pq-12", name: "12 gyozas/dumplings y 3 rollos primavera", price: 325 },
    ],
  },
    {
    id: "paquetes arroz",
    title: "Paquetes de arroz",
    tone: "cream",
    items: [
      { id: "pq-6a", name: "6 gyozas/dumplings y 1 porción de arroz", price: 140 },
      { id: "pq-8", name: "8 gyozas/dumplings y 1 porción de arroz", price: 190 },
      { id: "pq-12", name: "12 gyozas/dumplings y 2 porciones de arroz", price: 265 },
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
      { id: "ex-pieza", name: "1 pieza de gyoza/dumpling", price: 25 },
      { id: "ex-verduras", name: "Porción extra de verduras", price: 20 },
      { id: "ex-arroz", name: "Porción extra de arroz", price: 20 },
      { id: "ex-salsa", name: "Porción extra de salsa", price: 10 },
    ],
  },
];
