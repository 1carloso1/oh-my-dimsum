"use client";

import type { ReactNode } from "react";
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
 */
export function TestimoniosCarousel({ label, children }: { label: string; children: ReactNode }) {
  const { ref, canPrev, canNext, thumb, prev, next } = useCarousel<HTMLUListElement>();

  return (
    <div className="relative mt-12">
      <ul
        ref={ref}
        tabIndex={0}
        aria-label={label}
        className={cn(
          // Cada tarjeta mide un % del carril: 86% (móvil) · mitad (≥sm) · tercio (≥lg), descontando los huecos (gap-6 = 1.5rem).
          "-mx-5 flex snap-x snap-mandatory scroll-px-5 gap-6 overflow-x-auto px-5 pb-2 sm:mx-0 sm:scroll-px-0 sm:px-0",
          "[&>li]:w-[86%] [&>li]:shrink-0 [&>li]:snap-start",
          "sm:[&>li]:w-[calc((100%-1.5rem)/2)] lg:[&>li]:w-[calc((100%-3rem)/3)]",
          "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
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
