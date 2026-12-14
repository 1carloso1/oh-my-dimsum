import type { MenuStatus } from "./types";

/**
 * Estado real de algo del menú en un día. "agotado" con `soldOutUntil` (solo por hoy) vuelve a estar disponible
 * cuando pasa ese día; las fechas son AAAA-MM-DD en la zona horaria del negocio, así que se comparan como texto.
 */
export function stateOn(status: MenuStatus, soldOutUntil: string | null, today: string): MenuStatus {
  if (status === "oculto") return "oculto";
  if (status === "agotado") return soldOutUntil && today > soldOutUntil ? "disponible" : "agotado";
  return "disponible";
}

const severity: Record<MenuStatus, number> = { disponible: 0, agotado: 1, oculto: 2 };

/** El peor de varios estados: un producto hereda lo oculto o agotado de su categoría y su hoja. */
export function worstOf(...states: MenuStatus[]): MenuStatus {
  return states.reduce((worst, s) => (severity[s] > severity[worst] ? s : worst), "disponible" as MenuStatus);
}
