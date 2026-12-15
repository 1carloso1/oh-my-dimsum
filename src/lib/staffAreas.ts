/**
 * Nombres de las pantallas del personal. Cambiar uno aquí lo cambia en la barra de arriba, en el Inicio y en el título.
 * "panel" es la zona de administración: pedidos, menú, horarios y cierre del día.
 */
export const staffAreas = {
  panel: { name: "Administración", description: "Pedidos, menú, horarios y cierre del día" },
  caja: { name: "Caja", description: "Vender, cobrar y ver las ventas de hoy" },
  cocina: { name: "Cocina", description: "Pedidos en vivo para preparar y entregar" },
} as const;

export type StaffArea = keyof typeof staffAreas;
