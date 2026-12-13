"use client";

import { useId, type ReactNode } from "react";
import { useDeliveryTimes } from "@/hooks/useDeliveryTimes";
import { formatHour, timeFor, type DeliveryTimes } from "@/lib/deliveryTimes";
import type { DeliveryPoint, OrderDetails } from "@/types";
import { paymentMethods } from "@/lib/data/payments";
import { LOCAL_POINT_ID, OTHER_GROUP_LABEL, OTHER_POINT_ID, deliveryPoints, entregaOtra, entregaVentaLocal } from "@/lib/data/schedule";
import { datesForPointId, type DeliveryDate } from "@/lib/deliveryDates";
import type { LocalSaleDay } from "@/lib/localSale";
import { limits, type DetailErrors } from "@/lib/orderDetails";
import { cn } from "@/lib/utils";

const focusRing =
  "focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa";
const inputClass = `w-full rounded-2xl border-2 bg-white px-4 py-3 text-lg text-brand-cocoa placeholder:text-brand-cocoaMuted ${focusRing}`;
const legendClass = "mb-2 font-display text-lg font-bold text-brand-cocoa";

interface Props {
  details: OrderDetails;
  onChange: (patch: Partial<OrderDetails>) => void;
  /** Fechas de entrega que se ofrecen (vacío mientras se calculan en el navegador). */
  dates: DeliveryDate[];
  /** Errores a mostrar (vacío hasta que el cliente intenta enviar). */
  errors: DetailErrors;
  /** Venta local activa hoy: se ofrece recoger ahí y pedir para hoy. */
  localSale?: LocalSaleDay | null;
  /** Lo usa el personal en la caja (pedidos de WhatsApp): los textos hablan del cliente en tercera persona. */
  forStaff?: boolean;
}

/** "Entrega a las 3:00 pm." si el punto tiene hora ese día; si no, el horario general ("Entregas de 3 a 5 pm."). */
function entregaTexto(point: DeliveryPoint, dayKey: string | undefined, times: DeliveryTimes): string {
  const t = dayKey ? timeFor(times, point.id, dayKey) : (times.defaults[point.id] ?? null);
  return t ? `Entrega a las ${formatHour(t)}.` : `Entregas de ${point.hours}.`;
}

/** Aviso bajo "Hoy": con hora final de la venta dice hasta cuándo se recoge o desde cuándo se entrega. */
function specialHoursNote(endsAt: string | undefined, atSale: boolean): string {
  if (!endsAt) return entregaVentaLocal.hoursNote;
  return atSale
    ? `${entregaVentaLocal.pickupUntil} ${formatHour(endsAt)}.`
    : `${entregaVentaLocal.deliveryAfter} ${formatHour(endsAt)}. ${entregaVentaLocal.deliveryAfterNote}`;
}

