"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export interface SectionTab {
  id: string;
  label: string;
  /** Con `href` la pestaña es un enlace a otra pantalla; sin `href`, un botón que avisa con `onSelect`. */
  href?: string;
  /** Número opcional junto al nombre (por preparar, ventas de hoy…). */
  count?: number;
}

/**
 * Pestañas de sección del personal (administración, caja y cocina): subrayado grueso y ancho completo, para no confundirse
 * con las pastillas de filtro de dentro de cada pantalla. La pestaña que tocas se marca al instante, sin esperar a que
 * llegue la pantalla nueva.
 */
export function SectionTabs({
  label,
  tabs,
  activeId,
  onSelect,
  maxWidth = "max-w-2xl",
}: {
  label: string;
  tabs: SectionTab[];
  activeId: string;
  onSelect?: (id: string) => void;
  maxWidth?: string;
}) {
  const [pending, setPending] = useState<string | null>(null);
  // La pantalla ya cambió: deja de usarse la marca provisional (y si no llega, se suelta sola).
  useEffect(() => setPending(null), [activeId]);
  useEffect(() => {
    if (!pending) return;
    const t = setTimeout(() => setPending(null), 8000);
    return () => clearTimeout(t);
  }, [pending]);
  const shown = pending ?? activeId;

  const look = (active: boolean) =>
    cn(
      "-mb-0.5 flex min-h-12 w-full items-center justify-center gap-2 border-b-[5px] px-1 py-2 font-display text-lg font-bold transition-colors lg:text-xl",
      "focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-[-3px] focus-visible:outline-brand-berry",
      active ? "border-brand-berry text-brand-berryText" : "border-transparent text-brand-cocoaMuted hover:border-brand-blush hover:text-brand-cocoa",
    );

  return (
    <nav aria-label={label} className="sticky top-0 z-30 border-b-2 border-brand-blush bg-brand-bg/95 backdrop-blur">
      <ul className={cn("mx-auto grid grid-flow-col auto-cols-fr px-2", maxWidth)}>
        {tabs.map((tab) => {
          const active = shown === tab.id;
          const content = (
            <>
              {tab.label}
              {tab.count !== undefined && (
                <span className={cn("rounded-full px-2 py-0.5 text-sm font-bold", active ? "bg-brand-berry text-white" : "bg-brand-cocoa/10 text-brand-cocoa")}>
                  {tab.count}
                </span>
              )}
            </>
          );
          return (
            <li key={tab.id} className="min-w-0">
              {tab.href ? (
                <Link
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  onClick={(e) => {
                    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                    setPending(tab.id);
                  }}
                  className={look(active)}
                >
                  {content}
                </Link>
              ) : (
                <button type="button" aria-pressed={active} onClick={() => onSelect?.(tab.id)} className={look(active)}>
                  {content}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
