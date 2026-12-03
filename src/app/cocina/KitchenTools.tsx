"use client";

import { useEffect, useRef, useState } from "react";
import { newOrderIds } from "@/lib/cocina/queue";

const SOUND_KEY = "ohmydimsum:cocina:sonido:v1";

/** Dos tonos cortos ("ding-dong"). Puede fallar si el navegador no deja reproducir audio; no pasa nada. */
function beep() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const tone = (freq: number, start: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      osc.connect(gain);
      gain.connect(ctx.destination);
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + start);
      gain.gain.exponentialRampToValueAtTime(0.4, ctx.currentTime + start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + 0.35);
      osc.start(ctx.currentTime + start);
      osc.stop(ctx.currentTime + start + 0.4);
    };
    tone(880, 0);
    tone(660, 0.3);
    setTimeout(() => void ctx.close(), 1000);
  } catch {
    // sin sonido
  }
}

/**
 * Herramientas de la tablet de cocina: aviso sonoro cuando entra un pedido nuevo (se activa con un toque, porque el
 * navegador no deja sonar antes de que la persona interactúe) y pantalla siempre encendida mientras está abierta.
 */
export function KitchenTools({ orderIds }: { orderIds: string[] }) {
  const [sound, setSound] = useState(false);
  const known = useRef<Set<string> | null>(null);

  // Preferencia guardada en este aparato (puede no estar disponible: se ignora el error)
  useEffect(() => {
    try {
      setSound(window.localStorage.getItem(SOUND_KEY) === "1");
    } catch {
      // sin almacenamiento
    }
  }, []);

  const toggle = () => {
    const next = !sound;
    setSound(next);
    try {
      window.localStorage.setItem(SOUND_KEY, next ? "1" : "0");
    } catch {
      // sin almacenamiento
    }
    if (next) beep(); // sirve de prueba y habilita el audio
  };

  // Aviso de pedidos nuevos: la primera carga solo anota lo que ya había
  const key = orderIds.join(",");
  useEffect(() => {
    const fresh = newOrderIds(known.current, orderIds);
    known.current = new Set(orderIds);
    if (fresh.length > 0 && sound) beep();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // Pantalla encendida (se vuelve a pedir al regresar a la pestaña, porque el navegador la suelta al ocultarla)
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    const request = async () => {
      try {
        if (!("wakeLock" in navigator) || document.visibilityState !== "visible") return;
        const l = await navigator.wakeLock.request("screen");
        if (cancelled) void l.release();
        else lock = l;
      } catch {
        // no disponible o rechazado
      }
    };
    void request();
    document.addEventListener("visibilitychange", request);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", request);
      void lock?.release();
    };
  }, []);

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={sound}
      className={`min-h-11 rounded-full px-4 py-2 font-display text-base font-semibold ring-2 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa ${
        sound ? "bg-brand-cocoa text-white ring-brand-cocoa" : "bg-white text-brand-cocoa ring-brand-cocoa/25 hover:bg-brand-blush/30"
      }`}
    >
      {sound ? "🔔 Sonido activado" : "🔕 Sonido apagado"}
    </button>
  );
}
