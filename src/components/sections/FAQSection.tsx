import { buildFaqs } from "@/lib/data/faqs";
import { noTimes, type DeliveryTimes } from "@/lib/deliveryTimes";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { Accordion } from "@/components/ui/Accordion";

export function FAQSection({ times = noTimes }: { times?: DeliveryTimes }) {
  return (
    <section id="preguntas" className="bg-brand-bg py-12 sm:py-24">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 sm:px-8 lg:grid-cols-[1fr_1.6fr] lg:gap-16">
        <SectionHeading title="Preguntas frecuentes" />
        <Accordion items={buildFaqs(times)} />
      </div>
    </section>
  );
}
