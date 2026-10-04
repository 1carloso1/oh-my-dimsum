"use client";

import { useOrder } from "@/hooks/useOrder";
import { formatMXN } from "@/lib/utils";
import { WhatsAppIcon } from "./Icons";

/** Barra inferior con el resumen del pedido. Solo aparece cuando hay productos agregados. */
export function OrderBar() {
  const { totalItems, totalPrice, open } = useOrder();
  if (totalItems === 0) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-50 px-3 pb-3 sm:px-6 sm:pb-5">
      <div
        role="region"
        aria-label="Tu pedido"
        className="mx-auto flex max-w-3xl items-center gap-3 rounded-[1.75rem] bg-brand-cocoa px-4 py-3 text-brand-bg shadow-[0_10px_30px_-8px_rgba(59,36,24,0.55)] sm:px-6"
      >
        <button
          type="button"
          onClick={open}
          className="min-w-0 flex-1 rounded-lg text-left focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cream"
        >
          <span className="block font-display text-lg font-semibold leading-tight">
            {totalItems} {totalItems === 1 ? "producto" : "productos"} · {formatMXN(totalPrice)}
          </span>
          <span className="text-sm text-brand-cream underline underline-offset-2">Ver pedido</span>
        </button>
        <button
          type="button"
          onClick={open}
          className="inline-flex shrink-0 items-center gap-2 rounded-full bg-brand-berry px-5 py-3 font-display text-base font-semibold text-white transition-colors duration-200 hover:bg-brand-berryHover focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cream sm:text-lg"
        >
          <WhatsAppIcon className="h-5 w-5" />
          Enviar pedido
        </button>
      </div>
    </div>
  );
}