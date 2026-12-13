"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { OTHER_GROUP_LABEL, deliveryCities } from "@/lib/data/schedule";
import { localSaleLimits, type LocalSaleStatus } from "@/lib/localSale";
import { formatHour } from "@/lib/deliveryTimes";
import { formatTime } from "@/lib/panel/orders";
import { endLocalSale, setLocalSaleEnd, startLocalSale } from "./localSaleActions";

const btn =
  "min-h-11 rounded-full px-5 py-2 font-display text-base font-bold ring-2 transition-colors focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa disabled:opacity-50";
const primary = `${btn} bg-brand-berry text-white ring-brand-berry hover:bg-brand-berryHover`;
const quiet = `${btn} bg-white text-brand-cocoaMuted ring-brand-cocoa/25 hover:bg-brand-blush/30`;

/**
 * Interruptor de la venta local de hoy. Mientras está activa, quien pide en línea puede elegir HOY (recoger en la
 * venta o en un punto de entrega). Empezar pide el lugar (opcional) y terminar pide confirmación, para evitar toques
 * sin querer.
 */
export function LocalSaleControl({ status }: { status: LocalSaleStatus }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [step, setStep] = useState<"idle" | "starting" | "ending" | "hour">("idle");
  const [place, setPlace] = useState("");
  const [city, setCity] = useState("");
  const [endsAt, setEndsAt] = useState("");

  const run = (action: () => Promise<{ ok: true } | { ok: false; error: string }>) =>
    start(async () => {
      setError("");
      const result = await action();
      if (result.ok) {
        setStep("idle");
        setPlace("");
        setCity("");
        setEndsAt("");
      } else setError(result.error);
      router.refresh();
    });

  if (status.state === "unavailable") {
    return (
      <p className="rounded-2xl bg-brand-blush/40 p-4 text-base text-brand-cocoa">
        Para usar la <strong>venta local</strong> corre en Supabase → SQL Editor el archivo{" "}
        <code>supabase/migrations/20261203180000_venta_local.sql</code>.
      </p>
    );
  }

  const on = status.state === "on";
  return (
    <section
      aria-label="Venta local de hoy"
      className={`rounded-2xl border-2 p-4 ${on ? "border-brand-ok bg-brand-ok/10" : "border-brand-blush/60 bg-white/70"}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 font-display text-lg font-bold text-brand-cocoa">
            <span aria-hidden="true" className={`h-3 w-3 rounded-full ${on ? "bg-brand-ok" : "bg-brand-cocoa/30"}`} />
            {on ? "Venta local activa" : "Venta local apagada"}
          </p>
          <p className="mt-0.5 text-base text-brand-cocoaMuted">
            {on
              ? `${status.since ? `Desde las ${formatTime(status.since)}` : "Hoy"}${status.city ? ` · ${status.city}` : ""}${status.place ? ` · ${status.place}` : ""}. En la página ya se puede pedir para hoy${status.endsAt ? `, hasta las ${formatHour(status.endsAt)}` : ""}.`
              : "Al empezarla, en la página se puede pedir para hoy (recoger en la venta o en un punto de entrega)."}
          </p>
        </div>
        {step === "idle" && (
          <div className="flex flex-wrap gap-2">
            {on && (
              <button
                type="button"
                onClick={() => {
                  setEndsAt(status.endsAt);
                  setStep("hour");
                }}
                className={quiet}
              >
                {status.endsAt ? "Cambiar hora final" : "Poner hora final"}
              </button>
            )}
            <button type="button" onClick={() => setStep(on ? "ending" : "starting")} className={on ? quiet : primary}>
              {on ? "Terminar venta local" : "Empezar venta local"}
            </button>
          </div>
        )}
      </div>

      {step === "starting" && (
        <form
          className="mt-3 space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => startLocalSale(place, city, endsAt));
          }}
        >
          <label htmlFor="local-sale-place" className="block text-base font-semibold text-brand-cocoa">
            ¿Dónde estás vendiendo? (opcional)
          </label>
          <input
            id="local-sale-place"
            type="text"
            maxLength={localSaleLimits.place}
            value={place}
            onChange={(e) => setPlace(e.target.value)}
            placeholder="Ej. nombre del bazar o plaza"
            className="w-full rounded-2xl border-2 border-brand-blush bg-white px-4 py-3 text-lg text-brand-cocoa placeholder:text-brand-cocoaMuted focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa"
          />
          <fieldset className="pt-1">
            <legend className="text-base font-semibold text-brand-cocoa">¿Con qué zona se agrupa?</legend>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {[...deliveryCities, ""].map((c) => (
                <label
                  key={c || "otra"}
                  className={`flex min-h-11 cursor-pointer items-center rounded-full px-4 py-2 font-display text-base font-semibold ring-2 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-cocoa ${
                    city === c ? "bg-brand-cocoa text-white ring-brand-cocoa" : "bg-white text-brand-cocoa ring-brand-cocoa/25 hover:bg-brand-blush/30"
                  }`}
                >
                  <input
                    type="radio"
                    name="local-sale-city"
                    value={c}
                    checked={city === c}
                    onChange={() => setCity(c)}
                    className="sr-only"
                  />
                  {c || OTHER_GROUP_LABEL}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="pt-1">
            <label htmlFor="local-sale-ends" className="block text-base font-semibold text-brand-cocoa">
              ¿Hasta qué hora vendes hoy? (opcional)
            </label>
            <input
              id="local-sale-ends"
              type="time"
              value={endsAt}
              onChange={(e) => setEndsAt(e.target.value)}
              className="mt-1 min-h-11 rounded-2xl border-2 border-brand-blush bg-white px-3 py-2 text-lg text-brand-cocoa focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa"
            />
          </div>
          <p className="text-sm text-brand-cocoaMuted">
            El lugar y la zona se le muestran al cliente en "Recoger en la venta local", junto a los puntos de esa ciudad. Con la hora
            final dice "Recoge hoy hasta las…", y te avisamos 30 minutos antes y si te atrasas.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={pending} className={primary}>
              {pending ? "Guardando…" : "Empezar"}
            </button>
            <button type="button" disabled={pending} onClick={() => setStep("idle")} className={quiet}>
              Cancelar
            </button>
          </div>
        </form>
      )}

      {step === "hour" && (
        <form
          className="mt-3 flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => setLocalSaleEnd(endsAt));
          }}
        >
          <div>
            <label htmlFor="local-sale-ends-edit" className="block text-base font-semibold text-brand-cocoa">
              ¿Hasta qué hora vendes hoy?
            </label>
            <input
              id="local-sale-ends-edit"
              type="time"
              value={endsAt}
              onChange={(e) => setEndsAt(e.target.value)}
              className="mt-1 min-h-11 rounded-2xl border-2 border-brand-blush bg-white px-3 py-2 text-lg text-brand-cocoa focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa"
            />
          </div>
          <button type="submit" disabled={pending || !endsAt} className={primary}>
            {pending ? "Guardando…" : "Guardar"}
          </button>
          {status.state === "on" && status.endsAt && (
            <button type="button" disabled={pending} onClick={() => run(() => setLocalSaleEnd(""))} className={quiet}>
              Quitar hora
            </button>
          )}
          <button type="button" disabled={pending} onClick={() => setStep("idle")} className={quiet}>
            Cancelar
          </button>
        </form>
      )}

      {step === "ending" && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-base font-semibold text-brand-cocoa">
            ¿Terminar la venta local? Ya no se podrá pedir para hoy; los pedidos hechos se conservan.
          </span>
          <button type="button" disabled={pending} onClick={() => run(endLocalSale)} className={`${btn} bg-brand-cocoa text-white ring-brand-cocoa`}>
            {pending ? "Guardando…" : "Sí, terminar"}
          </button>
          <button type="button" disabled={pending} onClick={() => setStep("idle")} className={quiet}>
            No
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-2 text-base font-semibold text-brand-berryText">
          {error}
        </p>
      )}
    </section>
  );
}
