"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export const panelSections = [
  { href: "/panel", label: "Pedidos" },
  { href: "/panel/menu", label: "Menú" },
  { href: "/panel/horarios", label: "Horarios" },
  { href: "/panel/cierre", label: "Cierre" },
] as const;

/** Sección activa: "/panel" solo cuando es exactamente esa ruta; las demás también con sus subrutas. */
export function isActiveSection(href: string, pathname: string): boolean {
  return href === "/panel" ? pathname === "/panel" : pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Secciones del panel. Se ven como pestañas de carpeta (subrayado grueso, ancho completo) para no confundirse con las
 * pastillas de "Pendientes / Entregados" que hay dentro de Pedidos.
 */
export function PanelTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Secciones del panel" className="sticky top-0 z-30 border-b-2 border-brand-blush bg-brand-bg/95 backdrop-blur">
      <ul className="mx-auto grid max-w-2xl grid-cols-4 px-2">
        {panelSections.map((s) => {
          const active = isActiveSection(s.href, pathname);
          return (
            <li key={s.href}>
              <Link
                href={s.href}
                aria-current={active ? "page" : undefined}
                className={`-mb-0.5 flex min-h-12 items-center justify-center border-b-[5px] px-1 py-2 font-display text-lg font-bold transition-colors focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-[-3px] focus-visible:outline-brand-berry ${
                  active
                    ? "border-brand-berry text-brand-berryText"
                    : "border-transparent text-brand-cocoaMuted hover:border-brand-blush hover:text-brand-cocoa"
                }`}
              >
                {s.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
