import type { OrderLine } from "@/types";
import { formatMXN } from "@/lib/utils";
import { describeSplit } from "@/lib/orderLines";
import { describeLinePieces } from "@/lib/fillings";
import type { LiveFilling } from "@/lib/menu/types";
import type { OrderMessageInfo } from "@/lib/orderDetails";
import { site } from "../data/site";

/** Número en formato internacional sin "+" (ej. 524921234567). */
export function getWhatsAppNumber(): string {
  return site.whatsappNumber.replace(/\D/g, "");
}

/** 524922007299 → 492 200 72 99 */
export function formatPhone(international: string): string {
  const local = international.startsWith("52") ? international.slice(2) : international;
  if (local.length !== 10) return local;
  return `${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6, 8)} ${local.slice(8)}`;
}

export function buildWhatsAppLink(message = "¡Hola! Quiero hacer un pedido"): string {
  return `https://wa.me/${getWhatsAppNumber()}?text=${encodeURIComponent(message)}`;
}

/**
 * Mensaje del pedido. Con `info` (nombre, entrega, punto, pago) sale ordenado por secciones;
 * sin `info` solo lleva los productos y el total. Con `folio` (pedido ya registrado) el mensaje lo incluye.
 */
export function buildOrderMessage(lines: OrderLine[], total: number, info?: OrderMessageInfo, folio?: number, fillings: LiveFilling[] = []): string {
  const detail = lines
    .map((line) => {
      const { item, quantity } = line;
      const text = describeLinePieces(line, fillings, describeSplit);
      const pieces = text ? ` (${text})` : "";
      return `• ${quantity} × ${item.name}${pieces} — ${formatMXN(item.price * quantity)}`;
    })
    .join("\n");
  const header = info
    ? `\n\n*Nombre:* ${info.name}\n*Entrega:* ${info.delivery}\n*Lugar:* ${info.place}\n*Pago:* ${info.payment}`
    : "";
  const totalLine = `*Total:* ${formatMXN(total)}${info?.extraCost ? " (más el costo extra de entrega, por confirmar)" : ""}`;
  const note = info?.note ? `\n\nNota: ${info.note}` : "";
  return `¡Hola! Quiero hacer este pedido${folio ? ` *#${folio}*` : ""}${header}\n\n*Pedido:*\n${detail}\n\n${totalLine}${note}`;
}
