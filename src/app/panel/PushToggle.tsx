"use client";

import { useEffect, useState, useTransition } from "react";
import { urlBase64ToUint8Array } from "@/lib/push/subscription";
import { removePushSubscription, savePushSubscription, sendTestPush } from "./avisosActions";

const btn =
  "min-h-11 rounded-full px-5 py-2 font-display text-base font-bold ring-2 transition-colors focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa disabled:opacity-50";
const primary = `${btn} bg-brand-berry text-white ring-brand-berry hover:bg-brand-berryHover`;
const quiet = `${btn} bg-white text-brand-cocoaMuted ring-brand-cocoa/25 hover:bg-brand-blush/30`;

type State = "checking" | "unsupported" | "ios-install" | "unconfigured" | "denied" | "off" | "on";

/**
 * Activa o desactiva los avisos del sistema en ESTE dispositivo (pedido nuevo, recordatorio de entrega, atrasado).
 * `publicKey` es la llave pública VAPID (la que da el servidor; no es un secreto).
 */
export function PushToggle({ publicKey }: { publicKey: string | null }) {
  const [state, setState] = useState<State>("checking");
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
      const ua = navigator.userAgent;
      const isIos = /iPhone|iPad|iPod/.test(ua);
      const standalone = window.matchMedia?.("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
      let next: State;
      if (!supported) next = isIos && !standalone ? "ios-install" : "unsupported";
      else if (!publicKey) next = "unconfigured";
      else if (Notification.permission === "denied") next = "denied";
      else {
        try {
          const reg = await navigator.serviceWorker.register("/sw.js");
          const sub = await reg.pushManager.getSubscription();
          next = sub && Notification.permission === "granted" ? "on" : "off";
        } catch {
          next = "unsupported";
        }
      }
      if (!cancelled) setState(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [publicKey]);

  const enable = () =>
    start(async () => {
      setMessage("");
      try {
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          setState(permission === "denied" ? "denied" : "off");
          return;
        }
        const reg = await navigator.serviceWorker.register("/sw.js");
        await navigator.serviceWorker.ready;
        const existing = await reg.pushManager.getSubscription();
        const sub =
          existing ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(publicKey!) }));
        const result = await savePushSubscription(sub.toJSON());
        if (result.ok) setState("on");
        else {
          await sub.unsubscribe().catch(() => undefined);
          setMessage(result.error);
        }
      } catch {
        setMessage("No se pudieron activar los avisos en este dispositivo.");
      }
    });

  const disable = () =>
    start(async () => {
      setMessage("");
      try {
        const reg = await navigator.serviceWorker.getRegistration("/sw.js");
        const sub = await reg?.pushManager.getSubscription();
        if (sub) {
          await removePushSubscription(sub.endpoint);
          await sub.unsubscribe();
        }
        setState("off");
      } catch {
        setMessage("No se pudieron desactivar los avisos.");
      }
    });

  const test = () =>
    start(async () => {
      const result = await sendTestPush();
      setMessage(result.ok ? "Aviso de prueba enviado. Debe llegarte en unos segundos." : result.error);
    });

  if (state === "checking") return null;

  const note: Record<Exclude<State, "off" | "on" | "checking">, string> = {
    unsupported: "Este navegador no permite avisos del sistema. Prueba con Chrome en Android o en la computadora.",
    "ios-install": "En iPhone, primero instala la página: Safari → Compartir → “Agregar a inicio”, y ábrela desde el ícono nuevo. Ahí podrás activar los avisos (iOS 16.4 o más).",
    unconfigured: "Faltan las llaves de avisos en el servidor (VAPID_PUBLIC_KEY y VAPID_PRIVATE_KEY). Ver docs/notificaciones.md.",
    denied: "Los avisos están bloqueados en este navegador. Permítelos en la configuración del sitio y recarga.",
  };

  const on = state === "on";
  return (
    <section aria-label="Avisos del sistema" className={`rounded-2xl border-2 p-4 ${on ? "border-brand-ok bg-brand-ok/10" : "border-brand-blush/60 bg-white/70"}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 font-display text-lg font-bold text-brand-cocoa">
            <span aria-hidden="true" className={`h-3 w-3 rounded-full ${on ? "bg-brand-ok" : "bg-brand-cocoa/30"}`} />
            {on ? "Avisos activados en este dispositivo" : "Avisos del sistema"}
          </p>
          <p className="mt-0.5 text-base text-brand-cocoaMuted">
            {on
              ? "Te llegan los pedidos nuevos, el recordatorio antes de la hora de entrega y cuando vas atrasado."
              : state === "off"
                ? "Recibe una notificación con cada pedido nuevo, antes de la hora de entrega y si vas atrasado."
                : note[state]}
          </p>
        </div>
        {state === "off" && (
          <button type="button" disabled={pending} onClick={enable} className={primary}>
            {pending ? "Activando…" : "Activar avisos"}
          </button>
        )}
        {on && (
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={pending} onClick={test} className={quiet}>
              Enviar prueba
            </button>
            <button type="button" disabled={pending} onClick={disable} className={quiet}>
              Desactivar
            </button>
          </div>
        )}
      </div>
      {message && (
        <p role="status" className="mt-2 text-base font-semibold text-brand-cocoa">
          {message}
        </p>
      )}
    </section>
  );
}
