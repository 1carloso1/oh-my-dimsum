import type { MenuTone } from "@/types";
import { menu } from "@/lib/data/menu";
import { formatMXN, cn } from "@/lib/utils";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { QuantityStepper } from "@/components/ui/QuantityStepper";

// Recuadros con "pestaña" de título, igual que el menú impreso del cliente.
const tones: Record<MenuTone, { box: string; tab: string }> = {
  blush: { box: "bg-brand-blush/45 border-brand-rose", tab: "bg-brand-rose text-white" },
  coral: { box: "bg-brand-coral/20 border-brand-coral", tab: "bg-brand-coral text-brand-cocoa" },
  cream: { box: "bg-brand-bg border-brand-blush", tab: "bg-brand-blush text-brand-cocoa" },
  outline: { box: "bg-white border-brand-rose", tab: "bg-white text-brand-berryText border-[3px] border-brand-rose" },
  ice: { box: "bg-brand-ice border-brand-iceBorder", tab: "bg-brand-iceTab text-brand-cocoa" },
};

export function MenuSection() {
  return (
    <section id="menu" className="relative overflow-hidden bg-brand-cream py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <SectionHeading title="Menú">
          Toca + en lo que se te antoje y envía tu pedido completo por WhatsApp.
        </SectionHeading>

        <div className="mt-16 grid gap-x-8 gap-y-14 md:grid-cols-2">
          {menu.map((cat) => (
            <div
              key={cat.id}
              className={cn("relative rounded-blob border-[3px] px-5 pb-4 pt-9 sm:px-7", tones[cat.tone].box)}
            >
              <h3
                className={cn(
                  "absolute -top-6 left-5 rounded-full px-5 py-1.5 font-display text-2xl font-bold sm:left-7",
                  tones[cat.tone].tab,
                )}
              >
                {cat.title}
              </h3>
              <ul className="divide-y-2 divide-dotted divide-brand-cocoa/15">
                {cat.items.map((item) => (
                  <li key={item.id} className="flex items-center gap-3 py-3.5">
                    <span className="flex-1 text-lg leading-snug text-brand-cocoa">{item.name}</span>
                    <span className="font-display text-xl font-bold text-brand-cocoa">{formatMXN(item.price)}</span>
                    <QuantityStepper item={item} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

    </section>
  );
}
