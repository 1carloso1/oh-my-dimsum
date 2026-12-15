"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { MenuItem, OrderDetails, OrderLine, PieceSplit } from "@/types";
import { useMenu } from "@/hooks/useMenu";
import { emptyDetails } from "@/lib/orderDetails";
import { isValidSplit, lineKey, normalizeSplit } from "@/lib/orderLines";
import { asksFilling, isValidMix, normalizeMix, parseMixKey } from "@/lib/fillings";
import {
  LAST_ORDER_KEY,
  ORDER_KEY,
  parseStored,
  readStorage,
  restoreLines,
  toStored,
  writeStorage,
  type StoredOrder,
} from "@/lib/orderStorage";

interface OrderContextValue {
  lines: OrderLine[];
  totalItems: number;
  totalPrice: number;
  /** Líneas del pedido cuyo producto (o relleno) está agotado ahora: hay que quitarlas para poder enviarlo. */
  soldOutLines: OrderLine[];
  /** Nombres de los rellenos agotados que trae una línea (vacío si ninguno). */
  soldOutFillingNames: (line: OrderLine) => string[];
  /** Cuántas unidades de un producto hay en el pedido, sumando todos sus repartos. */
  quantityOf: (itemId: string) => number;
  /**
   * Agrega una unidad. Los productos con `pieces` requieren un reparto válido (suma = piezas) y, si hay 2 o más
   * rellenos visibles, el relleno de cada tipo («dumpling|puerco»: 3…) coherente con ese reparto; si no, no se agrega nada.
   * Mismo producto con mismo reparto y relleno = misma línea.
   */
  add: (item: MenuItem, split?: PieceSplit, fillings?: PieceSplit) => void;
  /** Las siguientes tres reciben la `key` de la línea (OrderLine.key; para un producto sin reparto es su id). */
  increment: (key: string) => void;
  /** Quita una unidad (si queda en 0, la línea desaparece). */
  decrement: (key: string) => void;
  /** Quita la línea completa, sin importar la cantidad. */
  removeLine: (key: string) => void;
  clear: () => void;
  /** Nombre, día, punto de entrega, forma de pago y nota. */
  details: OrderDetails;
  /** Actualiza solo los campos indicados. */
  setDetails: (patch: Partial<OrderDetails>) => void;
  /** Hay un pedido enviado antes que se puede repetir. */
  hasLastOrder: boolean;
  /** Guarda el pedido actual como "último pedido" (se llama al enviarlo por WhatsApp). */
  rememberOrder: () => void;
  /** Carga el último pedido enviado (sin el día de entrega ni la nota: esos se eligen de nuevo). */
  repeatLastOrder: () => void;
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

/**
 * Pedido sin backend: se arma en la página, se revisa en el resumen y se envía por WhatsApp.
 * Se guarda en el navegador (localStorage) para que sobreviva a recargas; solo ids, cantidades y datos
 * del cliente, los precios siempre salen del menú actual. La caja usa el mismo proveedor con sus propias llaves
 * de almacenamiento (`storageKeys`) para no mezclarse con el pedido de un cliente en el mismo navegador.
 */
export interface StorageKeys {
  order: string;
  last: string;
}
const publicKeys: StorageKeys = { order: ORDER_KEY, last: LAST_ORDER_KEY };

export function OrderProvider({ children, storageKeys = publicKeys }: { children: ReactNode; storageKeys?: StorageKeys }) {
  const { items: menuItems, isSoldOut, fillings: menuFillings } = useMenu();
  // El menú no cambia mientras la página está abierta; se lee por ref para no volver a cargar el pedido guardado.
  const menuItemsRef = useRef(menuItems);
  const menuFillingsRef = useRef(menuFillings);
  const [byKey, setByKey] = useState<Record<string, OrderLine>>({});
  const [details, setDetailsState] = useState<OrderDetails>(emptyDetails);
  const [lastOrder, setLastOrder] = useState<StoredOrder | null>(null);
  // No se guarda nada hasta haber leído lo guardado (si no, el primer render vacío lo borraría).
  const [hydrated, setHydrated] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [builderItem, setBuilderItem] = useState<MenuItem | null>(null);

  const add = useCallback((item: MenuItem, split?: PieceSplit, fillings?: PieceSplit) => {
    if (item.pieces !== undefined && !isValidSplit(split, item.pieces)) return;
    const clean = item.pieces !== undefined && split ? normalizeSplit(split) : undefined;
    let cleanFillings: PieceSplit | undefined;
    if (asksFilling(item, menuFillingsRef.current)) {
      if (!isValidMix(fillings, clean, menuFillingsRef.current.map((f) => f.id))) return;
      cleanFillings = normalizeMix(fillings!);
    }
    const key = lineKey(item.id, clean, undefined, cleanFillings);
    setByKey((prev) => ({
      ...prev,
      [key]: { key, item, split: clean, fillings: cleanFillings, quantity: (prev[key]?.quantity ?? 0) + 1 },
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

  // Recupera el pedido guardado al abrir la página (después de hidratar, para no desajustar el HTML del servidor).
  useEffect(() => {
    const saved = parseStored(readStorage(storageKeys.order));
    if (saved) {
      const restored = restoreLines(saved.lines, menuItemsRef.current, menuFillingsRef.current);
      setByKey(Object.fromEntries(restored.map((l) => [l.key, l])));
      setDetailsState(saved.details);
    }
    setLastOrder(parseStored(readStorage(storageKeys.last)));
    setHydrated(true);
  }, [storageKeys]);

  useEffect(() => {
    if (!hydrated) return;
    const lines = Object.values(byKey);
    const empty = lines.length === 0 && JSON.stringify(details) === JSON.stringify(emptyDetails);
    writeStorage(storageKeys.order, empty ? null : JSON.stringify(toStored(lines, details)));
  }, [byKey, details, hydrated, storageKeys]);

  const setDetails = useCallback((patch: Partial<OrderDetails>) => {
    setDetailsState((prev) => ({ ...prev, ...patch }));
  }, []);

  // Vaciar quita los productos y la nota; el nombre, el punto y el pago se quedan para el siguiente pedido.
  const clear = useCallback(() => {
    setByKey({});
    setDetailsState((prev) => ({ ...prev, note: "" }));
  }, []);

  const rememberOrder = useCallback(() => {
    const snapshot = toStored(Object.values(byKey), details);
    setLastOrder(snapshot);
    writeStorage(storageKeys.last, JSON.stringify(snapshot));
  }, [byKey, details, storageKeys]);

  const repeatLastOrder = useCallback(() => {
    if (!lastOrder) return;
    const restored = restoreLines(lastOrder.lines, menuItemsRef.current, menuFillingsRef.current);
    setByKey(Object.fromEntries(restored.map((l) => [l.key, l])));
    // El día ya pasó y la nota era de aquel pedido: se eligen de nuevo.
    setDetailsState({ ...lastOrder.details, dayKey: "", note: "" });
  }, [lastOrder]);

  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);
  const openBuilder = useCallback((item: MenuItem) => setBuilderItem(item), []);
  const closeBuilder = useCallback(() => setBuilderItem(null), []);

  const value = useMemo<OrderContextValue>(() => {
    const lines = Object.values(byKey);
    const soldOutFillings = new Map(menuFillings.filter((f) => f.soldOut).map((f) => [f.id, f.name]));
    const soldOutFillingNames = (line: OrderLine) =>
      [...new Set(Object.keys(line.fillings ?? {}).map((key) => parseMixKey(key)?.filling ?? ""))].flatMap((id) =>
        soldOutFillings.has(id) ? [soldOutFillings.get(id)!] : [],
      );
    return {
      lines,
      totalItems: lines.reduce((sum, l) => sum + l.quantity, 0),
      totalPrice: lines.reduce((sum, l) => sum + l.quantity * l.item.price, 0),
      soldOutLines: lines.filter((l) => isSoldOut(l.item.id) || soldOutFillingNames(l).length > 0),
      soldOutFillingNames,
      quantityOf: (itemId) => lines.reduce((sum, l) => (l.item.id === itemId ? sum + l.quantity : sum), 0),
      add,
      increment,
      decrement,
      removeLine,
      clear,
      details,
      setDetails,
      hasLastOrder: lastOrder !== null && restoreLines(lastOrder.lines, menuItems, menuFillings).length > 0,
      rememberOrder,
      repeatLastOrder,
      isOpen,
      open,
      close,
      builderItem,
      openBuilder,
      closeBuilder,
    };
  }, [byKey, details, lastOrder, isOpen, builderItem, menuItems, menuFillings, isSoldOut, add, increment, decrement, removeLine, setDetails, clear, rememberOrder, repeatLastOrder, open, close, openBuilder, closeBuilder]);

  return <OrderContext.Provider value={value}>{children}</OrderContext.Provider>;
}

export function useOrder(): OrderContextValue {
  const ctx = useContext(OrderContext);
  if (!ctx) throw new Error("useOrder debe usarse dentro de <OrderProvider>");
  return ctx;
}
