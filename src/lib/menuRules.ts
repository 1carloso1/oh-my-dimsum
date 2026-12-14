import { entregas, entregaAnticipacionDias } from "@/lib/data/schedule";
import { paymentMethods } from "@/lib/data/payments";
import { pagoPrefijo } from "@/lib/data/menuInfo";
import { noTimes, resumenConHoras, type DeliveryTimes } from "@/lib/deliveryTimes";

const disyuncion = new Intl.ListFormat("es", { style: "long", type: "disjunction" });

/** Cuánto tiempo antes hay que pedir (sale de entregaAnticipacionDias en schedule.ts). */
export function anticipationText(days: number): string {
  if (days <= 0) return "Puedes pedir el mismo día de tu entrega";
  if (days === 1) return "Pide hasta el día anterior a tu entrega";
  return `Pide con ${days} días de anticipación`;
}

/**
 * Las reglas del pedido, listas para mostrar bajo el título del menú: cuándo pedir, cuándo se entrega y cómo se paga.
 * Todo sale de los datos (schedule.ts, payments.ts y los horarios del panel), así que se actualiza solo.
 */
export function buildMenuRules(times: DeliveryTimes = noTimes): string[] {
  return [
    `${anticipationText(entregaAnticipacionDias)}.`,
    `Entregas: ${resumenConHoras(entregas, times).join("; ")}.`,
    `${pagoPrefijo} ${disyuncion.format(paymentMethods.map((m) => m.label.toLowerCase()))}.`,
  ];
}
