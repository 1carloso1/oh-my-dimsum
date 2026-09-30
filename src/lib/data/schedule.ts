import type { Entrega } from "@/types";
import { capitalize } from "@/lib/utils";

// Puntos y horarios de entrega. Para agregar otro punto u horario, sumar una entrada al arreglo:
// se actualizan solos el Hero, Contacto y la respuesta de la FAQ.
// PENDIENTE: confirmar con el cliente si ambos puntos aplican los dos días.
export const entregas: Entrega[] = [
  {
    days: "jueves y sábados",
    hours: "2 a 5 pm",
    places: ["Office Depot", "Sam's Club"],
  },
];

export const entregasLabel = "Entregas";

const lista = new Intl.ListFormat("es", { style: "long", type: "conjunction" });

/** ["Office Depot", "Sam's Club"] → "Office Depot y Sam's Club" */
export function formatPlaces(places: string[]): string {
  return lista.format(places);
}

/** "jueves y sábados, 2 a 5 pm" (varias entradas se unen con " · "). */
export function entregasResumen(): string {
  return entregas.map((e) => `${e.days}, ${e.hours}`).join(" · ");
}

/** Respuesta para la FAQ "¿Dónde realizas entregas?". */
export function entregasParaFaq(): string {
  return entregas
    .map((e) => `${capitalize(e.days)}, de ${e.hours}, en ${formatPlaces(e.places)}.`)
    .join(" ");
}
