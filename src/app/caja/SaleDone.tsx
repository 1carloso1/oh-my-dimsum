"use client";

import { useEffect, useRef } from "react";
import { formatMXN } from "@/lib/utils";
import type { CompletedSale } from "./CheckoutDialog";

/** Pantalla completa con el número de orden en grande, para mostrársela al cliente. */
export function SaleDone({ sale, onNext }: { sale: CompletedSale; onNext: () => void }) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => button.current?.focus(), []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sale-done-title"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-brand-bg px-6 text-center"
    >
      <p id="sale-done-title" className="font-display text-2xl font-semibold text-brand-cocoaMuted">
        Tu número de orden
      </p>
      <p
        className="mt-2 font-display text-[9rem] font-bold leading-none text-brand-berryText sm:text-[12rem]"
        data-testid="order-number"
      >
        #{sale.number}
      </p>
      <p className="mt-6 font-display text-3xl font-bold text-brand-cocoa">Total {formatMXN(sale.total)}</p>
      {sale.payment === "efectivo" && sale.change !== null && (
        <p className="mt-3 rounded-full bg-brand-cream px-6 py-2 font-display text-2xl font-bold text-brand-cocoa">
          Cambio {formatMXN(sale.change)}
        </p>
      )}
      {sale.payment === "transferencia" && (
        <p className="mt-3 text-xl text-brand-cocoaMuted">Pago por transferencia (por confirmar)</p>
      )}
      <button
        ref={button}
        type="button"
        onClick={onNext}
        className="mt-10 rounded-full bg-brand-berry px-10 py-4 font-display text-xl font-bold text-white shadow-plate hover:bg-brand-berryHover focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa"
      >
        Nueva venta
      </button>
    </div>
  );
}
