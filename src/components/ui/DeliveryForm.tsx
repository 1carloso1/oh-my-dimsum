"use client";

import { useId, type ReactNode } from "react";
import type { OrderDetails } from "@/types";
import { paymentMethods } from "@/lib/data/payments";
import { OTHER_POINT_ID, deliveryPoints, entregaOtra } from "@/lib/data/schedule";
import { datesForPoint, type DeliveryDate } from "@/lib/deliveryDates";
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
}

/** Datos del pedido: nombre, día, punto de entrega, forma de pago y comentarios. */
export function DeliveryForm({ details, onChange, dates, errors }: Props) {
  const id = useId();
  // Cada punto fijo ofrece solo sus días y su horario (lib/data/schedule.ts).
  const point = deliveryPoints.find((p) => p.id === details.pointId);
  const dayOptions = datesForPoint(dates, point);
  const selectPoint = (pointId: string) => {
    const next = datesForPoint(dates, deliveryPoints.find((p) => p.id === pointId));
    // Si el día elegido no aplica al nuevo punto, se limpia para que el cliente elija otro.
    onChange({ pointId, ...(next.some((d) => d.key === details.dayKey) ? {} : { dayKey: "" }) });
  };
  const byCity = deliveryPoints.reduce<Record<string, typeof deliveryPoints>>((acc, p) => {
    (acc[p.city] ??= []).push(p);
    return acc;
  }, {});

  return (
    <div className="space-y-6 pb-4 pt-2">
      {/* Nombre */}
      <div>
        <label htmlFor={`${id}-name`} className={cn(legendClass, "block")}>
          Tu nombre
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

          {entregaOtra && (
            <div>
              <RadioCard
                name={`${id}-point`}
                checked={details.pointId === OTHER_POINT_ID}
                onChange={() => selectPoint(OTHER_POINT_ID)}
                describedBy={errors.pointId ? `${id}-point-err` : undefined}
                detail={entregaOtra.detail}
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
                    Te confirmamos por WhatsApp si es posible y cuánto cuesta el envío antes de preparar tu pedido.
                  </p>
                </div>
              )}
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
        {point && <p className="mt-2 text-base text-brand-cocoaMuted">Entregas de {point.hours}.</p>}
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
          Comentarios para tu pedido (opcional)
        </label>
        <textarea
          id={`${id}-note`}
          value={details.note}
          onChange={(e) => onChange({ note: e.target.value })}
          rows={2}
          maxLength={limits.note}
          placeholder="Ej. algo que debamos saber de tu pedido"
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
function RadioCard({ name, checked, onChange, children, detail, invalid, describedBy }: ChoiceProps & { detail?: string }) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-2xl border-2 px-4 py-3 transition-colors duration-150",
        "has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-cocoa",
        checked ? "border-brand-berry bg-brand-blush/25" : "border-brand-blush bg-white hover:bg-white/70",
      )}
    >
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onChange}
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
