"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useCarousel } from "@/hooks/useCarousel";
import { cn } from "@/lib/utils";
import { ChevronIcon } from "@/components/ui/Icons";

const arrow =
  "absolute top-1/2 z-20 hidden h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-brand-bg text-brand-berryText shadow-plate ring-2 ring-brand-blush " +
  "transition-opacity duration-200 hover:bg-white focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa sm:grid";

/**
 * Carrusel de reseñas: 1 tarjeta a la vez en celular (con un asomo de la siguiente para que se note que se desliza),
 * 2 en tableta y 3 en pantalla grande. Scroll nativo con snap (se arrastra con el dedo, la rueda o el teclado),
 * flechas en pantallas medianas/grandes y barra de avance. Cada hijo debe ser un <li>.
 * Las tarjetas se arman en el servidor (TestimoniosSection) y llegan aquí como `children`.
 *
 * Animación: al llegar a la sección las tarjetas entran una tras otra (suben, crecen y rebotan un poquito), una sola
 * vez. Después, en pantallas con mouse, se levantan un poco al pasar el cursor. Fases: "idle" (todo visible: sin
 * JavaScript, con "reducir movimiento" o sin soporte), "armed" (ocultas, esperando), "shown" (entrando) y "done".
 */
type Phase = "idle" | "armed" | "shown" | "done";

const ENTRADA_MS = 1500; // lo que tarda la entrada escalonada; pasado ese tiempo se quitan los retrasos

const entrada =
  "[&>li]:transition-[opacity,transform] [&>li]:duration-700 [&>li]:ease-[cubic-bezier(0.34,1.56,0.64,1)] " +
  "[&>li:nth-child(2)]:[transition-delay:300ms] [&>li:nth-child(n+3)]:[transition-delay:600ms]";
const levantar =
  "[&>li]:transition-transform [&>li]:duration-200 md:[&>li:hover]:-translate-y-1 motion-reduce:[&>li:hover]:translate-y-0";

export function TestimoniosCarousel({ label, children }: { label: string; children: ReactNode }) {
  const { ref, canPrev, canNext, thumb, prev, next } = useCarousel<HTMLUListElement>();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>("idle");

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    setPhase("armed");
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setPhase("shown");
          observer.disconnect();
        }
      },
      { threshold: 0.25 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (phase !== "shown") return;
    const timer = setTimeout(() => setPhase("done"), ENTRADA_MS);
    return () => clearTimeout(timer);
  }, [phase]);

  return (
    <div ref={wrapRef} data-phase={phase} className="relative mt-10">
      <ul
        ref={ref}
        tabIndex={0}
        aria-label={label}
        className={cn(
          // Cada tarjeta mide un % del carril: 86% (móvil) · mitad (≥sm) · tercio (≥lg), descontando los huecos (gap-6 = 1.5rem).
          // pt-2: deja sitio para que la tarjeta pueda levantarse sin que el carril (overflow) la recorte.
          "-mx-5 flex snap-x snap-mandatory scroll-px-5 gap-6 overflow-x-auto px-5 pb-2 pt-2 sm:mx-0 sm:scroll-px-0 sm:px-0",
          "[&>li]:w-[86%] [&>li]:shrink-0 [&>li]:snap-start",
          "sm:[&>li]:w-[calc((100%-1.5rem)/2)] lg:[&>li]:w-[calc((100%-3rem)/3)]",
          "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
          phase === "armed" && "[&>li]:translate-y-5 [&>li]:scale-95 [&>li]:opacity-0",
          phase === "shown" && entrada,
          (phase === "idle" || phase === "done") && levantar,
          "focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-brand-cocoa",
        )}
      >
        {children}
      </ul>

      {/* Barra de avance: dice cuántas reseñas hay y en qué parte vas. Se oculta sola si todo cabe en pantalla. */}
      <div
        aria-hidden="true"
        className={cn(
          "mx-auto mt-6 h-1.5 max-w-xs overflow-hidden rounded-full bg-brand-blush/50",
          thumb.width >= 100 && "hidden",
        )}
      >
        <div
          className="h-full rounded-full bg-brand-berry"
          style={{ width: `${thumb.width}%`, marginLeft: `${thumb.left}%` }}
        />
      </div>

      <button
        type="button"
        onClick={prev}
        disabled={!canPrev}
        aria-label="Reseñas anteriores"
        className={cn(arrow, "-left-5 xl:-left-6", !canPrev && "pointer-events-none opacity-0")}
      >
        <ChevronIcon className="h-6 w-6 rotate-90" />
      </button>
      <button
        type="button"
        onClick={next}
        disabled={!canNext}
        aria-label="Más reseñas"
        className={cn(arrow, "-right-5 xl:-right-6", !canNext && "pointer-events-none opacity-0")}
      >
        <ChevronIcon className="h-6 w-6 -rotate-90" />
      </button>
    </div>
  );
}
