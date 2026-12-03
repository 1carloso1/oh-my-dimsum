"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { buttonClass } from "@/components/ui/Button";

const EVERY_MS = 30_000;

/** Botón "Actualizar" y recarga automática cada 30 s (solo mientras la pestaña está visible). */
export function AutoRefresh() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [updatedAt, setUpdatedAt] = useState<string>("");

  const refresh = () =>
    start(() => {
      router.refresh();
      setUpdatedAt(new Date().toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit" }));
    });

  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, EVERY_MS);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={refresh}
        disabled={pending}
        className={buttonClass("outline", "disabled:opacity-60")}
      >
        {pending ? "Actualizando…" : "Actualizar"}
      </button>
      {updatedAt && <span className="text-sm text-brand-cocoaMuted">Actualizado {updatedAt}</span>}
    </div>
  );
}
