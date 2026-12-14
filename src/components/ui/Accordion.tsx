"use client";

import { useEffect, useId, useState } from "react";
import type { FAQ } from "@/types";
import { cn } from "@/lib/utils";
import { ChevronIcon } from "./Icons";

export function Accordion({ items }: { items: FAQ[] }) {
  const [open, setOpen] = useState<number | null>(0);
  const baseId = useId();

  // Un enlace a #faq-<id> (por ejemplo el "Ver más" del aviso de alérgenos en el menú) abre esa pregunta.
  // También funciona si la pregunta estaba cerrada y se vuelve a tocar el mismo enlace.
  useEffect(() => {
    const openByHash = (hash: string) => {
      const i = items.findIndex((f) => f.id && `#faq-${f.id}` === hash);
      if (i >= 0) setOpen(i);
    };
    openByHash(window.location.hash);
    const onHashChange = () => openByHash(window.location.hash);
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.('a[href^="#faq-"]');
      if (link) openByHash(link.getAttribute("href") ?? "");
    };
    window.addEventListener("hashchange", onHashChange);
    document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("hashchange", onHashChange);
      document.removeEventListener("click", onClick);
    };
  }, [items]);

  return (
    <div className="divide-y-2 divide-dashed divide-brand-blush">
      {items.map((faq, i) => {
        const isOpen = open === i;
        const panelId = `${baseId}-panel-${i}`;
        const buttonId = `${baseId}-button-${i}`;
        return (
          <div key={faq.question} id={faq.id ? `faq-${faq.id}` : undefined} className="scroll-mt-24">
            <h3>
              <button
                id={buttonId}
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpen(isOpen ? null : i)}
                className="flex w-full items-center justify-between gap-4 py-4 text-left font-display text-lg font-semibold sm:py-5 sm:text-xl text-brand-cocoa focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa"
              >
                {faq.question}
                <ChevronIcon
                  className={cn(
                    "h-6 w-6 shrink-0 text-brand-berryText transition-transform duration-200",
                    isOpen && "rotate-180",
                  )}
                />
              </button>
            </h3>
            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              className={cn(
                "grid transition-[grid-template-rows] duration-200 ease-out",
                isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
              )}
            >
              <div className="overflow-hidden">
                <p className="whitespace-pre-line pb-4 text-base leading-relaxed sm:pb-5 sm:text-lg text-brand-cocoaMuted">{faq.answer}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
