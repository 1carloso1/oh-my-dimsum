"use client";

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import type { MenuItem, PieceSplit, PieceType } from "@/types";
import { useMenu } from "@/hooks/useMenu";
import { useOrder } from "@/hooks/useOrder";
import { asksFilling, fillingTypes } from "@/lib/fillings";
import { halfAndHalfLabel, pieceTypes } from "@/lib/data/pieceTypes";
import { allOf, decrementSplit, evenSplit, incrementSplit, isValidSplit, splitTotal } from "@/lib/orderLines";
import { cn, formatMXN } from "@/lib/utils";
import { CloseIcon, MinusIcon, PlusIcon } from "./Icons";
import { SoldOutTag } from "./SoldOutTag";

const focusRing =
  "focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa";

const sameSplit = (a: PieceSplit, b: PieceSplit | null, types: PieceType[]) =>
  b !== null && types.every((t) => (a[t.id] ?? 0) === (b[t.id] ?? 0));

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
  const { fillings } = useMenu();
  const pieces = item.pieces ?? 0;
  const hintId = useId();

  // Relleno: solo se pregunta con 2 o más rellenos visibles. Los agotados se ven pero no se pueden elegir.
  const askFilling = asksFilling(item, fillings);
  const fTypes = useMemo(() => fillingTypes(fillings), [fillings]);
  const soldOut = useMemo(() => new Set(fillings.filter((f) => f.soldOut).map((f) => f.id)), [fillings]);
  const choosable = fTypes.filter((t) => !soldOut.has(t.id));

  const [split, setSplit] = useState<PieceSplit>({});
  // Si solo queda un relleno que se pueda elegir, ya viene elegido.
  const [fillSplit, setFillSplit] = useState<PieceSplit>(() => (choosable.length === 1 ? allOf(choosable[0].id, pieces) : {}));

  const formComplete = isValidSplit(split, pieces);
  const fillComplete = !askFilling || isValidSplit(fillSplit, pieces, fTypes);
  const complete = formComplete && fillComplete;

  const confirm = () => {
    if (!complete) return;
    add(item, split, askFilling ? fillSplit : undefined);
    onClose();
  };

  const missingText = !formComplete
    ? `Falta repartir gyoza/dumpling (${splitTotal(split)} de ${pieces})`
    : `Falta elegir el relleno (${splitTotal(fillSplit)} de ${pieces})`;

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
        <SplitSection
          heading={askFilling ? "Gyoza o dumpling" : null}
          types={pieceTypes}
          choosable={pieceTypes}
          split={split}
          onChange={setSplit}
          pieces={pieces}
          noun={(t) => `de ${t.singular}`}
          only={(t) => t.plural}
        />

        {askFilling && (
          <div className="mt-6 border-t-2 border-dashed border-brand-blush pt-5">
            <SplitSection
              heading="Relleno"
              types={fTypes}
              choosable={choosable}
              soldOut={soldOut}
              notes={Object.fromEntries(fillings.map((f) => [f.id, f.description]))}
              split={fillSplit}
              onChange={setFillSplit}
              pieces={pieces}
              noun={(t) => `de relleno ${t.label.toLowerCase()}`}
              only={(t) => t.label.toLowerCase()}
            />
          </div>
        )}

      </div>

      {/* Pegado abajo: con dos secciones la ventana es larga y el botón siempre debe verse */}
      <div className="sticky bottom-0 border-t-2 border-dashed border-brand-blush bg-brand-bg px-6 pb-6 pt-3">
        <p id={hintId} aria-live="polite" className="mb-2 text-base font-semibold text-brand-cocoa">
          {complete ? `Listo: ${pieces} piezas` : missingText}
        </p>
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

/**
 * Un reparto de las piezas entre varios tipos (gyoza/dumpling, o rellenos): atajos, un renglón por tipo y una barra de
 * avance. `choosable` son los tipos que se pueden elegir (los agotados se ven pero quedan apagados).
 */
