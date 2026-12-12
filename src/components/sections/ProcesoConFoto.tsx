"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { FotoProducto, PasoProceso } from "@/types";
import { cn } from "@/lib/utils";

/**
 * "Cómo lo hacemos" con foto: la foto se revela de arriba hacia abajo como masa que se estira con un rodillo, y
 * los pasos aparecen uno tras otro con un pequeño "pop". Ocurre una sola vez, al llegar a la sección.
 *
 * Fases: "idle" (todo visible: sin JavaScript, con "reducir movimiento" o si el navegador no soporta el efecto),
 * "armed" (oculto, esperando a que la sección entre en pantalla) y "shown" (animando / ya visible).
 */
type Phase = "idle" | "armed" | "shown";

const circle =
  "grid h-12 w-12 shrink-0 place-items-center rounded-full bg-brand-rose font-display text-2xl font-bold text-white ring-[5px] ring-brand-blush ring-offset-[3px] ring-offset-brand-bg sm:h-16 sm:w-16 sm:text-3xl sm:ring-[6px] sm:ring-offset-4";

/** Rodillo de cocina dibujado en los colores de la marca (decorativo). */
function RollingPin({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 44" aria-hidden="true" className={className} fill="none">
      <rect x="2" y="13" width="30" height="18" rx="9" fill="#E9BE8B" stroke="#3B2418" strokeWidth="3" />
      <rect x="188" y="13" width="30" height="18" rx="9" fill="#E9BE8B" stroke="#3B2418" strokeWidth="3" />
      <rect x="24" y="4" width="172" height="36" rx="14" fill="#F3CD9E" stroke="#3B2418" strokeWidth="3" />
      <path d="M40 14h140" stroke="#FFF8EF" strokeWidth="4" strokeLinecap="round" opacity="0.7" />
    </svg>
  );
}

interface Props {
  foto: FotoProducto;
  /** Texto del sticker sobre la foto ("" para quitarlo). */
  etiqueta: string;
  pasos: PasoProceso[];
}

export function ProcesoConFoto({ foto, etiqueta, pasos }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>("idle");

  useEffect(() => {
    const el = ref.current;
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

  const armed = phase === "armed";
  // Antes de llegar: recortada por completo. Al llegar: se revela de arriba hacia abajo (animación "unroll").
  const reveal = armed ? "[clip-path:inset(0_-1rem_100%_-1rem)]" : phase === "shown" ? "animate-unroll motion-reduce:animate-none" : "";
  const delay = (ms: number) => (phase === "shown" ? { transitionDelay: `${ms}ms` } : undefined);

  return (
    <div ref={ref} data-phase={phase} className="mt-10 grid items-center gap-8 sm:mt-14 sm:gap-10 lg:grid-cols-2 lg:gap-16">
      <div className="mx-auto w-full max-w-md lg:max-w-none">
        <div className="relative">
          {/* Base rosa desplazada detrás de la foto (se revela igual que la foto) */}
          <span
            aria-hidden="true"
            className={cn(
              "absolute inset-0 translate-x-3 translate-y-3 rounded-blob rounded-tl-md bg-brand-blush sm:translate-x-4 sm:translate-y-4",
              reveal,
            )}
          />
          {/* Foto: se revela de arriba hacia abajo (clip-path); los márgenes negativos dejan ver la sombra */}
          <div
            className={cn(
              "relative aspect-[3/4] overflow-hidden rounded-blob rounded-tl-md border-[6px] border-white bg-brand-cream shadow-plate",
              reveal,
            )}
          >
            <Image
              src={foto.src}
              alt={foto.alt}
              fill
              sizes="(min-width: 1024px) 50vw, (min-width: 448px) 448px, 100vw"
              className="object-cover"
              style={foto.position ? { objectPosition: foto.position } : undefined}
            />
          </div>
          {/* Rodillo que baja por el borde mientras la foto se revela */}
          {phase !== "idle" && (
            <RollingPin
              className={cn(
                "pointer-events-none absolute -left-4 z-10 h-11 w-[calc(100%+2rem)] -translate-y-1/2",
                armed ? "top-0 opacity-0" : "animate-pin-roll",
              )}
            />
          )}
          {etiqueta && (
            <span
              style={delay(900)}
              className={cn(
                "absolute -bottom-3 left-5 rotate-3 rounded-full bg-brand-berry px-5 py-2 font-display text-lg font-bold text-white shadow-plate ring-4 ring-brand-bg",
                "transition duration-500 ease-out motion-reduce:transition-none",
                armed && "scale-75 opacity-0",
              )}
            >
              {etiqueta}
            </span>
          )}
        </div>
      </div>

      <ol className="relative space-y-10">
        {/* Línea punteada que une los pasos */}
        <span
          aria-hidden="true"
          className="absolute bottom-8 left-8 top-8 -translate-x-1/2 border-l-[3px] border-dashed border-brand-blush"
        />
        {pasos.map((paso, i) => (
          <li
            key={paso.title}
            style={delay(350 + i * 260)}
            className={cn(
              "relative flex items-start gap-5 text-left transition duration-500 ease-out motion-reduce:transition-none",
              armed && "translate-y-4 opacity-0",
            )}
          >
            <span
              style={delay(350 + i * 260)}
              className={cn(
                circle,
                "transition-transform duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none",
                armed && "scale-50",
              )}
            >
              {i + 1}
            </span>
            <div className="pt-1">
              <h3 className="font-display text-xl font-bold text-brand-cocoa sm:text-2xl">{paso.title}</h3>
              <p className="mt-1 max-w-md text-base leading-relaxed sm:text-lg text-brand-cocoaMuted">{paso.description}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
