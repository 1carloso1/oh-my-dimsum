import type { DeliveryPoint, Entrega } from "@/types";
import { capitalize } from "@/lib/utils";

const lista = new Intl.ListFormat("es", { style: "long", type: "conjunction" });

/** [4, 6] → "jueves y sábados" (de lunes a domingo, en plural). */
export function describeWeekdays(weekdays: number[]): string {
  const names = [...new Set(weekdays)]
    .sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)) // lunes primero
    .map((d) => {
      const name = new Intl.DateTimeFormat("es", { weekday: "long" }).format(new Date(2026, 0, 4 + d)); // 4 ene 2026 = domingo
      return name.endsWith("s") ? name : `${name}s`;
    });
  return lista.format(names);
}

// ───────── PUNTOS Y HORARIOS DE ENTREGA ─────────
// Este es el único lugar que hay que editar para cambiar dónde y cuándo se entrega. Todo lo demás se
// actualiza solo: Hero, Contacto, respuesta de la FAQ y el selector de punto y día del pedido.
//  - Otro punto en una ciudad existente: agregarlo a `places`.
//  - Otra ciudad: agregar una zona (`city` + `places`).
//  - Otro día o más días: cambiar `weekdays` (0 = domingo … 6 = sábado). El texto "jueves y sábados" se genera solo.
//  - Puntos con días u horario distintos: agregar otro bloque al arreglo; en el pedido, cada punto ofrece
//    solo los días de su bloque.
// PENDIENTE: confirmar con el cliente si los tres puntos aplican los dos días.
const horarios: Omit<Entrega, "days">[] = [
  {
    weekdays: [4, 6],
    hours: "3 a 5 pm",
    zones: [
      { city: "Guadalupe, Zac.", places: ["Office Depot", "Sam's Club"] },
      { city: "Zacatecas, Zac.", places: ["OXXO de la Isabelica"] },
    ],
  },
];

export const entregas: Entrega[] = horarios.map((h) => ({ ...h, days: describeWeekdays(h.weekdays) }));

/** Opción fuera de los puntos fijos (sin día ni horario propio). Poner null para ocultarla. */
export const entregaOtra: { label: string; detail: string } | null = {
  label: "Otra ubicación",
  detail: "sujeto a disponibilidad y con costo extra",
};

/** Zona horaria del negocio: de aquí sale "hoy" para las fechas de entrega, sin importar dónde esté el cliente o el servidor. */
export const zonaHoraria = "America/Mexico_City";

/** Id de la opción "otra ubicación" en el selector del pedido. */
export const OTHER_POINT_ID = "otro";

/** Cuántos días antes se debe pedir: 1 = hasta el día anterior a la entrega (confirmado por el cliente). */
export const entregaAnticipacionDias = 1;

/** Cuántas fechas próximas se ofrecen por cada día de entrega: 1 = solo la más cercana (el próximo jueves y el próximo sábado). */
export const entregaFechasPorDia = 1;

/** "Guadalupe, Zac." + "Sam's Club" → "guadalupe-zac-sam-s-club" */
function slug(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Lista plana de puntos fijos para el selector del pedido (sale de `entregas`). */
export const deliveryPoints: DeliveryPoint[] = entregas.flatMap((e) =>
  e.zones.flatMap((z) =>
    z.places.map((place) => ({ id: slug(`${z.city} ${place}`), label: place, city: z.city, weekdays: e.weekdays, hours: e.hours })),
  ),
);

export const entregasLabel = "Entregas solo sobre pedido";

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