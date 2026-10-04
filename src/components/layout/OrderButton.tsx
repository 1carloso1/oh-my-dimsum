"use client";

import { useOrder } from "@/hooks/useOrder";

const style =
  "relative rounded-full bg-brand-berry px-3.5 py-2 font-display text-base font-semibold text-white transition-colors duration-200 hover:bg-brand-berryHover " +
  "focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa";

/**
 * Botón "Pedir" del header, ligado al pedido:
 * con productos agregados abre el resumen (con el contador); sin productos lleva al menú.
 */
export function OrderButton() {
  const { totalItems, open } = useOrder();

  if (totalItems === 0) {
    return (
      <a href="#menu" className={style}>
        Pedir
      </a>
    );
  }

  return (
    <button
      type="button"
      onClick={open}
      aria-label={`Ver pedido, ${totalItems} ${totalItems === 1 ? "producto" : "productos"}`}
      className={style}
    >
      Pedir
      <span
        aria-hidden="true"
        className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-brand-cocoa px-1 text-xs font-bold text-brand-bg"
      >
        {totalItems}
      </span>
    </button>
  );
}