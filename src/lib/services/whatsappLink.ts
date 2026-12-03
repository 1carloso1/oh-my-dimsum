import type { OrderLine } from "@/types";
import { formatMXN } from "@/lib/utils";
import { describeSplit } from "@/lib/orderLines";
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

export function buildOrderMessage(lines: OrderLine[], total: number, note = ""): string {
  const detail = lines
    .map(({ item, quantity, split }) => {
      const detail = split ? ` (${describeSplit(split)})` : "";
      return `• ${quantity} × ${item.name}${detail} — ${formatMXN(item.price * quantity)}`;
    })
    .join("\n");
  const extra = note.trim() ? `\n\nNota: ${note.trim()}` : "";
  return `¡Hola! Quiero hacer este pedido\n\n${detail}\n\nTotal: ${formatMXN(total)}${extra}`;
}
