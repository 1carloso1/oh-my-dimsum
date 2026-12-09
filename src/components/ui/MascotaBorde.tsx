"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { mascotasBorde, type MascotaBordeId } from "@/lib/data/mascotaBorde";
import { cn } from "@/lib/utils";

/**
 * Lizzy asomada por el borde superior de la sección que sigue (se coloca entre dos secciones en page.tsx).
 * Sus patitas quedan justo sobre la orilla; al llegar a la pantalla sube desde atrás del borde, una sola vez.
 *
 * El contenedor se mete (margen negativo) en el relleno inferior de la sección de arriba, que mide lo mismo
 * (py-20 / sm:py-24), así que no tapa su contenido. Es decorativo: no recibe clics.
 *
 * `bajar` (en los datos) hunde la imagen un poco más allá del borde con un transform, que no afecta el diseño: el
 * borde y las secciones no se mueven. El `pb-6` + `-mb-6` del contenedor deja sitio para esas patitas que se montan
 * sobre la sección de abajo sin cambiar la altura total.
 *
 * Fases: "idle" (visible: sin JavaScript, con "reducir movimiento" o sin soporte), "armed" (escondida detrás del
 * borde, esperando) y "shown" (subiendo / ya visible).
 */
type Phase = "idle" | "armed" | "shown";

export function MascotaBorde({ id }: { id: MascotaBordeId }) {
  const m = mascotasBorde[id];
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
      { threshold: 0.4 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      data-phase={phase}
      className="pointer-events-none relative z-10 -mb-6 -mt-20 overflow-hidden pb-6 pt-3 sm:-mt-24"
    >
      <div
        className={cn(
          "mx-auto flex max-w-6xl px-5 sm:px-8",
          m.lado === "derecha" ? "justify-end" : "justify-start",
        )}
      >
        <Image
          src={m.src}
          alt={m.alt}
          width={m.width}
          height={m.height}
          sizes="(min-width: 1024px) 288px, 256px"
          style={{
            // Escondida: bajada por completo detrás del borde. Si no: en su sitio, hundida `bajar` % sobre la orilla.
            transform: phase === "armed" ? "translateY(calc(100% + 1.5rem))" : `translateY(${m.bajar}%)`,
          }}
          className={cn(
            "block h-auto w-64 lg:w-72",
            phase === "shown" && "transition-transform duration-700 ease-[cubic-bezier(0.34,1.3,0.64,1)]",
          )}
        />
      </div>
    </div>
  );
}
