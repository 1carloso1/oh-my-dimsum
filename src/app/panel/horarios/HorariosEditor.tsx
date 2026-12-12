"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { DeliveryPoint } from "@/types";
import { formatHour, timeFor, type DeliveryTimes } from "@/lib/deliveryTimes";
import type { AdjustableDay } from "@/lib/deliveryTimesAdmin";
import { setDeliveryTime, type TimesResult } from "./actions";

const btn =
  "min-h-11 rounded-full px-4 py-2 font-display text-base font-bold ring-2 transition-colors focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa disabled:opacity-50";
const primary = `${btn} bg-brand-berry text-white ring-brand-berry hover:bg-brand-berryHover`;
const quiet = `${btn} bg-white text-brand-cocoaMuted ring-brand-cocoa/25 hover:bg-brand-blush/30`;
const timeInput =
  "min-h-11 rounded-2xl border-2 border-brand-blush bg-white px-3 py-2 text-lg text-brand-cocoa focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa";

export interface PointView {
  point: DeliveryPoint;
  days: AdjustableDay[];
}

/** Una hora editable con sus botones. `onSave(time)` guarda ("" quita). */
function TimeRow({
  id,
  label,
  saved,
  hint,
  clearLabel,
  initial,
  onSave,
}: {
  id: string;
  label: string;
  /** Hora guardada para esta fila ("" si no hay). */
  saved: string;
  hint?: string;
  clearLabel: string;
  /** Hora con la que arranca el campo cuando no hay una guardada. */
  initial: string;
  onSave: (time: string) => Promise<TimesResult>;
}) {
  const router = useRouter();
  const [value, setValue] = useState(saved || initial);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  const run = (time: string) =>
    start(async () => {
      const result = await onSave(time);
      setMessage(result.ok ? { ok: true, text: time ? "Guardado" : "Quitado" } : { ok: false, text: result.error });
      if (result.ok && !time) setValue(initial);
      router.refresh();
    });

  const changed = value !== saved;
  return (
    <div className="py-2">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={id} className="min-w-32 font-display text-base font-bold text-brand-cocoa">
          {label}
        </label>
        <input id={id} type="time" value={value} onChange={(e) => { setValue(e.target.value); setMessage(null); }} className={timeInput} />
        <button type="button" disabled={pending || !value || !changed} onClick={() => run(value)} className={primary}>
          {pending ? "Guardando…" : "Guardar"}
        </button>
        {saved && (
          <button type="button" disabled={pending} onClick={() => run("")} className={quiet}>
            {clearLabel}
          </button>
        )}
      </div>
      {hint && <p className="mt-1 text-sm text-brand-cocoaMuted">{hint}</p>}
      {message && (
        <p role={message.ok ? "status" : "alert"} className={`mt-1 text-sm font-semibold ${message.ok ? "text-brand-ok" : "text-brand-berryText"}`}>
          {message.text}
        </p>
      )}
    </div>
  );
}

/** Horarios por punto: la hora de siempre y, desplegable, los ajustes para fechas concretas. */
export function HorariosEditor({ items, times }: { items: PointView[]; times: DeliveryTimes }) {
  const cities = [...new Set(items.map((i) => i.point.city))];
  return (
    <div className="mt-6 space-y-6">
      {cities.map((city) => (
        <section key={city} aria-label={city}>
          <h2 className="font-display text-xl font-bold text-brand-cocoa">{city}</h2>
          <ul className="mt-2 space-y-3">
            {items
              .filter((i) => i.point.city === city)
              .map(({ point, days }) => {
                const usual = times.defaults[point.id] ?? "";
                const adjusted = days.filter((d) => times.days[d.key]?.[point.id]).length;
                return (
                  <li key={point.id} className="rounded-2xl border-2 border-brand-blush/60 bg-white/70 p-4">
                    <h3 className="font-display text-lg font-bold text-brand-cocoa">{point.label}</h3>
                    <TimeRow
                      id={`${point.id}-usual`}
                      label="Hora de siempre"
                      saved={usual}
                      initial=""
                      clearLabel="Quitar"
                      hint={usual ? undefined : `Sin hora: en la página se ve el horario general (${point.hours}).`}
                      onSave={(t) => setDeliveryTime(point.id, t)}
                    />
                    {days.length > 0 && (
                      <details className="mt-1 border-t-2 border-dashed border-brand-blush pt-2">
                        <summary className="min-h-11 cursor-pointer py-2 font-display text-base font-bold text-brand-berryText">
                          Cambiar la hora de un día
                          {adjusted > 0 && <span className="ml-2 rounded-full bg-brand-berry px-2 py-0.5 text-sm text-white">{adjusted}</span>}
                        </summary>
                        {days.map((d) => {
                          const own = times.days[d.key]?.[point.id] ?? "";
                          const effective = timeFor(times, point.id, d.key);
                          return (
                            <TimeRow
                              key={d.key}
                              id={`${point.id}-${d.key}`}
                              label={d.label}
                              saved={own}
                              initial={usual}
                              clearLabel="Usar la de siempre"
                              hint={own ? `Este día es a las ${formatHour(own)}.` : effective ? `Ese día es a las ${formatHour(effective)} (la de siempre).` : undefined}
                              onSave={(t) => setDeliveryTime(point.id, t, d.key)}
                            />
                          );
                        })}
                      </details>
                    )}
                  </li>
                );
              })}
          </ul>
        </section>
      ))}
    </div>
  );
}
