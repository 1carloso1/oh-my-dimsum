import { SectionHeading } from "@/components/ui/SectionHeading";
import { MenuTabs } from "./menu/MenuTabs";

export function MenuSection() {
  return (
    // overflow-clip (no hidden): permite que las pestañas se queden fijas al hacer scroll (sticky)
    <section id="menu" className="relative overflow-clip bg-brand-cream py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <SectionHeading title="Menú">
          Toca + en lo que se te antoje y envía tu pedido completo por WhatsApp.
        </SectionHeading>

        <div className="mt-10">
          <MenuTabs />
        </div>
      </div>
    </section>
  );
}
