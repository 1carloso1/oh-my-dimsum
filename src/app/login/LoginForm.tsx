"use client";

import { useActionState, useId, useState } from "react";
import { buttonClass } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import { signIn, type LoginState } from "./actions";

const focusRing =
  "focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa";
const inputClass = `w-full rounded-2xl border-2 bg-white px-4 py-3 text-lg text-brand-cocoa placeholder:text-brand-cocoaMuted ${focusRing}`;

export function LoginForm({ next, configured }: { next: string; configured: boolean }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(signIn, {});
  const [show, setShow] = useState(false);
  const id = useId();
  const hasError = Boolean(state.error);

  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="next" value={next} />

      <div>
        <label htmlFor={`${id}-email`} className="mb-1.5 block font-display text-lg font-bold text-brand-cocoa">
          Correo
        </label>
        <input
          id={`${id}-email`}
          name="email"
          type="email"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          defaultValue={state.email}
          aria-invalid={hasError ? true : undefined}
          aria-describedby={hasError ? `${id}-error` : undefined}
          className={cn(inputClass, hasError ? "border-brand-berryText" : "border-brand-blush")}
        />
      </div>

      <div>
        <label htmlFor={`${id}-password`} className="mb-1.5 block font-display text-lg font-bold text-brand-cocoa">
          Contraseña
        </label>
        <div className="relative">
          <input
            id={`${id}-password`}
            name="password"
            type={show ? "text" : "password"}
            autoComplete="current-password"
            required
            aria-invalid={hasError ? true : undefined}
            aria-describedby={hasError ? `${id}-error` : undefined}
            className={cn(inputClass, "pr-24", hasError ? "border-brand-berryText" : "border-brand-blush")}
          />
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            aria-pressed={show}
            className={`absolute right-2 top-1/2 -translate-y-1/2 rounded-full px-3 py-1.5 text-base font-semibold text-brand-berryText hover:bg-brand-blush/30 ${focusRing}`}
          >
            {show ? "Ocultar" : "Mostrar"}
          </button>
        </div>
      </div>

      {(state.error || !configured) && (
        <p id={`${id}-error`} role="alert" className="text-base font-semibold text-brand-berryText">
          {state.error ?? "Falta configurar Supabase (ver README)."}
        </p>
      )}

      <button type="submit" disabled={pending || !configured} className={buttonClass("primary", "w-full disabled:cursor-not-allowed disabled:opacity-55")}>
        {pending ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
