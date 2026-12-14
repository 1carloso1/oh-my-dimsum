"use client";

import type { MenuItem, OrderLine } from "@/types";
import { useMenu } from "@/hooks/useMenu";
import { useOrder } from "@/hooks/useOrder";
import { cn } from "@/lib/utils";
import { MinusIcon, PlusIcon } from "./Icons";

const btn =
  "grid h-10 w-10 place-items-center rounded-full transition-colors duration-150 " +
  "focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa";
const btnSmall = "h-9 w-9";
const minusClass = cn(btn, btnSmall, "text-brand-berryText hover:bg-brand-blush/40");
const plusClass = cn(btn, btnSmall, "bg-brand-berry text-white hover:bg-brand-berryHover");

function Count({ value }: { value: number }) {
  return (
    <span key={value} className="w-6 text-center font-display text-lg font-bold text-brand-cocoa motion-safe:animate-pop" aria-live="polite">
      {value}
    </span>
  );
}

/**
 * Botón + del menú.
 * - Producto directo (rollos, extras, congelados): + y − normales.
 * - Producto con piezas (plato o paquete): + abre la ventana para repartir dumpling/gyoza; el contador
 *   suma todos sus repartos y se editan o quitan desde el resumen del pedido (cada reparto es una línea).
 */
export function QuantityStepper({ item }: { item: MenuItem }) {
  const { quantityOf, add, decrement, openBuilder } = useOrder();
  const { isSoldOut } = useMenu();
  const qty = quantityOf(item.id);
  const hasPieces = item.pieces !== undefined;
  const addOne = () => (hasPieces ? openBuilder(item) : add(item));

  // Agotado: no se puede agregar (la etiqueta "Agotado" la pone la lista del menú).
  if (isSoldOut(item.id) && qty === 0) {
    return (
      <button
        type="button"
        disabled
        aria-label={`${item.name}: agotado`}
        className={cn(btn, "cursor-not-allowed bg-brand-cocoa/10 text-brand-cocoa/40")}
      >
        <PlusIcon className="h-5 w-5" />
      </button>
    );
  }

  if (qty === 0) {
    return (
      <button
        type="button"
        onClick={addOne}
        aria-label={hasPieces ? `Elegir piezas de ${item.name}` : `Agregar ${item.name} al pedido`}
        className={cn(btn, "bg-brand-berry text-white hover:bg-brand-berryHover")}
      >
        <PlusIcon className="h-5 w-5" />
      </button>
    );
  }

  return (
    <div className="flex items-center gap-1 rounded-full bg-white/80 p-0.5 ring-2 ring-brand-berry">
      {!hasPieces && (
        <button type="button" onClick={() => decrement(item.id)} aria-label={`Quitar uno de ${item.name}`} className={minusClass}>
          <MinusIcon className="h-5 w-5" />
        </button>
      )}
      <span className={cn(hasPieces && "pl-3")}>
        <Count value={qty} />
      </span>
      <button
        type="button"
        onClick={addOne}
        aria-label={hasPieces ? `Armar otro ${item.name}` : `Agregar otro ${item.name}`}
        className={plusClass}
      >
        <PlusIcon className="h-5 w-5" />
      </button>
    </div>
  );
}

/** + y − de una línea del resumen del pedido (cada línea es un producto con su reparto). */
export function LineStepper({ line }: { line: OrderLine }) {
  const { increment, decrement } = useOrder();
  return (
    <div className="flex items-center gap-1 rounded-full bg-white/80 p-0.5 ring-2 ring-brand-berry">
      <button type="button" onClick={() => decrement(line.key)} aria-label={`Quitar uno de ${line.item.name}`} className={minusClass}>
        <MinusIcon className="h-5 w-5" />
      </button>
      <Count value={line.quantity} />
      <button type="button" onClick={() => increment(line.key)} aria-label={`Agregar otro ${line.item.name}`} className={plusClass}>
        <PlusIcon className="h-5 w-5" />
      </button>
    </div>
  );
}
