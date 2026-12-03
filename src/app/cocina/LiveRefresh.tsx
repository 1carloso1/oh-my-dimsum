"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useTransition } from "react";
import { createBrowserSupabase } from "@/lib/supabase/client";

/** Cada cuánto se consulta si el tiempo real no está disponible, y cada cuánto como respaldo si sí lo está. */
export const POLL_MS = 10_000;
export const POLL_LIVE_MS = 30_000;
/** Espera antes de recargar tras un cambio, para juntar varios que lleguen casi a la vez. */
export const DEBOUNCE_MS = 250;

type Link = "conectando" | "vivo" | "respaldo";

const label: Record<Link, string> = {
  conectando: "Conectando…",
  vivo: "En vivo",
  respaldo: "Se actualiza cada 10 s",
};

/**
 * Mantiene la pantalla al día: escucha los cambios de la tabla de pedidos en tiempo real (Supabase Realtime) y
 * recarga los datos al instante. Si el tiempo real falla o no está configurado, consulta cada 10 s; con tiempo real
 * activo la consulta queda como respaldo cada 30 s. Solo recarga con la pestaña visible.
 */
export function LiveRefresh() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [link, setLink] = useState<Link>("conectando");
  const [updatedAt, setUpdatedAt] = useState("");

  const refresh = useCallback(
    () =>
      start(() => {
        router.refresh();
        setUpdatedAt(new Date().toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit", second: "2-digit" }));
      }),
    [router],
  );

  // Tiempo real: cualquier cambio en pedidos (nuevo, cambio de estado, pago) vuelve a pedir los datos al servidor.
  useEffect(() => {
    const client = createBrowserSupabase();
    if (!client) {
      setLink("respaldo");
      return;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onChange = () => {
      clearTimeout(timer);
      timer = setTimeout(refresh, DEBOUNCE_MS);
    };
    const channel = client
      .channel("cocina-pedidos")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, onChange)
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          setLink("vivo");
          // Por si algo cambió mientras se conectaba
          refresh();
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          setLink("respaldo");
        }
      });
    return () => {
      clearTimeout(timer);
      void client.removeChannel(channel);
    };
  }, [refresh]);

  // Respaldo por consulta periódica y al volver a la pestaña
  useEffect(() => {
    const visible = () => document.visibilityState === "visible";
    const id = setInterval(() => visible() && refresh(), link === "vivo" ? POLL_LIVE_MS : POLL_MS);
    const onVisible = () => visible() && refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [link, refresh]);

  return (
    <div className="flex items-center gap-3 text-sm text-brand-cocoaMuted">
      <span role="status" data-link={link} className="inline-flex items-center gap-2 font-semibold text-brand-cocoa">
        <span
          aria-hidden="true"
          className={`h-3 w-3 rounded-full ${link === "vivo" ? "bg-brand-ok" : link === "respaldo" ? "bg-brand-warn" : "bg-brand-cocoa/30"}`}
        />
        {label[link]}
      </span>
      <button
        type="button"
        onClick={refresh}
        disabled={pending}
        className="min-h-11 rounded-full bg-white px-4 py-2 font-display text-base font-semibold text-brand-berryText ring-2 ring-brand-rose/40 hover:bg-brand-blush/30 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa disabled:opacity-60"
      >
        {pending ? "Actualizando…" : "Actualizar"}
      </button>
      {updatedAt && <span className="hidden sm:inline">Actualizado {updatedAt}</span>}
    </div>
  );
}
