"use client";

import type { MenuItem } from "@/types";
import { useOrder } from "@/hooks/useOrder";
import { cn } from "@/lib/utils";
import { MinusIcon, PlusIcon } from "./Icons";

const btn =
  "grid h-10 w-10 place-items-center rounded-full transition-colors duration-150 " +
  "focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa";

export function QuantityStepper({ item }: { item: MenuItem }) {
  const { quantityOf, add, remove } = useOrder();
  const qty = quantityOf(item.id);

  if (qty === 0) {
    return (
      <button
        type="button"
        onClick={() => add(item)}
        aria-label={`Agregar ${item.name} al pedido`}
        className={cn(btn, "bg-brand-berry text-white hover:bg-brand-berryHover")}
      >
        <PlusIcon className="h-5 w-5" />
      </button>
    );
  }

  return (
    <div className="flex items-center gap-1 rounded-full bg-white/80 p-0.5 ring-2 ring-brand-berry">
      <button
        type="button"
        onClick={() => remove(item)}
        aria-label={`Quitar uno de ${item.name}`}
        className={cn(btn, "h-9 w-9 text-brand-berryText hover:bg-brand-blush/40")}
      >
        <MinusIcon className="h-5 w-5" />
      </button>
      <span key={qty} className="w-6 text-center font-display text-lg font-bold text-brand-cocoa motion-safe:animate-pop" aria-live="polite">
        {qty}
      </span>
      <button
        type="button"
        onClick={() => add(item)}
        aria-label={`Agregar otro ${item.name}`}
        className={cn(btn, "h-9 w-9 bg-brand-berry text-white hover:bg-brand-berryHover")}
      >
        <PlusIcon className="h-5 w-5" />
      </button>
    </div>
  );
}
