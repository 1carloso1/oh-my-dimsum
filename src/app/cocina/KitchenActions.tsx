"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { kitchenActions } from "@/lib/cocina/queue";
import type { OrderStatus } from "@/lib/panel/orders";
import { updateOrder } from "../panel/actions";

/**
 * Botones de un pedido en cocina: un paso adelante, grande y fácil de tocar con las manos ocupadas, y uno atrás
 * discreto por si se tocó sin querer. Usa la misma acción que el panel (con la sesión del personal).
 */
export function KitchenActions({ orderId, status }: { orderId: string; status: OrderStatus }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const { forward, back } = kitchenActions(status);

  const go = (next: OrderStatus) =>
    start(async () => {
      setError("");
      const result = await updateOrder(orderId, { status: next });
      if (!result.ok) setError(result.error);
      router.refresh();
    });

  if (!forward) return null;
  return (
    <div className="mt-4">
      <button
        type="button"
        disabled={pending}
        onClick={() => go(forward.status)}
        className="min-h-16 w-full rounded-2xl bg-brand-berry px-6 py-3 font-display text-2xl font-bold text-white shadow-plate transition-[background-color,transform] hover:bg-brand-berryHover active:translate-y-0.5 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa disabled:opacity-60"
      >
        {pending ? "Guardando…" : forward.label}
      </button>
      {back && (
        <button
          type="button"
          disabled={pending}
          onClick={() => go(back.status)}
          className="mt-2 min-h-11 w-full rounded-full px-4 py-2 font-display text-base font-semibold text-brand-cocoaMuted underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa disabled:opacity-60"
        >
          {back.label}
        </button>
      )}
      {error && (
        <p role="alert" className="mt-2 text-base font-semibold text-brand-berryText">
          {error}
        </p>
      )}
    </div>
  );
}
