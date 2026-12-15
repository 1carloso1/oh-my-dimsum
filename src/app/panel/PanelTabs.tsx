"use client";

import { usePathname } from "next/navigation";
import { SectionTabs } from "@/components/staff/SectionTabs";

export const panelSections = [
  { id: "pedidos", href: "/panel", label: "Pedidos" },
  { id: "menu", href: "/panel/menu", label: "Menú" },
  { id: "horarios", href: "/panel/horarios", label: "Horarios" },
  { id: "cierre", href: "/panel/cierre", label: "Cierre" },
] as const;

/** Sección activa: "/panel" solo cuando es exactamente esa ruta; las demás también con sus subrutas. */
export function isActiveSection(href: string, pathname: string): boolean {
  return href === "/panel" ? pathname === "/panel" : pathname === href || pathname.startsWith(`${href}/`);
}

/** Secciones de la administración: Pedidos, Menú, Horarios y Cierre. */
export function PanelTabs() {
  const pathname = usePathname();
  const active = panelSections.find((s) => isActiveSection(s.href, pathname));
  return <SectionTabs label="Secciones de la administración" tabs={[...panelSections]} activeId={active?.id ?? "pedidos"} />;
}
