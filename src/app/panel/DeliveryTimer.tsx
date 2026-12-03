"use client";

import { useEffect, useState } from "react";
import { timerState, type TimerLevel } from "@/lib/caja/timer";

const barColor: Record<TimerLevel, string> = { ok: "bg-brand-ok", warn: "bg-brand-warn", late: "bg-brand-late" };
const textColor: Record<TimerLevel, string> = {
  ok: "text-brand-cocoa",
  warn: "text-brand-cocoa",
  late: "text-brand-late",
};

/**
 * Barra de tiempo de una venta local (estilo "Overcooked"): se vacía en 15 minutos (ver data/caja.ts), de verde a
 * naranja y a rojo cuando el tiempo se agota. Siempre trae el tiempo escrito para no depender solo del color.
 */
export function DeliveryTimer({ createdAt }: { createdAt: string }) {
  // Hasta montar no se sabe la hora del navegador: se evita un HTML distinto entre servidor y cliente.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const state = now === null ? null : timerState(createdAt, now);
  if (!state) return <div aria-hidden="true" className="h-9" />;
  const late = state.level === "late";

  return (
    <div data-level={state.level} role="timer" aria-label="Tiempo para entregar" className="mt-3">
      <div className="flex items-baseline justify-between text-sm font-semibold">
        <span className={textColor[state.level]}>{late ? "¡Tarde!" : "Tiempo para entregar"}</span>
        <span className={`font-display text-lg font-bold tabular-nums ${textColor[state.level]}`}>{state.label}</span>
      </div>
      <div className="mt-1 h-3 overflow-hidden rounded-full bg-brand-cocoa/10">
        <div
          className={`h-full rounded-full transition-[width,background-color] duration-1000 ease-linear ${barColor[state.level]} ${
            late ? "motion-safe:animate-pulse" : ""
          }`}
          style={{ width: late ? "100%" : `${Math.max(2, state.fraction * 100)}%` }}
        />
      </div>
    </div>
  );
}
