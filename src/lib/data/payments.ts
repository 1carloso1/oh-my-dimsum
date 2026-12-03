import type { PaymentMethod } from "@/types";

/** Formas de pago que se ofrecen al pedir. Tarjeta queda fuera por ahora. */
export const paymentMethods: { id: PaymentMethod; label: string }[] = [
  { id: "efectivo", label: "Efectivo" },
  { id: "transferencia", label: "Transferencia" },
];
