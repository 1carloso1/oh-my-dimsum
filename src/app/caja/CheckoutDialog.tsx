"use client";

import { useEffect, useId, useMemo, useRef, useState, useTransition } from "react";
import { DeliveryForm } from "@/components/ui/DeliveryForm";
import { useLocalSale } from "@/hooks/useLocalSale";
import { useOrder } from "@/hooks/useOrder";
import { MinusIcon, PlusIcon, TrashIcon, CloseIcon } from "@/components/ui/Icons";
import { paymentMethods } from "@/lib/data/payments";
import { deliveryDatesFor, nowInZone } from "@/lib/deliveryDates";
import { emptyDetails, limits, validateDetails, type DetailErrors } from "@/lib/orderDetails";
import { describeSplit } from "@/lib/orderLines";
import { describeLinePieces } from "@/lib/fillings";
import { useMenu } from "@/hooks/useMenu";
import { cashShortcuts, changeFor, parsePesos } from "@/lib/caja/money";
import { cn, formatMXN } from "@/lib/utils";
import type { PaymentMethod } from "@/types";
import { createSale } from "./actions";

const focusRing =
  "focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa";
const inputClass = `mt-1 w-full rounded-xl border-2 border-brand-blush bg-white px-4 py-3 text-lg text-brand-cocoa ${focusRing}`;

export interface CompletedSale {
  number: number;
  total: number;
  payment: PaymentMethod;
  change: number | null;
  /** Solo en pedidos de WhatsApp: a nombre de quién y cuándo/dónde se entrega. */
  whatsapp?: { name: string; delivery: string; place: string };
}

type SaleMode = "mostrador" | "whatsapp";

