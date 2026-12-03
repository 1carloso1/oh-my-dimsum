"use client";

import { menu } from "@/lib/data/menu";
import { formatMXN } from "@/lib/utils";
import { QuantityStepper } from "@/components/ui/QuantityStepper";

/** Lista de productos para cobrar: nombre, precio y botón +. Los platos y paquetes abren el reparto de piezas. */
export function CajaMenu() {
  return (
    <div className="space-y-8">
      {menu.map((category) => (
        <section key={category.id} aria-labelledby={`cat-${category.id}`}>
          <h2 id={`cat-${category.id}`} className="font-display text-xl font-bold text-brand-cocoa">
            {category.title}
          </h2>
          <ul className="mt-2 divide-y-2 divide-dotted divide-brand-cocoa/15 rounded-2xl bg-white/70 px-4">
            {category.items.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="text-base font-semibold leading-snug text-brand-cocoa">{item.name}</p>
                  <p className="font-display text-lg font-bold text-brand-berryText">{formatMXN(item.price)}</p>
                </div>
                <QuantityStepper item={item} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
