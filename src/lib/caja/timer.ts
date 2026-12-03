import { alertaNaranjaMin, tiempoEntregaMin } from "@/lib/data/caja";

export type TimerLevel = "ok" | "warn" | "late";

export interface TimerState {
  /** Milisegundos que faltan (negativo si ya se pasó el tiempo). */
  remainingMs: number;
  /** Qué tan llena está la barra: 1 al llegar la orden, 0 al agotarse. */
  fraction: number;
  level: TimerLevel;
  /** "12:34" que faltan, o "+2:10" de retraso. */
  label: string;
}

const mmss = (ms: number) => {
  const total = Math.floor(Math.abs(ms) / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};

/**
 * Estado de la barra de tiempo de una venta local: verde mientras sobra tiempo, naranja en los últimos
 * `warnMin` minutos y rojo cuando se agotó. `createdAt` es la hora en que se registró la venta.
 */
export function timerState(
  createdAt: string,
  nowMs: number,
  totalMin: number = tiempoEntregaMin,
  warnMin: number = alertaNaranjaMin,
): TimerState | null {
  const start = new Date(createdAt).getTime();
  if (Number.isNaN(start)) return null;
  const totalMs = totalMin * 60_000;
  const remainingMs = start + totalMs - nowMs;
  const level: TimerLevel = remainingMs <= 0 ? "late" : remainingMs <= warnMin * 60_000 ? "warn" : "ok";
  return {
    remainingMs,
    fraction: Math.min(1, Math.max(0, remainingMs / totalMs)),
    level,
    label: remainingMs <= 0 ? `+${mmss(remainingMs)}` : mmss(remainingMs),
  };
}
