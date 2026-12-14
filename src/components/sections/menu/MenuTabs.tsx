"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type TouchEvent } from "react";
import type { MenuCategory } from "@/types";
import { menuFallbackPhoto, menuNextLabel, menuSheets, menuTablistLabel } from "@/lib/data/menuSheets";
import { useMenu } from "@/hooks/useMenu";
import { useOrder } from "@/hooks/useOrder";
import { cn } from "@/lib/utils";
import { ChevronIcon } from "@/components/ui/Icons";
import { CategoryBox } from "./CategoryBox";
import { SheetCarousel } from "./SheetCarousel";
import { pillActive } from "./tones";

// Fotos de cada hoja: siguen en lib/data/menuSheets.ts y se unen por id (una hoja nueva sin foto muestra la mascota).
const photosBySheet = new Map(menuSheets.map((s) => [s.id, s.photos]));

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Menú por hojas: pestañas arriba (deslizables en móvil), una hoja a la vez con su carrusel de fotos,
 * cambio con animación, swipe en pantallas táctiles y flechas del teclado.
 * Todas las hojas están en el HTML; solo la activa se ve.
 */
export function MenuTabs() {
  const { lines } = useOrder();
  const { sheets: liveSheets, categories } = useMenu();
  // Une cada hoja del menú con sus categorías y fotos.
  const sheets = useMemo(
    () =>
      liveSheets.map((sheet) => {
        const sheetCategories = sheet.categoryIds
          .map((id) => categories.find((c) => c.id === id))
          .filter((c): c is MenuCategory => Boolean(c));
        return {
          ...sheet,
          photos: photosBySheet.get(sheet.id),
          categories: sheetCategories,
          tone: sheetCategories[0]?.tone ?? ("outline" as const),
          itemIds: new Set(sheetCategories.flatMap((c) => c.items.map((i) => i.id))),
        };
      }),
    [liveSheets, categories],
  );
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState<"next" | "prev">("next");
  // Cuando el menú está por aparecer en pantalla, se descargan también las fotos de las otras hojas
  // para que el cambio de pestaña sea instantáneo (antes se quedan en "lazy" y no gastan datos).
  const [nearby, setNearby] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  // Cuántos productos del pedido hay en cada hoja (para la insignia de la pestaña).
  const counts = useMemo(
    () => sheets.map((s) => lines.reduce((sum, l) => (s.itemIds.has(l.item.id) ? sum + l.quantity : sum), 0)),
    [lines, sheets],
  );

  const goTo = useCallback(
    (next: number, options?: { focus?: boolean; scrollToTop?: boolean }) => {
      if (next === index || next < 0 || next >= sheets.length) return;
      setDirection(next > index ? "next" : "prev");
      setIndex(next);
      if (options?.focus) tabRefs.current[next]?.focus();
      // Si el menú ya quedó arriba de la pantalla, regresa al inicio de la hoja nueva.
      const root = rootRef.current;
      if (options?.scrollToTop && root && root.getBoundingClientRect().top < 66) {
        root.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
      }
    },
    [index, sheets.length],
  );

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setNearby(true);
          observer.disconnect();
        }
      },
      { rootMargin: "600px 0px" },
    );
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  // Mantiene la pestaña activa a la vista dentro de la barra deslizable (sin mover la página).
  useEffect(() => {
    const bar = barRef.current;
    const tab = tabRefs.current[index];
    if (!bar || !tab || bar.scrollWidth <= bar.clientWidth) return;
    bar.scrollTo({
      left: tab.offsetLeft - (bar.clientWidth - tab.offsetWidth) / 2,
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
  }, [index]);

  const onTabKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const last = sheets.length - 1;
    const target =
      e.key === "ArrowRight" ? (index === last ? 0 : index + 1)
      : e.key === "ArrowLeft" ? (index === 0 ? last : index - 1)
      : e.key === "Home" ? 0
      : e.key === "End" ? last
      : null;
    if (target === null) return;
    e.preventDefault();
    goTo(target, { focus: true });
  };

  // Deslizar de lado en pantallas táctiles cambia de hoja (el scroll vertical no se toca).
  const onTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    // Si el dedo empieza sobre un carrusel de fotos, ese deslizamiento es para las fotos, no para cambiar de hoja.
    if ((e.target as Element).closest("[data-no-sheet-swipe]")) {
      touchStart.current = null;
      return;
    }
    const t = e.touches[0];
    touchStart.current = { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.8) goTo(index + (dx < 0 ? 1 : -1), { scrollToTop: true });
  };

  if (sheets.length === 0) {
    return (
      <p className="rounded-2xl bg-white/70 px-5 py-6 text-center text-lg text-brand-cocoa ring-2 ring-brand-blush/60">
        Estamos actualizando el menú. Vuelve en un ratito o escríbenos por WhatsApp y te ayudamos con tu pedido.
      </p>
    );
  }

  return (
    <div ref={rootRef} className="scroll-mt-[66px]">
      {/* Pestañas (se quedan fijas bajo la barra superior mientras se baja por la hoja) */}
      <div className="sticky top-[66px] z-30 -mx-5 bg-brand-bg/90 py-3 backdrop-blur-md sm:-mx-8">
        <div
          ref={barRef}
          role="tablist"
          aria-label={menuTablistLabel}
          onKeyDown={onTabKeyDown}
          className="flex gap-2 overflow-x-auto px-6 py-1 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible sm:px-9 [&::-webkit-scrollbar]:hidden"
        >
          {sheets.map((sheet, i) => {
            const active = i === index;
            return (
              <button
                key={sheet.id}
                ref={(el) => {
                  tabRefs.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`menu-tab-${sheet.id}`}
                aria-selected={active}
                aria-controls={`menu-panel-${sheet.id}`}
                tabIndex={active ? 0 : -1}
                onClick={() => goTo(i)}
                className={cn(
                  "inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-5 py-2.5 font-display text-xl font-bold transition-colors duration-150",
                  "focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa",
                  active ? pillActive[sheet.tone] : "bg-white/80 text-brand-cocoa ring-2 ring-brand-cocoa/10 hover:bg-white",
                )}
              >
                {sheet.label}
                {counts[i] > 0 && (
                  <span className="grid h-6 min-w-6 place-items-center rounded-full bg-brand-berry px-1.5 text-sm font-bold text-white">
                    <span aria-hidden="true">{counts[i]}</span>
                    <span className="sr-only">, {counts[i]} en tu pedido</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Hojas */}
      <div onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        {sheets.map((sheet, i) => {
          const active = i === index;
          const next = sheets[i + 1];
          return (
            <div
              key={sheet.id}
              role="tabpanel"
              id={`menu-panel-${sheet.id}`}
              aria-labelledby={`menu-tab-${sheet.id}`}
              // lg:grid solo en la hoja activa: si no, anularía a "hidden" en pantallas grandes.
              className={cn(
                active
                  ? "mt-10 lg:grid lg:grid-cols-[5fr_7fr] lg:items-start lg:gap-10"
                  : "hidden",
                active && (direction === "next" ? "motion-safe:animate-sheet-next" : "motion-safe:animate-sheet-prev"),
              )}
            >
              <SheetCarousel
                photos={sheet.photos ?? []}
                fallback={menuFallbackPhoto}
                label={sheet.label}
                eager={active || nearby}
                className={cn(
                  // Marco cuadrado en todas las pantallas: las fotos se recortan al marco (object-cover), nunca llevan relleno
                  "mx-auto mb-14 aspect-square w-full max-w-md rounded-blob border-[3px] border-white shadow-plate",
                  "lg:sticky lg:top-40 lg:mb-0 lg:max-w-none",
                )}
              />

              <div className="space-y-14 pt-6">
                {sheet.categories.map((category) => (
                  <CategoryBox key={category.id} category={category} />
                ))}

                {next && (
                  <button
                    type="button"
                    onClick={() => goTo(i + 1, { scrollToTop: true })}
                    className="mx-auto flex items-center gap-2 rounded-full bg-white px-6 py-3 font-display text-lg font-bold text-brand-berryText ring-2 ring-brand-rose/40 transition-colors duration-150 hover:bg-white/70 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa"
                  >
                    {menuNextLabel} {next.label}
                    <ChevronIcon className="h-5 w-5 -rotate-90" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
