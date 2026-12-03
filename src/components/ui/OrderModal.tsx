"use client";

import { useEffect, useId, useRef } from "react";
import { useOrder } from "@/hooks/useOrder";
import { buildOrderMessage, buildWhatsAppLink } from "@/lib/services/whatsappLink";
import { formatMXN } from "@/lib/utils";
import { ButtonLink } from "./Button";
import { CloseIcon, TrashIcon, WhatsAppIcon } from "./Icons";
import { describeSplit } from "@/lib/orderLines";
import { LineStepper } from "./QuantityStepper";

/** Resumen del pedido en ventana emergente: se revisa y edita antes de enviar el mensaje. */
export function OrderModal() {
  const { lines, totalItems, totalPrice, removeLine, clear, note, setNote, isOpen, close } = useOrder();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const noteId = useId();

  // <dialog> nativo: Escape, foco y fondo inerte vienen incluidos
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  // Evita que la página se desplace detrás de la ventana
  useEffect(() => {
    document.body.style.overflow = isOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  const href = buildWhatsAppLink(buildOrderMessage(lines, totalPrice, note));
  const focusRing =
    "focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa";

  return (
    <dialog
      ref={dialogRef}
      onClose={close}
      aria-labelledby={`${noteId}-title`}
      className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none bg-transparent p-0 backdrop:bg-brand-cocoa/55"
    >
      {/* Clic en el área oscura cierra la ventana */}
      <div
        className="flex h-full items-end justify-center sm:items-center sm:p-4"
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        <div className="flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-[2rem] bg-brand-bg shadow-[0_-10px_40px_-10px_rgba(59,36,24,0.45)] sm:rounded-[2rem]">
          <div className="flex items-center justify-between gap-4 border-b-2 border-dashed border-brand-blush px-6 py-4">
            <h2 id={`${noteId}-title`} className="font-display text-2xl font-bold text-brand-cocoa">
              Tu pedido
            </h2>
            <button
              type="button"
              onClick={close}
              aria-label="Cerrar resumen del pedido"
              className={`grid h-10 w-10 place-items-center rounded-full text-brand-cocoa transition-colors duration-150 hover:bg-brand-blush/40 ${focusRing}`}
            >
              <CloseIcon className="h-6 w-6" />
            </button>
          </div>

          {totalItems === 0 ? (
            <div className="px-6 py-10 text-center">
              <p className="text-lg text-brand-cocoaMuted">Tu pedido está vacío.</p>
              <ButtonLink href="#menu" onClick={close} className="mt-5">
                Ver el menú
              </ButtonLink>
            </div>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto px-6">
                <ul className="divide-y-2 divide-dotted divide-brand-cocoa/15">
                  {lines.map((line) => {
                    const { item, quantity, split } = line;
                    return (
                      <li key={line.key} className="py-4">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-lg leading-snug text-brand-cocoa">{item.name}</p>
                            {split && (
                              <p className="mt-0.5 text-base font-semibold text-brand-berryText">{describeSplit(split)}</p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => removeLine(line.key)}
                            aria-label={`Quitar ${item.name}${split ? ` (${describeSplit(split)})` : ""} del pedido`}
                            className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-brand-berryText transition-colors duration-150 hover:bg-brand-blush/40 ${focusRing}`}
                          >
                            <TrashIcon className="h-5 w-5" />
                          </button>
                        </div>
                        <div className="mt-2 flex items-center justify-between gap-3">
                          <LineStepper line={line} />
                          <p className="text-right">
                            <span className="block font-display text-xl font-bold text-brand-cocoa">
                              {formatMXN(item.price * quantity)}
                            </span>
                            {quantity > 1 && (
                              <span className="block text-sm text-brand-cocoaMuted">{formatMXN(item.price)} c/u</span>
                            )}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>

                <div className="pb-4 pt-2">
                  <label htmlFor={noteId} className="block text-base font-semibold text-brand-cocoa">
                    Nota para tu pedido (opcional)
                  </label>
                  <textarea
                    id={noteId}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    rows={2}
                    maxLength={300}
                    placeholder="Ej. punto de entrega y día que prefieres"
                    className={`mt-1.5 w-full resize-none rounded-2xl border-2 border-brand-blush bg-white px-4 py-3 text-lg text-brand-cocoa placeholder:text-brand-cocoaMuted ${focusRing}`}
                  />
                </div>
              </div>

              <div className="border-t-2 border-dashed border-brand-blush px-6 pb-6 pt-4">
                <p className="flex items-baseline justify-between">
                  <span className="font-display text-xl font-semibold text-brand-cocoa">Total</span>
                  <span className="font-display text-3xl font-bold text-brand-cocoa">{formatMXN(totalPrice)}</span>
                </p>
                <ButtonLink
                  href={href}
                  onClick={close}
                  icon={<WhatsAppIcon className="h-5 w-5" />}
                  className="mt-4 w-full"
                >
                  Enviar por WhatsApp
                </ButtonLink>
                <div className="mt-3 flex items-center justify-between gap-4">
                  <button
                    type="button"
                    onClick={close}
                    className={`rounded-md font-display text-base font-semibold text-brand-berryText underline underline-offset-4 ${focusRing}`}
                  >
                    Seguir agregando
                  </button>
                  <button
                    type="button"
                    onClick={clear}
                    className={`rounded-md text-base text-brand-cocoaMuted underline underline-offset-4 hover:text-brand-cocoa ${focusRing}`}
                  >
                    Vaciar pedido
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}