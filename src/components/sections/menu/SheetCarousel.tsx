"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import type { FotoProducto } from "@/types";
import { cn } from "@/lib/utils";
import { ChevronIcon } from "@/components/ui/Icons";

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const arrow =
  "absolute top-1/2 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-brand-bg/90 text-brand-berryText shadow-plate ring-2 ring-brand-blush " +
  "transition-colors duration-150 hover:bg-white focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa sm:grid";

interface Props {
  /** Fotos de la hoja. Vacío = se muestra `fallback` (la mascota), sin controles. */
  photos: FotoProducto[];
  fallback: FotoProducto;
  /** Nombre de la hoja, para los lectores de pantalla. */
  label: string;
  /** Carga la primera foto ya (hoja visible o menú cerca de la pantalla). Las demás siempre son "lazy". */
  eager: boolean;
  /** Clases del marco (tamaño, proporción, borde). */
  className?: string;
}

/**
 * Carrusel de fotos de una hoja del menú: una foto a la vez, scroll horizontal nativo con snap
 * (deslizar en móvil), puntos, flechas en pantallas grandes y sin autoplay.
 * Con más de una foto lleva data-no-sheet-swipe para que deslizar las fotos no cambie de hoja.
 */
export function SheetCarousel({ photos, fallback, label, eager, className }: Props) {
  const listRef = useRef<HTMLUListElement>(null);
  const [current, setCurrent] = useState(0);
  const many = photos.length > 1;

  // Foto visible = la que ocupa más ancho del riel (se calcula al desplazarse, con un cuadro de animación por vez).
  useEffect(() => {
    const el = listRef.current;
    if (!el || !many) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      if (el.clientWidth === 0) return; // hoja oculta
      setCurrent(Math.min(photos.length - 1, Math.max(0, Math.round(el.scrollLeft / el.clientWidth))));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      el.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [many, photos.length]);

  const goTo = useCallback((i: number) => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTo({ left: i * el.clientWidth, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }, []);

  if (photos.length === 0) {
    return (
      <div className={cn("relative overflow-hidden bg-brand-bg", className)}>
        <Image
          src={fallback.src}
          alt={fallback.alt}
          fill
          loading={eager ? "eager" : "lazy"}
          sizes="(min-width: 1024px) 450px, (min-width: 448px) 448px, 92vw"
          className="object-contain p-4"
        />
      </div>
    );
  }

  return (
    <div
      role="region"
      aria-roledescription="carrusel"
      aria-label={`Fotos de ${label}`}
      {...(many ? { "data-no-sheet-swipe": "" } : {})}
      className={cn("relative overflow-hidden", className)}
    >
      <ul
        ref={listRef}
        tabIndex={many ? 0 : undefined}
        onKeyDown={(e) => {
          if (!many) return;
          if (e.key === "ArrowRight" && current < photos.length - 1) {
            e.preventDefault();
            goTo(current + 1);
          } else if (e.key === "ArrowLeft" && current > 0) {
            e.preventDefault();
            goTo(current - 1);
          }
        }}
        className={cn(
          "flex h-full snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
          "focus-visible:outline focus-visible:outline-[3px] focus-visible:-outline-offset-4 focus-visible:outline-brand-cocoa",
        )}
      >
        {photos.map((photo, i) => (
          <li
            key={photo.src}
            role="group"
            aria-roledescription="diapositiva"
            aria-label={`${i + 1} de ${photos.length}`}
            className="relative h-full w-full shrink-0 snap-center"
          >
            <Image
              src={photo.src}
              alt={photo.alt}
              fill
              loading={i === 0 && eager ? "eager" : "lazy"}
              sizes="(min-width: 1024px) 450px, (min-width: 448px) 448px, 92vw"
              className="object-cover"
              style={photo.position ? { objectPosition: photo.position } : undefined}
            />
          </li>
        ))}
      </ul>

      {many && (
        <>
          <button
            type="button"
            onClick={() => goTo(current - 1)}
            disabled={current === 0}
            aria-label="Foto anterior"
            className={cn(arrow, "left-3", current === 0 && "pointer-events-none opacity-0")}
          >
            <ChevronIcon className="h-6 w-6 rotate-90" />
          </button>
          <button
            type="button"
            onClick={() => goTo(current + 1)}
            disabled={current === photos.length - 1}
            aria-label="Foto siguiente"
            className={cn(arrow, "right-3", current === photos.length - 1 && "pointer-events-none opacity-0")}
          >
            <ChevronIcon className="h-6 w-6 -rotate-90" />
          </button>

          <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1">
            {photos.map((photo, i) => (
              <button
                key={photo.src}
                type="button"
                onClick={() => goTo(i)}
                aria-label={`Ver foto ${i + 1} de ${photos.length}`}
                aria-current={i === current}
                // Área táctil de 24 px; el punto visible es más chico
                className="grid h-6 w-6 place-items-center rounded-full focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-brand-cocoa"
              >
                <span
                  className={cn(
                    "block rounded-full ring-1 ring-brand-cocoa/25 transition-all duration-200",
                    i === current ? "h-2.5 w-6 bg-brand-berry" : "h-2.5 w-2.5 bg-white/90",
                  )}
                />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
