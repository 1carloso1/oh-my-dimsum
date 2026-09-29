"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { MenuItem, OrderLine } from "@/types";

interface OrderContextValue {
  lines: OrderLine[];
  totalItems: number;
  totalPrice: number;
  quantityOf: (id: string) => number;
  add: (item: MenuItem) => void;
  remove: (item: MenuItem) => void;
  clear: () => void;
}

const OrderContext = createContext<OrderContextValue | null>(null);

/** Pedido en memoria (sin backend): se arma en la página y se envía como mensaje de WhatsApp. */
export function OrderProvider({ children }: { children: ReactNode }) {
  const [quantities, setQuantities] = useState<Record<string, { item: MenuItem; quantity: number }>>({});

  const add = useCallback((item: MenuItem) => {
    setQuantities((prev) => ({
      ...prev,
      [item.id]: { item, quantity: (prev[item.id]?.quantity ?? 0) + 1 },
    }));
  }, []);

  const remove = useCallback((item: MenuItem) => {
    setQuantities((prev) => {
      const current = prev[item.id]?.quantity ?? 0;
      if (current <= 1) {
        const next = { ...prev };
        delete next[item.id];
        return next;
      }
      return { ...prev, [item.id]: { item, quantity: current - 1 } };
    });
  }, []);

  const clear = useCallback(() => setQuantities({}), []);

  const value = useMemo<OrderContextValue>(() => {
    const lines = Object.values(quantities);
    return {
      lines,
      totalItems: lines.reduce((sum, l) => sum + l.quantity, 0),
      totalPrice: lines.reduce((sum, l) => sum + l.quantity * l.item.price, 0),
      quantityOf: (id) => quantities[id]?.quantity ?? 0,
      add,
      remove,
      clear,
    };
  }, [quantities, add, remove, clear]);

  return <OrderContext.Provider value={value}>{children}</OrderContext.Provider>;
}

export function useOrder(): OrderContextValue {
  const ctx = useContext(OrderContext);
  if (!ctx) throw new Error("useOrder debe usarse dentro de <OrderProvider>");
  return ctx;
}
