"use client";

import { useEffect, useId, useState } from "react";
import type { NavLink } from "@/types";
import { cn } from "@/lib/utils";

/** Menú de navegación para móvil (se oculta desde md). El panel se ancla al <header> sticky. */
export function MobileMenu({ links }: { links: NavLink[] }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  // Escape cierra el menú
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="md:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? "Cerrar menú" : "Abrir menú"}
        onClick={() => setOpen((o) => !o)}
        className="grid h-10 w-10 place-items-center rounded-full text-brand-cocoa transition-colors duration-150 hover:bg-brand-blush/40 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.4}
          strokeLinecap="round"
          aria-hidden="true"
          className="h-6 w-6"
        >
          {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
        </svg>
      </button>

      <ul
        id={panelId}
        className={cn(
          "absolute inset-x-0 top-full border-b-2 border-brand-blush/60 bg-brand-bg py-2 shadow-[0_12px_20px_-12px_rgba(59,36,24,0.35)]",
          !open && "hidden",
        )}
      >
        {links.map((l) => (
          <li key={l.href}>
            <a
              href={l.href}
              onClick={() => setOpen(false)}
              className="block px-5 py-3.5 font-display text-xl font-semibold text-brand-cocoa transition-colors duration-150 hover:bg-brand-cream focus-visible:outline focus-visible:outline-[3px] focus-visible:-outline-offset-4 focus-visible:outline-brand-cocoa"
            >
              {l.label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}