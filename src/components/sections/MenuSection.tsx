import { SectionHeading } from "@/components/ui/SectionHeading";
import { menuAlergenos } from "@/lib/data/menuInfo";
import { noTimes, type DeliveryTimes } from "@/lib/deliveryTimes";
import { buildMenuRules } from "@/lib/menuRules";
import { MenuTabs } from "./menu/MenuTabs";

export function MenuSection({ times = noTimes }: { times?: DeliveryTimes }) {
  const rules = buildMenuRules(times);
  return (
    // overflow-clip (no hidden): permite que las pestañas se queden fijas al hacer scroll (sticky)
    <section id="menu" className="relative overflow-clip bg-brand-bg py-12 sm:py-24">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <SectionHeading title="Menú">
          Toca + en lo que se te antoje y envía tu pedido completo por WhatsApp.
        </SectionHeading>

        {/* Reglas del pedido y aviso de alérgenos, antes de elegir */}
        <div className="mx-auto mt-6 max-w-2xl rounded-2xl bg-white/70 px-5 py-4 text-center ring-2 ring-brand-blush/60 sm:mx-0 sm:text-left">
          <ul className="space-y-1 text-base text-brand-cocoa sm:text-lg">
            {rules.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
          <p className="mt-3 border-t-2 border-dashed border-brand-blush pt-3 text-base leading-snug text-brand-cocoaMuted">
            {menuAlergenos.aviso} {menuAlergenos.consulta}{" "}
            <a
              href={`#faq-${menuAlergenos.faqId}`}
              className="font-semibold text-brand-berryText underline decoration-2 underline-offset-4 hover:decoration-brand-rose"
            >
              {menuAlergenos.enlace}
            </a>
          </p>
        </div>

        <div className="mt-10">
          <MenuTabs />
        </div>
      </div>
    </section>
  );
}
