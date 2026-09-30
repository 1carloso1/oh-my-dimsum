"use client";

import Image from "next/image";
import type { FotoProducto } from "@/types";
import { useCarousel } from "@/hooks/useCarousel";
import { cn } from "@/lib/utils";
import { ChevronIcon } from "./Icons";

const arrow =
  "absolute top-1/2 hidden h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-brand-bg text-brand-berryText shadow-plate ring-2 ring-brand-blush " +
  "transition-opacity duration-200 hover:bg-white focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa sm:grid";

/** Tira de fotos con scroll horizontal y snap. Cada foto conserva su proporción (no se recorta). */
export function PhotoCarousel({ fotos, label }: { fotos: FotoProducto[]; label: string }) {
  const { ref, canPrev, canNext, prev, next } = useCarousel<HTMLUListElement>();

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
          <li key={foto.src} className="h-[340px] shrink-0 snap-start sm:h-[420px]">
            <Image
              src={foto.src}
              alt={foto.alt}
              width={foto.width}
              height={foto.height}
              sizes="(min-width: 640px) 420px, 340px"
              priority={i === 0}
              className="h-full w-auto rounded-blob"
            />
          </li>
        ))}
      </ul>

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
