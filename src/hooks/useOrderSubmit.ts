"use client";

import type { LiveFilling } from "@/lib/menu/types";
import { useCallback, useState } from "react";
import type { OrderDetails, OrderLine } from "@/types";
import type { DetailErrors, OrderMessageInfo } from "@/lib/orderDetails";
import { submitOrder } from "@/lib/services/submitOrder";
import { buildOrderMessage, buildWhatsAppLink } from "@/lib/services/whatsappLink";

export type SubmitState =
  | { status: "idle" }
  | { status: "sending" }
  /** Guardado: el pedido ya está en la base. `href` abre WhatsApp con el folio. */
  | { status: "sent"; number: number; total: number; href: string }
  /** No se pudo guardar: se puede mandar igual por WhatsApp (`href`, sin folio). `canRetry` evita duplicar. */
  | { status: "failed"; message: string; canRetry: boolean }
  /** El servidor pidió corregir algo (agotado, día vencido). */
  | { status: "rejected"; message: string; fields?: DetailErrors };

interface Options {
  lines: OrderLine[];
  details: OrderDetails;
  info: OrderMessageInfo | null;
  /** Rellenos visibles, para nombrarlos en el mensaje de WhatsApp. */
  fillings?: LiveFilling[];
  /** Se llama cuando el pedido quedó guardado, ya con el mensaje armado (vaciar el pedido, recordarlo). */
  onSaved: () => void;
  /** Para pruebas. */
  fetchImpl?: typeof fetch;
}

/** Orquesta el envío: guarda en el servidor y arma el mensaje de WhatsApp (con folio si se guardó). */
export function useOrderSubmit({ lines, details, info, fillings = [], onSaved, fetchImpl }: Options) {
  const [state, setState] = useState<SubmitState>({ status: "idle" });

  const submit = useCallback(async () => {
    if (!info) return;
    setState({ status: "sending" });
    const result = await submitOrder(lines, details, fetchImpl);
    if (result.kind === "ok") {
      const href = buildWhatsAppLink(buildOrderMessage(lines, result.total, info, result.number, fillings));
      setState({ status: "sent", number: result.number, total: result.total, href });
      onSaved();
    } else if (result.kind === "rejected") {
      setState({ status: "rejected", message: result.message, fields: result.fields });
    } else {
      setState({ status: "failed", message: result.message, canRetry: result.retryable && !result.maybeSaved });
    }
  }, [lines, details, info, fillings, fetchImpl, onSaved]);

  const reset = useCallback(() => setState({ status: "idle" }), []);
  return { state, submit, reset };
}
