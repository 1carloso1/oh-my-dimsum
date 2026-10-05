import type { Entrega } from "@/types";
import { capitalize } from "@/lib/utils";

// Puntos y horarios de entrega. Para agregar otro punto u horario, sumar una entrada al arreglo:
// se actualizan solos el Hero, Contacto y la respuesta de la FAQ.
// PENDIENTE: confirmar con el cliente si ambos puntos aplican los dos días.
// Entregas: horario + puntos agrupados por ciudad. Para agregar otra ciudad, punto u horario,
// editar este arreglo: se actualizan solos el Hero, Contacto y la respuesta de la FAQ.
export const entregas: Entrega[] = [
  {
    days: "jueves y sábados",
    hours: "3 a 5 pm",
    zones: [
      { city: "Guadalupe, Zac.", places: ["Office Depot", "Sam's Club"] },
      { city: "Zacatecas, Zac.", places: ["OXXO de la Isabelica"] },
    ],
  },
];

/** Opción fuera de los puntos fijos (sin día ni horario propio). Poner null para ocultarla. */
export const entregaOtra: { label: string; detail: string } | null = {
  label: "Otra ubicación",
  detail: "con costo extra",
};

export const entregasLabel = "Entregas solo sobre pedido";

const lista = new Intl.ListFormat("es", { style: "long", type: "conjunction" });

/** ["Office Depot", "Sam's Club"] → "Office Depot y Sam's Club" */
export function formatPlaces(places: string[]): string {
  return lista.format(places);
}

/** Un texto por horario: "jueves y sábados, 3 a 5 pm". El horario no se parte al saltar de línea. */
export function entregasResumenLista(): string[] {
  return entregas.map((e) => `${e.days}, ${e.hours.replace(/ /g, "\u00A0")}`);
}

/** Respuesta para la FAQ "¿Dónde realizas entregas?" (usa saltos de línea; el Accordion los respeta). */
export function entregasParaFaq(): string {
  const fijos = entregas
    .map((e) => {
      const horario = `${capitalize(e.days)}, de ${e.hours}.`;
      const zonas = e.zones.map((z) => `${z.city}: ${formatPlaces(z.places)}.`).join("\n");
      return `${horario}\n${zonas}`;
    })
    .join("\n\n");
  return entregaOtra ? `${fijos}\n${entregaOtra.label}: ${entregaOtra.detail}.` : fijos;
}