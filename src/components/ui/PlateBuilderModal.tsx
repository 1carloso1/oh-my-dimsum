"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { MenuItem, PieceSplit } from "@/types";
import { useOrder } from "@/hooks/useOrder";
import { halfAndHalfLabel, pieceTypes } from "@/lib/data/pieceTypes";
import { allOf, decrementSplit, evenSplit, incrementSplit, isValidSplit, splitTotal } from "@/lib/orderLines";
import { cn, formatMXN } from "@/lib/utils";
import { CloseIcon, MinusIcon, PlusIcon } from "./Icons";

const focusRing =
  "focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa";

const sameSplit = (a: PieceSplit, b: PieceSplit | null) =>
  b !== null && pieceTypes.every((t) => (a[t.id] ?? 0) === (b[t.id] ?? 0));

/**
 * Ventana para repartir las piezas de un plato o paquete entre los tipos de lib/data/pieceTypes.ts
 * (ej. 3 dumplings y 3 gyozas). Siempre suma exactamente las piezas del producto.
 */
export function PlateBuilderModal() {
  const { builderItem, closeBuilder } = useOrder();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const isOpen = builderItem !== null;

  // <dialog> nativo: Escape, foco y fondo inerte vienen incluidos
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  useEffect(() => {
    document.body.style.overflow = isOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  return (
    <dialog
      ref={dialogRef}
      onClose={closeBuilder}
      aria-labelledby="builder-title"
      className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none bg-transparent p-0 backdrop:bg-brand-cocoa/55"
    >
      <div
        className="flex h-full items-end justify-center sm:items-center sm:p-4"
        onClick={(e) => {
          if (e.target === e.currentTarget) closeBuilder();
        }}
      >
        <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-[2rem] bg-brand-bg shadow-[0_-10px_40px_-10px_rgba(59,36,24,0.45)] sm:rounded-[2rem]">
          {/* Se monta solo con un producto: cada vez que se abre, el reparto empieza en cero */}
          {builderItem && <BuilderBody key={builderItem.id} item={builderItem} onClose={closeBuilder} />}
        </div>
      </div>
    </dialog>
  );
}

function BuilderBody({ item, onClose }: { item: MenuItem; onClose: () => void }) {
  const { add } = useOrder();
  const pieces = item.pieces ?? 0;
  const [split, setSplit] = useState<PieceSplit>({});
  const hintId = useId();

  const total = splitTotal(split);
  const missing = pieces - total;
  const complete = isValidSplit(split, pieces);
  const half = evenSplit(pieces);

  const confirm = () => {
    if (!complete) return;
    add(item, split);
    onClose();
  };

  return (
    <>
      <div className="flex items-start justify-between gap-4 border-b-2 border-dashed border-brand-blush px-6 py-4">
        <div>
          <h2 id="builder-title" className="font-display text-2xl font-bold leading-tight text-brand-cocoa">
            {item.name}
          </h2>
          <p className="mt-1 text-base text-brand-cocoaMuted">
            {pieces === 1 ? "Elige el tipo de pieza." : `Reparte tus ${pieces} piezas como quieras.`}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar sin agregar"
          className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-brand-cocoa transition-colors duration-150 hover:bg-brand-blush/40 ${focusRing}`}
        >
          <CloseIcon className="h-6 w-6" />
        </button>
      </div>

      <div className="px-6 py-5">
        {/* Atajos (con 1 sola pieza no tienen sentido) */}
        <div className={cn("flex flex-wrap gap-2", pieces <= 1 && "hidden")}>
          {half && (
            <Chip active={sameSplit(split, half)} onClick={() => setSplit(half)}>
              {halfAndHalfLabel}
            </Chip>
          )}
          {pieceTypes.map((t) => (
            <Chip key={t.id} active={sameSplit(split, allOf(t.id, pieces))} onClick={() => setSplit(allOf(t.id, pieces))}>
              Solo {t.plural}
            </Chip>
          ))}
        </div>

        {/* Un renglón por tipo */}
        <ul className="mt-5 divide-y-2 divide-dotted divide-brand-cocoa/15">
          {pieceTypes.map((t) => {
            const n = split[t.id] ?? 0;
            return (
              <li key={t.id} className="flex items-center justify-between gap-3 py-3">
                <span className="font-display text-xl font-bold text-brand-cocoa">{t.label}</span>
                <div className="flex items-center gap-1 rounded-full bg-white/80 p-0.5 ring-2 ring-brand-berry">
                  <button
                    type="button"
                    onClick={() => setSplit((s) => decrementSplit(s, t.id))}
                    disabled={n === 0}
                    aria-label={`Quitar una pieza de ${t.singular}`}
                    className={`grid h-10 w-10 place-items-center rounded-full text-brand-berryText transition-colors duration-150 hover:bg-brand-blush/40 disabled:opacity-35 disabled:hover:bg-transparent ${focusRing}`}
                  >
                    <MinusIcon className="h-5 w-5" />
                  </button>
                  <span className="w-8 text-center font-display text-xl font-bold text-brand-cocoa" aria-label={`${n} de ${t.plural}`}>
                    {n}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSplit((s) => incrementSplit(s, t.id, pieces))}
                    aria-label={`Agregar una pieza de ${t.singular}`}
                    className={`grid h-10 w-10 place-items-center rounded-full bg-brand-berry text-white transition-colors duration-150 hover:bg-brand-berryHover ${focusRing}`}
                  >
                    <PlusIcon className="h-5 w-5" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>

        {/* Avance */}
        <div className="mt-4">
          <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-brand-blush/50">
            <div
              className="h-full rounded-full bg-brand-berry transition-[width] duration-200"
              style={{ width: `${pieces ? (total / pieces) * 100 : 0}%` }}
            />
          </div>
          <p id={hintId} aria-live="polite" className="mt-2 text-base font-semibold text-brand-cocoa">
            {complete
              ? `Listo: ${total} de ${pieces} piezas`
              : `Llevas ${total} de ${pieces} — te ${missing === 1 ? "falta 1 pieza" : `faltan ${missing} piezas`}`}
          </p>
        </div>
      </div>

      <div className="border-t-2 border-dashed border-brand-blush px-6 pb-6 pt-4">
        <button
          type="button"
          onClick={confirm}
          disabled={!complete}
          aria-describedby={hintId}
          className={`w-full rounded-full bg-brand-berry px-6 py-3 font-display text-lg font-semibold text-white shadow-plate transition-[background-color,transform,box-shadow,opacity] duration-200 ease-out hover:bg-brand-berryHover active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none disabled:hover:bg-brand-berry disabled:active:translate-y-0 ${focusRing}`}
        >
          Agregar al pedido · {formatMXN(item.price)}
        </button>
      </div>
    </>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "rounded-full px-4 py-2 font-display text-base font-bold ring-2 transition-colors duration-150",
        active ? "bg-brand-berry text-white ring-brand-berry" : "bg-white text-brand-berryText ring-brand-rose/40 hover:bg-white/70",
        focusRing,
      )}
    >
      {children}
    </button>
  );
}
