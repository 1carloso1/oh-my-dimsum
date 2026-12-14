"use client";

import { useEffect, useState } from "react";
import { useOrder } from "@/hooks/useOrder";
import { HERO_CTA_ID } from "@/lib/heroCta";
import { buildWhatsAppLink } from "@/lib/services/whatsappLink";
import { cn } from "@/lib/utils";
import { WhatsAppIcon } from "./Icons";

/**
 * Botón flotante de WhatsApp. Se oculta mientras la barra de pedido está visible y mientras se ve el botón de
 * WhatsApp del hero (si no, serían dos botones iguales y en celular se tocan).
 */
export function WhatsAppFloat() {
  const { totalItems } = useOrder();
  // Empieza oculto: así no aparece un instante encima del hero antes de saber si su botón se ve.
  const [heroCtaVisible, setHeroCtaVisible] = useState(true);

  useEffect(() => {
    const cta = document.getElementById(HERO_CTA_ID);
    if (!cta || typeof IntersectionObserver === "undefined") {
      setHeroCtaVisible(false);
      return;
    }
    // El margen superior descuenta la barra fija de arriba: un botón que quedó debajo de ella ya no cuenta como visible.
    const observer = new IntersectionObserver(([entry]) => setHeroCtaVisible(entry.isIntersecting), {
      rootMargin: "-70px 0px 0px 0px",
    });
    observer.observe(cta);
    return () => observer.disconnect();
  }, []);

  if (totalItems > 0) return null;

  return (
    <a
      href={buildWhatsAppLink()}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Escríbenos por WhatsApp"
      aria-hidden={heroCtaVisible || undefined}
      tabIndex={heroCtaVisible ? -1 : undefined}
      className={cn(
        "fixed bottom-5 right-5 z-50 grid h-14 w-14 place-items-center rounded-full bg-brand-berry text-white shadow-plate ring-4 ring-brand-bg transition-[transform,opacity] duration-200 hover:scale-105 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa",
        heroCtaVisible && "pointer-events-none translate-y-4 opacity-0",
      )}
    >
      <WhatsAppIcon className="h-7 w-7" />
    </a>
  );
}
