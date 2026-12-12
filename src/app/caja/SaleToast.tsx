"use client";

import { useEffect } from "react";
import { avisoVentaMs } from "@/lib/data/caja";
import { formatMXN } from "@/lib/utils";
import type { CompletedSale } from "./CheckoutDialog";

/**
 * Aviso de venta registrada: aparece arriba con una animación, muestra el número de orden en grande y se cierra
 * solo. No tapa el resto de la pantalla (se puede seguir vendiendo mientras está) y un toque lo cierra antes.
 */
export function SaleToast({ sale, onClose }: { sale: CompletedSale; onClose: () => void }) {
  useEffect(() => {
    const id = setTimeout(onClose, avisoVentaMs);
    return () => clearTimeout(id);
  }, [sale, onClose]);

  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-50 flex justify-center px-4">
      <button
        key={sale.number}
        type="button"
        onClick={onClose}
        role="status"
        aria-live="polite"
        data-testid="sale-toast"
        className="pointer-events-auto relative w-full max-w-sm overflow-hidden rounded-3xl bg-white px-6 pb-5 pt-4 text-center shadow-[0_12px_40px_-8px_rgba(59,36,24,0.5)] ring-4 ring-brand-ok motion-safe:animate-toast-in"
      >
        <p className="flex items-center justify-center gap-2 font-display text-lg font-bold text-brand-ok">
          <svg
            viewBox="0 0 24 24"
            className="h-6 w-6"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
          {sale.whatsapp ? "¡Pedido de WhatsApp registrado!" : "¡Pedido registrado!"}
        </p>
        <p className="font-display text-7xl font-bold leading-none text-brand-berryText" data-testid="order-number">
          #{sale.number}
        </p>
        <p className="mt-2 font-display text-xl font-bold text-brand-cocoa">
          {formatMXN(sale.total)}
          {sale.whatsapp && <span className="ml-3 text-base font-semibold text-brand-cocoaMuted">Se cobra al entregar</span>}
          {!sale.whatsapp && sale.payment === "efectivo" && sale.change !== null && (
            <span className="ml-3 text-brand-cocoaMuted">Cambio {formatMXN(sale.change)}</span>
          )}
          {!sale.whatsapp && sale.payment === "transferencia" && (
            <span className="ml-3 text-base font-semibold text-brand-cocoaMuted">Transferencia por confirmar</span>
          )}
        </p>
        {sale.whatsapp && (
          <p className="mt-2 text-base font-semibold text-brand-cocoa" data-testid="whatsapp-info">
            {sale.whatsapp.name} · {sale.whatsapp.delivery}
            <span className="block font-normal text-brand-cocoaMuted">{sale.whatsapp.place}</span>
          </p>
        )}
        <span
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-1.5 origin-left animate-drain bg-brand-ok"
          style={{ animationDuration: `${avisoVentaMs}ms` }}
        />
      </button>
    </div>
  );
}
