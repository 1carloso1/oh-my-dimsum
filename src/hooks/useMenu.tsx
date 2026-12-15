"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { MenuCategory, MenuItem } from "@/types";
import { codeMenu } from "@/lib/menu/fallback";
import type { LiveFilling, LiveMenu, LiveSheet } from "@/lib/menu/types";

interface MenuContextValue {
  sheets: LiveSheet[];
  categories: MenuCategory[];
  /** Todos los productos visibles. */
  items: MenuItem[];
  /** El producto se ve pero no se puede pedir. */
  isSoldOut: (itemId: string) => boolean;
  /** Rellenos visibles (con menos de dos no se pregunta el relleno). */
  fillings: LiveFilling[];
}

const build = (menu: LiveMenu): MenuContextValue => {
  const soldOut = new Set(menu.soldOutIds);
  return {
    sheets: menu.sheets,
    categories: menu.categories,
    items: menu.categories.flatMap((c) => c.items),
    isSoldOut: (id) => soldOut.has(id),
    fillings: menu.fillings,
  };
};

// Sin proveedor (pruebas, o una pantalla que no lo puso) se usa el menú del código con todo disponible.
const MenuContext = createContext<MenuContextValue>(build(codeMenu()));

/**
 * Menú de hoy (con precios y disponibilidad de la base de datos), armado en el servidor y pasado a la página.
 * Va por encima de OrderProvider: el pedido guardado en el navegador se vuelve a leer contra este menú.
 */
export function MenuProvider({ menu, children }: { menu: LiveMenu; children: ReactNode }) {
  const value = useMemo(() => build(menu), [menu]);
  return <MenuContext.Provider value={value}>{children}</MenuContext.Provider>;
}

export function useMenu(): MenuContextValue {
  return useContext(MenuContext);
}
