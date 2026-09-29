"use client";

import { useOrder } from "@/hooks/useOrder";
import { buildWhatsAppLink } from "@/lib/services/whatsappLink";
import { WhatsAppIcon } from "./Icons";

/** Botón flotante de WhatsApp; se oculta mientras la barra de pedido está visible. */
export function WhatsAppFloat() {
  const { totalItems } = useOrder();
  if (totalItems > 0) return null;

  return (
    <a
      href={buildWhatsAppLink()}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Escríbenos por WhatsApp"
      className="fixed bottom-5 right-5 z-50 grid h-14 w-14 place-items-center rounded-full bg-brand-berry text-white shadow-plate ring-4 ring-brand-bg transition-transform duration-200 hover:scale-105 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa"
    >
      <WhatsAppIcon className="h-7 w-7" />
    </a>
  );
}
