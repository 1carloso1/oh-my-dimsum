"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { MenuItem, OrderLine, PieceSplit } from "@/types";
import { isValidSplit, lineKey, normalizeSplit } from "@/lib/orderLines";

interface OrderContextValue {
  lines: OrderLine[];
  totalItems: number;
  totalPrice: number;
  /** Cuántas unidades de un producto hay en el pedido, sumando todos sus repartos. */
  quantityOf: (itemId: string) => number;
  /**
   * Agrega una unidad. Los productos con `pieces` requieren un reparto válido (suma = piezas);
   * si no lo es, no se agrega nada. Mismo producto con mismo reparto = misma línea.
   */
  add: (item: MenuItem, split?: PieceSplit) => void;
  /** Las siguientes tres reciben la `key` de la línea (OrderLine.key; para un producto sin reparto es su id). */
  increment: (key: string) => void;
  /** Quita una unidad (si queda en 0, la línea desaparece). */
  decrement: (key: string) => void;
  /** Quita la línea completa, sin importar la cantidad. */
  removeLine: (key: string) => void;
  clear: () => void;
  /** Nota libre que se agrega al mensaje (punto de entrega, comentarios…). */
  note: string;
  setNote: (value: string) => void;
  /** Ventana emergente con el resumen del pedido. */
  isOpen: boolean;
  open: () => void;
  close: () => void;
  /** Ventana para repartir las piezas (dumpling/gyoza) de un plato o paquete. */
  builderItem: MenuItem | null;
  openBuilder: (item: MenuItem) => void;
  closeBuilder: () => void;
}

const OrderContext = createContext<OrderContextValue | null>(null);

/** Pedido en memoria (sin backend): se arma en la página, se revisa en el resumen y se envía por WhatsApp. */
export function OrderProvider({ children }: { children: ReactNode }) {
  const [byKey, setByKey] = useState<Record<string, OrderLine>>({});
  const [note, setNote] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [builderItem, setBuilderItem] = useState<MenuItem | null>(null);

  const add = useCallback((item: MenuItem, split?: PieceSplit) => {
    if (item.pieces !== undefined && !isValidSplit(split, item.pieces)) return;
    const clean = item.pieces !== undefined && split ? normalizeSplit(split) : undefined;
    const key = lineKey(item.id, clean);
    setByKey((prev) => ({
      ...prev,
      [key]: { key, item, split: clean, quantity: (prev[key]?.quantity ?? 0) + 1 },
    }));
  }, []);

  const increment = useCallback((key: string) => {
    setByKey((prev) => (prev[key] ? { ...prev, [key]: { ...prev[key], quantity: prev[key].quantity + 1 } } : prev));
  }, []);

  const decrement = useCallback((key: string) => {
    setByKey((prev) => {
      const line = prev[key];
      if (!line) return prev;
      if (line.quantity <= 1) {
        const next = { ...prev };
        delete next[key];
        return next;
      }
      return { ...prev, [key]: { ...line, quantity: line.quantity - 1 } };
    });
  }, []);

  const removeLine = useCallback((key: string) => {
    setByKey((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    setByKey({});
    setNote("");
  }, []);

  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);
  const openBuilder = useCallback((item: MenuItem) => setBuilderItem(item), []);
  const closeBuilder = useCallback(() => setBuilderItem(null), []);

  const value = useMemo<OrderContextValue>(() => {
    const lines = Object.values(byKey);
    return {
      lines,
      totalItems: lines.reduce((sum, l) => sum + l.quantity, 0),
      totalPrice: lines.reduce((sum, l) => sum + l.quantity * l.item.price, 0),
      quantityOf: (itemId) => lines.reduce((sum, l) => (l.item.id === itemId ? sum + l.quantity : sum), 0),
      add,
      increment,
      decrement,
      removeLine,
      clear,
      note,
      setNote,
      isOpen,
      open,
      close,
      builderItem,
      openBuilder,
      closeBuilder,
    };
  }, [byKey, note, isOpen, builderItem, add, increment, decrement, removeLine, clear, open, close, openBuilder, closeBuilder]);

  return <OrderContext.Provider value={value}>{children}</OrderContext.Provider>;
}

export function useOrder(): OrderContextValue {
  const ctx = useContext(OrderContext);
  if (!ctx) throw new Error("useOrder debe usarse dentro de <OrderProvider>");
  return ctx;
}