/** Datos del pedido: nombre, día, punto de entrega, forma de pago y comentarios. */
export function DeliveryForm({ details, onChange, dates, errors, localSale = null, forStaff = false }: Props) {
  const id = useId();
  const times = useDeliveryTimes();
  // Cada punto fijo ofrece solo sus días y su horario (lib/data/schedule.ts).
  const point = deliveryPoints.find((p) => p.id === details.pointId);
  const dayOptions = datesForPointId(dates, details.pointId);
  const selectedDate = dayOptions.find((d) => d.key === details.dayKey);
  const otherDisabled = Boolean(selectedDate?.special) && details.pointId !== OTHER_POINT_ID;
  const selectPoint = (pointId: string) => {
    const next = datesForPointId(dates, pointId);
    // Si el día elegido no aplica a la nueva opción se limpia (o, si solo hay un día posible, se elige solo).
    const keep = next.some((d) => d.key === details.dayKey);
    onChange({ pointId, ...(keep ? {} : { dayKey: next.length === 1 ? next[0].key : "" }) });
  };
  const byCity = deliveryPoints.reduce<Record<string, typeof deliveryPoints>>((acc, p) => {
    (acc[p.city] ??= []).push(p);
    return acc;
  }, {});

  // La venta local va en el grupo de su zona; sin zona (o de una zona que ya no existe) va en "Otra"
  const localCity = localSale && byCity[localSale.city ?? ""] ? (localSale.city ?? "") : "";
  const localCard = localSale && (
    <RadioCard
      name={`${id}-point`}
      checked={details.pointId === LOCAL_POINT_ID}
      onChange={() => selectPoint(LOCAL_POINT_ID)}
      describedBy={errors.pointId ? `${id}-point-err` : undefined}
      detail={[localSale.place, localSale.endsAt ? `hasta las ${formatHour(localSale.endsAt)}` : entregaVentaLocal.detail].filter(Boolean).join(" · ")}
    >
      {entregaVentaLocal.label}
    </RadioCard>
  );

  return (
    <div className="space-y-6 pb-4 pt-2">
      {/* Nombre */}
      <div>
        <label htmlFor={`${id}-name`} className={cn(legendClass, "block")}>
          {forStaff ? "Nombre del cliente" : "Tu nombre"}
        </label>
        <input
          id={`${id}-name`}
          type="text"
          autoComplete="name"
          maxLength={limits.name}
          value={details.name}
          onChange={(e) => onChange({ name: e.target.value })}
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={errors.name ? `${id}-name-err` : undefined}
          placeholder="¿A nombre de quién?"
          className={cn(inputClass, errors.name ? "border-brand-berryText" : "border-brand-blush")}
        />
        <FieldError id={`${id}-name-err`}>{errors.name}</FieldError>
      </div>

      {/* Punto */}
      <fieldset>
        <legend className={legendClass}>Punto de entrega</legend>
        <div className="space-y-4">
          {Object.entries(byCity).map(([city, points]) => (
            <div key={city}>
              <p className="mb-1.5 text-base font-semibold text-brand-cocoaMuted">{city}</p>
              <div className="space-y-2">
                {localCity === city && localCard}
                {points.map((p, i) => (
                  <RadioCard
                    key={p.id}
                    name={`${id}-point`}
                    checked={details.pointId === p.id}
                    onChange={() => selectPoint(p.id)}
                    invalid={i === 0 && city === Object.keys(byCity)[0] && Boolean(errors.pointId)}
                    describedBy={errors.pointId ? `${id}-point-err` : undefined}
                  >
                    {p.label}
                  </RadioCard>
                ))}
              </div>
            </div>
          ))}

          {/* "Otra": lo que no es de una zona fija (venta local sin zona y otra ubicación) */}
          {((localCard && !localCity) || entregaOtra) && (
            <div>
              <p className="mb-1.5 text-base font-semibold text-brand-cocoaMuted">{OTHER_GROUP_LABEL}</p>
              <div className="space-y-2">
                {!localCity && localCard}
                {entregaOtra && (
                  <div>
                    <RadioCard
                      name={`${id}-point`}
                      checked={details.pointId === OTHER_POINT_ID}
                      onChange={() => selectPoint(OTHER_POINT_ID)}
                      describedBy={errors.pointId ? `${id}-point-err` : undefined}
                      // Hoy (venta local) no aplica a otra ubicación: se deshabilita mientras esté elegido el día de hoy.
                      disabled={otherDisabled}
                      detail={otherDisabled ? entregaVentaLocal.otherUnavailable : entregaOtra.detail}
                    >
                      {entregaOtra.label}
                    </RadioCard>
                    {details.pointId === OTHER_POINT_ID && (
                      <div className="mt-2 pl-1">
                        <label htmlFor={`${id}-other`} className="block text-base font-semibold text-brand-cocoa">
                          ¿Dónde te lo llevamos?
                        </label>
                        <input
                          id={`${id}-other`}
                          type="text"
                          maxLength={limits.otherPlace}
                          value={details.otherPlace}
                          onChange={(e) => onChange({ otherPlace: e.target.value })}
                          aria-invalid={errors.otherPlace ? true : undefined}
                          aria-describedby={`${id}-other-help${errors.otherPlace ? ` ${id}-other-err` : ""}`}
                          placeholder="Dirección o referencia"
                          className={cn("mt-1.5", inputClass, errors.otherPlace ? "border-brand-berryText" : "border-brand-blush")}
                        />
                        <FieldError id={`${id}-other-err`}>{errors.otherPlace}</FieldError>
                        <p id={`${id}-other-help`} className="mt-2 text-base text-brand-cocoaMuted">
                          {forStaff
                            ? "Confirma por WhatsApp con el cliente si es posible y cuánto cuesta el envío."
                            : "Te confirmamos por WhatsApp si es posible y cuánto cuesta el envío antes de preparar tu pedido."}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
        <FieldError id={`${id}-point-err`}>{errors.pointId}</FieldError>
      </fieldset>

      {/* Día */}
      <fieldset>
        <legend className={legendClass}>Día de entrega</legend>
        {dayOptions.length === 0 ? (
          <p className="text-base text-brand-cocoaMuted">{dates.length === 0 ? "Cargando fechas…" : "Sin fechas disponibles para este punto."}</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {dayOptions.map((d, i) => (
              <Pill
                key={d.key}
                name={`${id}-day`}
                checked={details.dayKey === d.key}
                onChange={() => onChange({ dayKey: d.key })}
                invalid={i === 0 && Boolean(errors.dayKey)}
                describedBy={errors.dayKey ? `${id}-day-err` : undefined}
              >
                {d.label}
              </Pill>
            ))}
          </div>
        )}
        {selectedDate?.special ? (
          <p className="mt-2 text-base text-brand-cocoaMuted">{specialHoursNote(selectedDate.special.endsAt, details.pointId === LOCAL_POINT_ID)}</p>
        ) : (
          point && <p className="mt-2 text-base text-brand-cocoaMuted">{entregaTexto(point, selectedDate?.key, times)}</p>
        )}
        <FieldError id={`${id}-day-err`}>{errors.dayKey}</FieldError>
      </fieldset>

      {/* Pago */}
      <fieldset>
        <legend className={legendClass}>Forma de pago</legend>
        <div className="flex flex-wrap gap-2">
          {paymentMethods.map((m, i) => (
            <Pill
              key={m.id}
              name={`${id}-pay`}
              checked={details.payment === m.id}
              onChange={() => onChange({ payment: m.id })}
              invalid={i === 0 && Boolean(errors.payment)}
              describedBy={errors.payment ? `${id}-pay-err` : undefined}
            >
              {m.label}
            </Pill>
          ))}
        </div>
        <FieldError id={`${id}-pay-err`}>{errors.payment}</FieldError>
      </fieldset>

      {/* Nota */}
      <div>
        <label htmlFor={`${id}-note`} className="block text-base font-semibold text-brand-cocoa">
          {forStaff ? "Comentarios del pedido (opcional)" : "Comentarios para tu pedido (opcional)"}
        </label>
        <textarea
          id={`${id}-note`}
          value={details.note}
          onChange={(e) => onChange({ note: e.target.value })}
          rows={2}
          maxLength={limits.note}
          placeholder={forStaff ? "Ej. teléfono del cliente o algo que debamos saber" : "Ej. algo que debamos saber de tu pedido"}
          className={cn("mt-1.5 resize-none border-brand-blush", inputClass)}
        />
      </div>
    </div>
  );
}

function FieldError({ id, children }: { id: string; children?: string }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="mt-2 text-base font-semibold text-brand-berryText">
      {children}
    </p>
  );
}

interface ChoiceProps {
  name: string;
  checked: boolean;
  onChange: () => void;
  children: ReactNode;
  /** Marca el campo como inválido (solo en la primera opción, para que el foco llegue ahí). */
  invalid?: boolean;
  describedBy?: string;
}

/** Opción en forma de píldora (día, pago). El radio real está oculto pero es el que recibe el foco. */
function Pill({ name, checked, onChange, children, invalid, describedBy }: ChoiceProps) {
  return (
    <label
      className={cn(
        // relative: el radio oculto (sr-only es absolute) debe quedar dentro de su etiqueta; si no, agranda el área desplazable de la ventana.
        "relative cursor-pointer rounded-full px-4 py-2 font-display text-base font-bold ring-2 transition-colors duration-150",
        "has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-cocoa",
        checked ? "bg-brand-berry text-white ring-brand-berry" : "bg-white text-brand-berryText ring-brand-rose/40 hover:bg-white/70",
      )}
    >
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onChange}
        aria-invalid={invalid ? true : undefined}
        aria-describedby={describedBy}
        className="sr-only"
      />
      {children}
    </label>
  );
}

/** Opción en forma de tarjeta con radio visible (puntos de entrega). */
function RadioCard({
  name,
  checked,
  onChange,
  children,
  detail,
  invalid,
  describedBy,
  disabled = false,
}: ChoiceProps & { detail?: string; disabled?: boolean }) {
  return (
    <label
      className={cn(
        "flex items-start gap-3 rounded-2xl border-2 px-4 py-3 transition-colors duration-150",
        disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer",
        "has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-cocoa",
        checked ? "border-brand-berry bg-brand-blush/25" : "border-brand-blush bg-white hover:bg-white/70",
      )}
    >
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        aria-invalid={invalid ? true : undefined}
        aria-describedby={describedBy}
        className="mt-1 h-5 w-5 shrink-0 accent-brand-berry"
      />
      <span>
        <span className="block text-lg leading-snug text-brand-cocoa">{children}</span>
        {detail && <span className="block text-base text-brand-cocoaMuted">{detail}</span>}
      </span>
    </label>
  );
}