function SplitSection({
  heading,
  types,
  choosable,
  soldOut = new Set<string>(),
  notes = {},
  split,
  onChange,
  pieces,
  noun,
  only,
}: {
  heading: string | null;
  types: PieceType[];
  choosable: PieceType[];
  soldOut?: Set<string>;
  notes?: Record<string, string>;
  split: PieceSplit;
  onChange: (next: PieceSplit | ((prev: PieceSplit) => PieceSplit)) => void;
  pieces: number;
  /** "de dumpling", "de relleno res": para los nombres de los botones. */
  noun: (t: PieceType) => string;
  /** Texto del atajo de un solo tipo: "dumplings", "puerco". */
  only: (t: PieceType) => string;
}) {
  const total = splitTotal(split);
  const half = choosable.length >= 2 ? evenSplit(pieces, choosable) : null;
  const headingId = useId();
  return (
    <section aria-labelledby={heading ? headingId : undefined}>
      {heading && (
        <h3 id={headingId} className="font-display text-xl font-bold text-brand-berryText">
          {heading}
        </h3>
      )}

      {/* Atajos (con 1 sola pieza o un solo tipo posible no tienen sentido) */}
      <div className={cn("mt-2 flex flex-wrap gap-2", (pieces <= 1 || choosable.length < 2) && "hidden")}>
        {half && (
          <Chip active={sameSplit(split, half, types)} onClick={() => onChange(half)}>
            {halfAndHalfLabel}
          </Chip>
        )}
        {choosable.map((t) => (
          <Chip key={t.id} active={sameSplit(split, allOf(t.id, pieces), types)} onClick={() => onChange(allOf(t.id, pieces))}>
            Solo {only(t)}
          </Chip>
        ))}
      </div>

      {/* Un renglón por tipo */}
      <ul className="mt-3 divide-y-2 divide-dotted divide-brand-cocoa/15">
        {types.map((t) => {
          const n = split[t.id] ?? 0;
          const off = soldOut.has(t.id);
          return (
            <li key={t.id} className={cn("flex items-center justify-between gap-3 py-3", off && "opacity-60")}>
              <span className="min-w-0">
                <span className="font-display text-xl font-bold text-brand-cocoa">{t.label}</span>
                {off && <SoldOutTag />}
                {notes[t.id] && <span className="block text-sm text-brand-cocoaMuted">{notes[t.id]}</span>}
              </span>
              <div className="flex shrink-0 items-center gap-1 rounded-full bg-white/80 p-0.5 ring-2 ring-brand-berry">
                <button
                  type="button"
                  onClick={() => onChange((s) => decrementSplit(s, t.id))}
                  disabled={n === 0}
                  aria-label={`Quitar una pieza ${noun(t)}`}
                  className={`grid h-10 w-10 place-items-center rounded-full text-brand-berryText transition-colors duration-150 hover:bg-brand-blush/40 disabled:opacity-35 disabled:hover:bg-transparent ${focusRing}`}
                >
                  <MinusIcon className="h-5 w-5" />
                </button>
                <span className="w-8 text-center font-display text-xl font-bold text-brand-cocoa" aria-label={`${n} ${noun(t)}`}>
                  {n}
                </span>
                <button
                  type="button"
                  onClick={() => onChange((s) => incrementSplit(s, t.id, pieces, choosable))}
                  disabled={off}
                  aria-label={`Agregar una pieza ${noun(t)}`}
                  className={`grid h-10 w-10 place-items-center rounded-full bg-brand-berry text-white transition-colors duration-150 hover:bg-brand-berryHover disabled:opacity-35 disabled:hover:bg-brand-berry ${focusRing}`}
                >
                  <PlusIcon className="h-5 w-5" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      {/* Avance */}
      <div className="mt-3">
        <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-brand-blush/50">
          <div
            className="h-full rounded-full bg-brand-berry transition-[width] duration-200"
            style={{ width: `${pieces ? (total / pieces) * 100 : 0}%` }}
          />
        </div>
        <p className="mt-1 text-sm text-brand-cocoaMuted">
          {total === pieces ? `${total} de ${pieces} piezas` : `Llevas ${total} de ${pieces}`}
        </p>
      </div>
    </section>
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
