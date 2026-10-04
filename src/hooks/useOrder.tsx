"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { MenuItem, OrderLine } from "@/types";

interface OrderContextValue {
  lines: OrderLine[];
  totalItems: number;
  totalPrice: number;
  quantityOf: (id: string) => number;
  add: (item: MenuItem) => void;
  /** Quita una unidad (si queda en 0, la línea desaparece). */
  remove: (item: MenuItem) => void;
  /** Quita la línea completa, sin importar la cantidad. */
  removeLine: (item: MenuItem) => void;
  clear: () => void;
  /** Nota libre que se agrega al mensaje (punto de entrega, comentarios…). */
  note: string;
  setNote: (value: string) => void;
  /** Ventana emergente con el resumen del pedido. */
  isOpen: boolean;
  open: () => void;
  close: () => void;
}

const OrderContext = createContext<OrderContextValue | null>(null);

/** Pedido en memoria (sin backend): se arma en la página, se revisa en el resumen y se envía por WhatsApp. */
export function OrderProvider({ children }: { children: ReactNode }) {
  const [quantities, setQuantities] = useState<Record<string, { item: MenuItem; quantity: number }>>({});
  const [note, setNote] = useState("");
  const [isOpen, setIsOpen] = useState(false);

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

  const removeLine = useCallback((item: MenuItem) => {
    setQuantities((prev) => {
      const next = { ...prev };
      delete next[item.id];
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    setQuantities({});
    setNote("");
  }, []);

  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);

  const value = useMemo<OrderContextValue>(() => {
    const lines = Object.values(quantities);
    return {
      lines,
      totalItems: lines.reduce((sum, l) => sum + l.quantity, 0),
      totalPrice: lines.reduce((sum, l) => sum + l.quantity * l.item.price, 0),
      quantityOf: (id) => quantities[id]?.quantity ?? 0,
      add,
      remove,
      removeLine,
      clear,
      note,
      setNote,
      isOpen,
      open,
      close,
    };
  }, [quantities, note, isOpen, add, remove, removeLine, clear, open, close]);

  return <OrderContext.Provider value={value}>{children}</OrderContext.Provider>;
}

export function useOrder(): OrderContextValue {
  const ctx = useContext(OrderContext);
  if (!ctx) throw new Error("useOrder debe usarse dentro de <OrderProvider>");
  return ctx;
}