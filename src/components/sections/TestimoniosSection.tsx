import Image from "next/image";
import { site } from "@/lib/data/site";
import {
  ejemploLabel,
  testimonios,
  testimoniosNotaEjemplo,
  testimoniosTitulo,
} from "@/lib/data/testimonials";
import { SectionHeading } from "@/components/ui/SectionHeading";

export function TestimoniosSection() {
  if (!site.showTestimonials || testimonios.length === 0) return null;
  const hayEjemplos = testimonios.some((t) => t.esEjemplo);

  return (
    <section id="testimonios" className="bg-brand-cream py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <SectionHeading title={testimoniosTitulo}>{hayEjemplos ? testimoniosNotaEjemplo : undefined}</SectionHeading>

        <ul className="mt-12 grid gap-6 md:grid-cols-3">
          {testimonios.map((t) => (
            <li key={t.author}>
              <figure className="flex h-full flex-col overflow-hidden rounded-blob rounded-tl-md bg-white text-left">
                {t.foto && (
                  <div className="relative aspect-[4/3] w-full">
                    <Image
                      src={t.foto.src}
                      alt={t.foto.alt}
                      fill
                      sizes="(min-width: 768px) 33vw, 100vw"
                      className="object-cover"
                    />
                  </div>
                )}
                <div className="flex flex-1 flex-col p-7">
                  <blockquote className="flex-1 text-lg leading-relaxed text-brand-cocoa">“{t.quote}”</blockquote>
                  <figcaption className="mt-5 flex items-end justify-between gap-3">
                    <span>
                      <span className="block font-display text-lg font-bold text-brand-berryText">{t.author}</span>
                      {t.detail && <span className="text-base text-brand-cocoaMuted">{t.detail}</span>}
                    </span>
                    {t.esEjemplo && (
                      <span className="shrink-0 rounded-full bg-brand-cocoa px-3 py-1 text-sm font-semibold text-brand-bg">
                        {ejemploLabel}
                      </span>
                    )}
                  </figcaption>
                </div>
              </figure>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
