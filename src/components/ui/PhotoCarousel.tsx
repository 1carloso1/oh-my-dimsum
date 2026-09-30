"use client";

import Image from "next/image";
import type { FotoProducto } from "@/types";
import { useCarousel } from "@/hooks/useCarousel";
import { cn } from "@/lib/utils";
import { ChevronIcon } from "./Icons";

const arrow =
  "absolute top-1/2 hidden h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-brand-bg text-brand-berryText shadow-plate ring-2 ring-brand-blush " +
  "transition-opacity duration-200 hover:bg-white focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa sm:grid";

/** Tira de fotos cuadradas del mismo tamaño, con scroll horizontal y snap (se recortan al centro). */
export function PhotoCarousel({ fotos, label }: { fotos: FotoProducto[]; label: string }) {
  const { ref, canPrev, canNext, thumb, prev, next } = useCarousel<HTMLUListElement>();

  return (
    <div className="relative">
      <ul
        ref={ref}
        tabIndex={0}
        aria-label={label}
        className={cn(
          "-mx-5 flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto px-5 pb-2 sm:mx-0 sm:scroll-px-0 sm:px-0",
          "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
          "focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-brand-cocoa",
        )}
      >
        {fotos.map((foto, i) => (
          <li
            key={foto.src}
            className="relative aspect-square w-[260px] shrink-0 snap-start overflow-hidden rounded-blob sm:w-[340px]"
          >
            <Image
              src={foto.src}
              alt={foto.alt}
              fill
              sizes="(min-width: 640px) 340px, 260px"
              priority={i === 0}
              className="object-cover"
            />
          </li>
        ))}
      </ul>

            {/* Barra de avance (solo móvil): indica que se desliza y en qué parte vas */}
      <div aria-hidden="true" className="mt-4 h-1.5 overflow-hidden rounded-full bg-brand-blush/50 sm:hidden">
        <div
          className="h-full rounded-full bg-brand-berry"
          style={{ width: `${thumb.width}%`, marginLeft: `${thumb.left}%` }}
        />
      </div>

      <button
        type="button"
        onClick={prev}
        disabled={!canPrev}
        aria-label="Fotos anteriores"
        className={cn(arrow, "-left-5", !canPrev && "pointer-events-none opacity-0")}
      >
        <ChevronIcon className="h-6 w-6 rotate-90" />
      </button>
      <button
        type="button"
        onClick={next}
        disabled={!canNext}
        aria-label="Más fotos"
        className={cn(arrow, "-right-5", !canNext && "pointer-events-none opacity-0")}
      >
        <ChevronIcon className="h-6 w-6 -rotate-90" />
      </button>
    </div>
  );
}
