"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { statusActions, type OrderRow, type OrderStatus } from "@/lib/panel/orders";
import { updateOrder } from "./actions";

const base =
  "min-h-11 rounded-full px-5 py-2 font-display text-base font-bold ring-2 transition-colors focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa disabled:opacity-50";
const primary = `${base} bg-brand-berry text-white ring-brand-berry hover:bg-brand-berryHover`;
const secondary = `${base} bg-white text-brand-berryText ring-brand-rose/40 hover:bg-brand-blush/30`;
const quiet = `${base} bg-white text-brand-cocoaMuted ring-brand-cocoa/25 hover:bg-brand-blush/30`;

/**
 * Botones de un pedido: siguiente estado, "Entregada" (lo pasa al historial), confirmar transferencia, cancelar
 * (con confirmación) y reabrir. Cambia con la sesión del personal y recarga la pantalla al terminar.
 */
export function OrderActions({
  order,
}: {
  order: Pick<OrderRow, "id" | "number" | "status" | "paymentMethod" | "paymentStatus">;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [confirmCancel, setConfirmCancel] = useState(false);
  const { next, shortcut, reopen } = statusActions(order.status);
  const cancelled = order.status === "cancelada";
  const closed = cancelled || order.status === "entregada";

  const run = (patch: { status?: OrderStatus; paymentStatus?: "confirmado" }) =>
    start(async () => {
      setError("");
      const result = await updateOrder(order.id, patch);
      if (!result.ok) setError(result.error);
      setConfirmCancel(false);
      router.refresh();
    });

  return (
    <div className="mt-3">
      <div className="flex flex-wrap items-center gap-2">
        {next && (
          <button type="button" disabled={pending} onClick={() => run({ status: next.status })} className={primary}>
            {next.label}
          </button>
        )}
        {shortcut && (
          <button
            type="button"
            disabled={pending}
            onClick={() => run({ status: shortcut.status })}
            className={secondary}
          >
            {shortcut.label}
          </button>
        )}
        {reopen && (
          <button type="button" disabled={pending} onClick={() => run({ status: reopen.status })} className={secondary}>
            {reopen.label}
          </button>
        )}
        {!cancelled && order.paymentMethod === "transferencia" && order.paymentStatus === "pendiente" && (
          <button
            type="button"
            disabled={pending}
            onClick={() => run({ paymentStatus: "confirmado" })}
            className={secondary}
          >
            Confirmar transferencia
          </button>
        )}
        {!closed &&
          (confirmCancel ? (
            <>
              <span className="text-sm font-semibold text-brand-cocoa">¿Cancelar #{order.number}?</span>
              <button
                type="button"
                disabled={pending}
                onClick={() => run({ status: "cancelada" })}
                className={`${base} bg-brand-cocoa text-white ring-brand-cocoa`}
              >
                Sí, cancelar
              </button>
              <button type="button" onClick={() => setConfirmCancel(false)} className={quiet}>
                No
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setConfirmCancel(true)} className={quiet}>
              Cancelar
            </button>
          ))}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm font-semibold text-brand-berryText">
          {error}
        </p>
      )}
    </div>
  );
}