/** Cobro: revisa las líneas, forma de pago, efectivo recibido (con cambio) y registra la venta. */
export function CheckoutDialog({
  open,
  onClose,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  onDone: (sale: CompletedSale) => void;
}) {
  const { lines, totalPrice, increment, decrement, removeLine, clear, details, setDetails } = useOrder();
  const { fillings } = useMenu();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [payment, setPayment] = useState<PaymentMethod>("efectivo");
  const [received, setReceived] = useState("");
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const receivedId = useId();
  // Pedido de WhatsApp: se capturan los mismos datos de entrega que en la página (nombre, lugar, día, pago, nota).
  const [mode, setMode] = useState<SaleMode>("mostrador");
  const whatsapp = mode === "whatsapp";
  const [now, setNow] = useState<Date | null>(null);
  const { sale: localSale, refresh: refreshLocalSale } = useLocalSale(open && whatsapp);
  const dates = useMemo(() => (now ? deliveryDatesFor(now, localSale) : []), [now, localSale]);
  const [showErrors, setShowErrors] = useState(false);
  const [serverFields, setServerFields] = useState<DetailErrors>({});
  const detailErrors = useMemo(() => validateDetails(details, dates), [details, dates]);
  const shownErrors: DetailErrors = showErrors ? { ...detailErrors, ...serverFields } : {};

  // Las fechas se calculan en el navegador y al abrir, para que "hoy" sea siempre el de hoy.
  useEffect(() => {
    if (open && whatsapp) setNow(nowInZone());
  }, [open, whatsapp]);
  useEffect(() => {
    if (!open) {
      setShowErrors(false);
      setServerFields({});
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // Sin productos no hay nada que cobrar
  useEffect(() => {
    if (open && lines.length === 0) onClose();
  }, [open, lines.length, onClose]);

  const cash = payment === "efectivo" ? parsePesos(received) : null;
  const typedButShort = payment === "efectivo" && received.trim() !== "" && (cash === null || cash < totalPrice);
  const change = changeFor(totalPrice, cash);
  const shortcuts = cashShortcuts(totalPrice);

  const chooseMode = (next: SaleMode) => {
    setMode(next);
    setError("");
    setShowErrors(false);
    setServerFields({});
  };

  const chargeWhatsapp = () => {
    setError("");
    if (Object.keys(detailErrors).length > 0) {
      setShowErrors(true);
      setError("Faltan datos de entrega. Revisa los campos marcados.");
      return;
    }
    start(async () => {
      const result = await createSale({
        kind: "whatsapp",
        lines: lines.map((l) => ({
          id: l.item.id,
          quantity: l.quantity,
          ...(l.split ? { split: l.split } : {}),
          ...(l.fillings ? { fillings: l.fillings } : {}),
        })),
        details,
      });
      if (!result.ok) {
        setError(result.error);
        if (result.fields) {
          // El servidor no aceptó el día o el lugar (por ejemplo, cambió la fecha o terminó la venta local)
          setServerFields(result.fields);
          setShowErrors(true);
          setNow(nowInZone());
          refreshLocalSale();
        }
        return;
      }
      const payment = (details.payment || "efectivo") as PaymentMethod;
      clear();
      // A diferencia de la web, aquí cada pedido es de otra persona: no se arrastra el nombre ni el lugar del anterior.
      setDetails(emptyDetails);
      setServerFields({});
      setShowErrors(false);
      onDone({ number: result.number, total: result.total, payment, change: null, whatsapp: result.whatsapp });
    });
  };

  const charge = () => {
    if (whatsapp) return chargeWhatsapp();
    setError("");
    start(async () => {
      const result = await createSale({
        lines: lines.map((l) => ({
          id: l.item.id,
          quantity: l.quantity,
          ...(l.split ? { split: l.split } : {}),
          ...(l.fillings ? { fillings: l.fillings } : {}),
        })),
        payment,
        cashReceived: cash,
        name,
        note,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      clear();
      setReceived("");
      setName("");
      setNote("");
      setPayment("efectivo");
      onDone({ number: result.number, total: result.total, payment, change: result.change });
    });
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby="checkout-title"
      className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none bg-transparent p-0 backdrop:bg-brand-cocoa/55"
    >
      <div
        className="flex h-full items-end justify-center sm:items-center sm:p-4"
        onClick={(e) => e.target === e.currentTarget && onClose()}
      >
        <div className="flex max-h-[94dvh] w-full max-w-lg flex-col rounded-t-[2rem] bg-brand-bg shadow-[0_-10px_40px_-10px_rgba(59,36,24,0.45)] sm:rounded-[2rem]">
          <div className="flex items-center justify-between border-b-2 border-dashed border-brand-blush px-6 py-4">
            <h2 id="checkout-title" className="font-display text-2xl font-bold text-brand-cocoa">
              {whatsapp ? "Pedido de WhatsApp" : "Cobrar"}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar cobro"
              className={`grid h-10 w-10 place-items-center rounded-full hover:bg-brand-blush/40 ${focusRing}`}
            >
              <CloseIcon className="h-6 w-6" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-4">
            <ul className="divide-y-2 divide-dotted divide-brand-cocoa/15">
              {lines.map((l) => (
                <li key={l.key} className="flex items-center justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <p className="text-base font-semibold leading-snug text-brand-cocoa">{l.item.name}</p>
                    {describeLinePieces(l, fillings, describeSplit) && (
                      <p className="text-sm font-semibold text-brand-berryText">{describeLinePieces(l, fillings, describeSplit)}</p>
                    )}
                    <p className="text-sm text-brand-cocoaMuted">{formatMXN(l.item.price * l.quantity)}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => decrement(l.key)}
                      aria-label={`Quitar uno de ${l.item.name}`}
                      className={`grid h-9 w-9 place-items-center rounded-full text-brand-berryText hover:bg-brand-blush/40 ${focusRing}`}
                    >
                      <MinusIcon className="h-5 w-5" />
                    </button>
                    <span className="w-6 text-center font-display text-lg font-bold">{l.quantity}</span>
                    <button
                      type="button"
                      onClick={() => increment(l.key)}
                      aria-label={`Agregar uno de ${l.item.name}`}
                      className={`grid h-9 w-9 place-items-center rounded-full bg-brand-berry text-white hover:bg-brand-berryHover ${focusRing}`}
                    >
                      <PlusIcon className="h-5 w-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeLine(l.key)}
                      aria-label={`Quitar ${l.item.name} del cobro`}
                      className={`ml-1 grid h-9 w-9 place-items-center rounded-full text-brand-cocoaMuted hover:bg-brand-blush/40 ${focusRing}`}
                    >
                      <TrashIcon className="h-5 w-5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            <fieldset className="mt-4">
              <legend className="font-display text-lg font-semibold text-brand-cocoa">Tipo de venta</legend>
              <div className="mt-2 flex gap-2">
                {(
                  [
                    { id: "mostrador", label: "En el momento" },
                    { id: "whatsapp", label: "Pedido de WhatsApp" },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => chooseMode(m.id)}
                    aria-pressed={mode === m.id}
                    className={cn(
                      "flex-1 rounded-full px-3 py-3 font-display text-base font-bold ring-2 transition-colors",
                      mode === m.id
                        ? "bg-brand-berry text-white ring-brand-berry"
                        : "bg-white text-brand-berryText ring-brand-rose/40",
                      focusRing,
                    )}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </fieldset>

            {whatsapp && (
              <div className="mt-2 border-t-2 border-dashed border-brand-blush pt-3">
                <p className="text-base text-brand-cocoaMuted">
                  Para un cliente que pidió por WhatsApp. Queda en cocina y en el panel con su día y lugar de entrega;
                  el pago se cobra al entregar.
                </p>
                <DeliveryForm
                  details={details}
                  onChange={setDetails}
                  dates={dates}
                  errors={shownErrors}
                  localSale={localSale && dates.some((d) => d.special) ? localSale : null}
                  forStaff
                />
              </div>
            )}

            {!whatsapp && (
              <>
                <fieldset className="mt-4">
                  <legend className="font-display text-lg font-semibold text-brand-cocoa">Forma de pago</legend>
                  <div className="mt-2 flex gap-2">
                    {paymentMethods.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setPayment(m.id)}
                        aria-pressed={payment === m.id}
                        className={cn(
                          "flex-1 rounded-full px-4 py-3 font-display text-lg font-bold ring-2 transition-colors",
                          payment === m.id
                            ? "bg-brand-berry text-white ring-brand-berry"
                            : "bg-white text-brand-berryText ring-brand-rose/40",
                          focusRing,
                        )}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </fieldset>

                {payment === "efectivo" ? (
                  <div className="mt-4">
                    <label htmlFor={receivedId} className="font-display text-lg font-semibold text-brand-cocoa">
                      El cliente dio
                    </label>
                    <input
                      id={receivedId}
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="Opcional: para calcular el cambio"
                      value={received}
                      onChange={(e) => setReceived(e.target.value)}
                      className={inputClass}
                    />
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setReceived(String(totalPrice))}
                        className={`rounded-full bg-white px-4 py-2 font-display text-base font-bold text-brand-berryText ring-2 ring-brand-rose/40 ${focusRing}`}
                      >
                        Exacto
                      </button>
                      {shortcuts.map((b) => (
                        <button
                          key={b}
                          type="button"
                          onClick={() => setReceived(String(b))}
                          className={`rounded-full bg-white px-4 py-2 font-display text-base font-bold text-brand-berryText ring-2 ring-brand-rose/40 ${focusRing}`}
                        >
                          {formatMXN(b)}
                        </button>
                      ))}
                    </div>
                    {change !== null && (
                      <p
                        className="mt-3 rounded-2xl bg-brand-cream p-3 text-center font-display text-2xl font-bold text-brand-cocoa"
                        aria-live="polite"
                      >
                        Cambio: {formatMXN(change)}
                      </p>
                    )}
                    {typedButShort && (
                      <p role="alert" className="mt-3 text-base font-semibold text-brand-berryText">
                        {cash === null ? "Escribe solo el monto, en pesos." : `Faltan ${formatMXN(totalPrice - cash)}.`}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="mt-4 rounded-2xl bg-brand-cream p-3 text-base text-brand-cocoa">
                    La transferencia queda <strong>por confirmar</strong>. Confírmala en la pestaña «Ventas de hoy» cuando
                    veas el depósito.
                  </p>
                )}

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <label className="block text-base font-semibold text-brand-cocoa">
                    Nombre (opcional)
                    <input
                      value={name}
                      maxLength={limits.name}
                      onChange={(e) => setName(e.target.value)}
                      autoComplete="off"
                      className={inputClass}
                    />
                  </label>
                  <label className="block text-base font-semibold text-brand-cocoa">
                    Nota (opcional)
                    <input
                      value={note}
                      maxLength={limits.note}
                      onChange={(e) => setNote(e.target.value)}
                      autoComplete="off"
                      className={inputClass}
                    />
                  </label>
                </div>
              </>
            )}
          </div>

          <div className="border-t-2 border-dashed border-brand-blush px-6 pb-6 pt-4">
            {error && (
              <p role="alert" className="mb-3 text-base font-semibold text-brand-berryText">
                {error}
              </p>
            )}
            <button
              type="button"
              onClick={charge}
              disabled={pending || (!whatsapp && typedButShort) || lines.length === 0}
              className={`w-full rounded-full bg-brand-berry px-6 py-4 font-display text-xl font-bold text-white shadow-plate transition-colors hover:bg-brand-berryHover disabled:cursor-not-allowed disabled:opacity-45 ${focusRing}`}
            >
              {pending ? "Registrando…" : whatsapp ? `Registrar pedido ${formatMXN(totalPrice)}` : `Cobrar ${formatMXN(totalPrice)}`}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
