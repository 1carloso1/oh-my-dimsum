import type { PieceType } from "@/types";

/**
 * Tipos de pieza entre los que el cliente reparte un plato o paquete (ver `pieces` en menu.ts).
 * El orden de este arreglo es el orden en que aparecen en el selector y en el mensaje de WhatsApp.
 * Para agregar un tipo más (ej. otro relleno), sumar otra entrada: la lógica del reparto no cambia.
 */
export const pieceTypes: PieceType[] = [
  { id: "dumpling", singular: "dumpling", plural: "dumplings", label: "Dumpling" },
  { id: "gyoza", singular: "gyoza", plural: "gyozas", label: "Gyoza" },
];

/** Botón rápido que reparte las piezas en partes iguales entre los tipos. */
export const halfAndHalfLabel = "Mitad y mitad";
