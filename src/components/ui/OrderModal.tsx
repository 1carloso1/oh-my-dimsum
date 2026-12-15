"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useOrder } from "@/hooks/useOrder";
import { useOrderSubmit } from "@/hooks/useOrderSubmit";
import { site } from "@/lib/data/site";
import { formatMXN } from "@/lib/utils";
import { buildOrderMessage, buildWhatsAppLink } from "@/lib/services/whatsappLink";
import { useLocalSale } from "@/hooks/useLocalSale";
import { useDeliveryTimes } from "@/hooks/useDeliveryTimes";
import { deliveryDatesFor, nowInZone } from "@/lib/deliveryDates";
import { describeOrderInfo, validateDetails } from "@/lib/orderDetails";
import { ButtonLink, buttonClass } from "./Button";
import { DeliveryForm } from "./DeliveryForm";
import { CloseIcon, TrashIcon, WhatsAppIcon } from "./Icons";
import { useMenu } from "@/hooks/useMenu";
import { describeSplit } from "@/lib/orderLines";
import { describeLinePieces } from "@/lib/fillings";
import { LineStepper } from "./QuantityStepper";
import { SoldOutTag } from "./SoldOutTag";

/** Resumen del pedido en ventana emergente: se revisa y edita antes de enviar el mensaje. */
export function OrderModal() {
  const {
    lines,
    soldOutLines,
    soldOutFillingNames,
    totalItems,
    totalPrice,
    removeLine,
    clear,
    details,
    setDetails,
    hasLastOrder,
    repeatLastOrder,
    rememberOrder,
    isOpen,
    close,
  } = useOrder();
  const { fillings } = useMenu();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const noteId = useId();
  const formRef = useRef<HTMLDivElement>(null);
  // Fechas calculadas en el navegador (no en el servidor) y al abrir, para que "hoy" siempre sea el de hoy.
  // Si hay venta local activa hoy (se empieza desde el panel), también se ofrece pedir para hoy.
  const [now, setNow] = useState<Date | null>(null);
  const { sale: localSale, refresh: refreshLocalSale } = useLocalSale(isOpen);
  const dates = useMemo(() => (now ? deliveryDatesFor(now, localSale) : []), [now, localSale]);
  // Los errores solo se muestran después de intentar enviar.
  const [showErrors, setShowErrors] = useState(false);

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

  const errors = useMemo(() => validateDetails(details, dates), [details, dates]);
  const times = useDeliveryTimes();
  const info = describeOrderInfo(details, dates, times);
  const hasSoldOut = soldOutLines.length > 0;
  const href = info ? buildWhatsAppLink(buildOrderMessage(lines, totalPrice, info, undefined, fillings)) : "";

  // Con el registro activo el pedido se guarda primero (y de ahí sale el folio); el WhatsApp se abre con un clic aparte.
  const onSaved = useCallback(() => {
    rememberOrder();
    clear();
  }, [rememberOrder, clear]);
  const {
    state: submitState,
    submit,
    reset: resetSubmit,
  } = useOrderSubmit({
    lines,
    details,
    info,
    fillings,
    onSaved,
  });
  const sent = submitState.status === "sent" ? submitState : null;
  const sending = submitState.status === "sending";
  const closeAndReset = () => {
    resetSubmit();
    close();
  };

  useEffect(() => {
    if (isOpen) setNow(nowInZone());
    else {
      setShowErrors(false);
      resetSubmit();
    }
  }, [isOpen, resetSubmit]);

  // Si el servidor rechazó el pedido por la fecha, se recalculan las fechas y se muestran los avisos.
  useEffect(() => {
    if (submitState.status === "rejected" && submitState.fields) {
      setNow(nowInZone());
      refreshLocalSale();
      setShowErrors(true);
    }
  }, [submitState, refreshLocalSale]);

  // Si falta algo, muestra los avisos y lleva el foco al primer campo con error.
  const showMissing = () => {
    setShowErrors(true);
    requestAnimationFrame(() => {
      const first = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
      first?.scrollIntoView({ block: "center", behavior: "smooth" });
      first?.focus({ preventScroll: true });
    });
  };
  const focusRing =
    "focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa";

  return (
    <dialog
      ref={dialogRef}
      onClose={closeAndReset}
      aria-labelledby={`${noteId}-title`}
      className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none bg-transparent p-0 backdrop:bg-brand-cocoa/55"
    >
      {/* Clic en el área oscura cierra la ventana */}
      <div
        className="flex h-full items-end justify-center sm:items-center sm:p-4"
        onClick={(e) => {
          if (e.target === e.currentTarget) closeAndReset();
        }}
      >
        <div className="flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-[2rem] bg-brand-bg shadow-[0_-10px_40px_-10px_rgba(59,36,24,0.45)] sm:rounded-[2rem]">
          <div className="flex items-center justify-between gap-4 border-b-2 border-dashed border-brand-blush px-6 py-4">
            <h2 id={`${noteId}-title`} className="font-display text-2xl font-bold text-brand-cocoa">
              Tu pedido
            </h2>
            <button
              type="button"
              onClick={closeAndReset}
              aria-label="Cerrar resumen del pedido"
              className={`grid h-10 w-10 place-items-center rounded-full text-brand-cocoa transition-colors duration-150 hover:bg-brand-blush/40 ${focusRing}`}
            >
              <CloseIcon className="h-6 w-6" />
            </button>
          </div>

          {sent ? (
            <div className="px-6 py-10 text-center" role="status">
              <p className="font-display text-3xl font-bold text-brand-cocoa">¡Pedido #{sent.number} registrado!</p>
              <p className="mt-3 text-lg text-brand-cocoaMuted">
                Total: <strong className="text-brand-cocoa">{formatMXN(sent.total)}</strong>. Último paso: mándanos el
                mensaje por WhatsApp para confirmar tu entrega.
              </p>
              <ButtonLink
                href={sent.href}
                onClick={closeAndReset}
                icon={<WhatsAppIcon className="h-5 w-5" />}
                className="mt-6 w-full"
              >
                Abrir WhatsApp
              </ButtonLink>
              <button
                type="button"
                onClick={closeAndReset}
                className={`mt-4 rounded-md text-base text-brand-cocoaMuted underline underline-offset-4 hover:text-brand-cocoa ${focusRing}`}
              >
                Cerrar
              </button>
            </div>
          ) : totalItems === 0 ? (
            <div className="px-6 py-10 text-center">
              <p className="text-lg text-brand-cocoaMuted">Tu pedido está vacío.</p>
              <div className="mt-5 flex flex-col items-center gap-3">
                {hasLastOrder && (
                  <button type="button" onClick={repeatLastOrder} className={buttonClass("primary")}>
                    Repetir mi último pedido
                  </button>
                )}
                <ButtonLink href="#menu" onClick={close} variant={hasLastOrder ? "outline" : "primary"}>
                  Ver el menú
                </ButtonLink>
              </div>
            </div>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto px-6">
                <ul className="divide-y-2 divide-dotted divide-brand-cocoa/15">
                  {lines.map((line) => {
                    const { item, quantity } = line;
                    const pieces = describeLinePieces(line, fillings, describeSplit);
                    const badFillings = soldOutFillingNames(line);
                    return (
                      <li key={line.key} className="py-4">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-lg leading-snug text-brand-cocoa">
                              {item.name}
                              {soldOutLines.includes(line) && <SoldOutTag />}
                            </p>
                            {pieces && <p className="mt-0.5 text-base font-semibold text-brand-berryText">{pieces}</p>}
                            {badFillings.length > 0 && (
                              <p className="mt-0.5 text-base font-semibold text-brand-cocoa">
                                Se agotó el relleno de {badFillings.join(" y ").toLowerCase()}: quita esta línea y vuelve a armarla.
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => removeLine(line.key)}
                            aria-label={`Quitar ${item.name}${pieces ? ` (${pieces})` : ""} del pedido`}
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

                <h3 className="mt-2 border-t-2 border-dashed border-brand-blush pt-5 font-display text-2xl font-bold text-brand-cocoa">
                  Datos de entrega
                </h3>
                <div ref={formRef}>
                  <DeliveryForm
                    details={details}
                    onChange={setDetails}
                    dates={dates}
                    localSale={localSale && dates.some((d) => d.special) ? localSale : null}
                    errors={showErrors ? errors : {}}
                  />
                </div>
              </div>

              <div className="border-t-2 border-dashed border-brand-blush px-6 pb-6 pt-4">
                <p className="flex items-baseline justify-between">
                  <span className="font-display text-xl font-semibold text-brand-cocoa">Total</span>
                  <span className="font-display text-3xl font-bold text-brand-cocoa">{formatMXN(totalPrice)}</span>
                </p>
                {!site.registrarPedidos ? (
                  info ? (
                    <ButtonLink
                      href={href}
                      onClick={() => {
                        rememberOrder();
                        close();
                      }}
                      icon={<WhatsAppIcon className="h-5 w-5" />}
                      className="mt-4 w-full"
                    >
                      Enviar por WhatsApp
                    </ButtonLink>
                  ) : (
                    <>
                      {showErrors && (
                        <p role="alert" className="mt-3 text-base font-semibold text-brand-berryText">
                          Faltan datos: revisa los campos marcados.
                        </p>
                      )}
                      <button type="button" onClick={showMissing} className={buttonClass("primary", "mt-4 w-full")}>
                        <WhatsAppIcon className="h-5 w-5" />
                        Enviar por WhatsApp
                      </button>
                    </>
                  )
                ) : (
                  <>
                    {!info && showErrors && (
                      <p role="alert" className="mt-3 text-base font-semibold text-brand-berryText">
                        Faltan datos: revisa los campos marcados.
                      </p>
                    )}
                    {hasSoldOut && (
                      <p role="alert" className="mt-3 text-base font-semibold text-brand-berryText">
                        Algo de tu pedido se agotó. Quita lo marcado como «Agotado» para continuar.
                      </p>
                    )}
                    {submitState.status === "rejected" && (
                      <p role="alert" className="mt-3 text-base font-semibold text-brand-berryText">
                        {submitState.message}
                      </p>
                    )}
                    {submitState.status === "failed" ? (
                      <>
                        <p role="alert" className="mt-3 text-base leading-snug text-brand-cocoa">
                          <span className="font-semibold">{submitState.message}</span> Puedes mandar tu pedido directo
                          por WhatsApp.
                        </p>
                        <ButtonLink
                          href={href}
                          onClick={() => {
                            rememberOrder();
                            closeAndReset();
                          }}
                          icon={<WhatsAppIcon className="h-5 w-5" />}
                          className="mt-3 w-full"
                        >
                          Enviar directo por WhatsApp
                        </ButtonLink>
                        {submitState.canRetry && (
                          <button
                            type="button"
                            onClick={() => void submit()}
                            className={`mt-3 w-full rounded-md py-1 font-display text-base font-semibold text-brand-berryText underline underline-offset-4 ${focusRing}`}
                          >
                            Intentar registrarlo otra vez
                          </button>
                        )}
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={sending || hasSoldOut}
                        onClick={info ? () => void submit() : showMissing}
                        className={buttonClass("primary", "mt-4 w-full disabled:cursor-not-allowed disabled:opacity-60")}
                      >
                        {sending ? (
                          "Registrando tu pedido…"
                        ) : (
                          <>
                            <WhatsAppIcon className="h-5 w-5" />
                            Confirmar pedido
                          </>
                        )}
                      </button>
                    )}
                  </>
                )}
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
