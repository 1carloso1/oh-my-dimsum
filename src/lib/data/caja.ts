/** Ajustes de la caja que el negocio puede cambiar sin tocar componentes. */

/** Billetes y monedas que se ofrecen como atajo al cobrar en efectivo (de menor a mayor). */
export const denominaciones = [20, 50, 100, 200, 500, 1000];

/** Cuántos atajos de "recibí" se muestran además de "Exacto". */
export const atajosMaximos = 3;

/** Tiempo máximo para entregar una venta local, en minutos. La barra de cada venta se vacía en este tiempo. */
export const tiempoEntregaMin = 15;

/** Cuando quedan estos minutos o menos, la barra pasa de verde a naranja (a rojo al agotarse el tiempo). */
export const alertaNaranjaMin = 5;

/** Cuánto se queda el aviso de "venta registrada" en pantalla, en milisegundos. */
export const avisoVentaMs = 3500;
