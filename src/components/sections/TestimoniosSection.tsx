import Image from "next/image";
import { site } from "@/lib/data/site";
import {
  ejemploLabel,
  testimonios,
  testimoniosNotaEjemplo,
  testimoniosTitulo,
} from "@/lib/data/testimonials";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { TestimoniosCarousel } from "./TestimoniosCarousel";

/** ¿La foto es (casi) cuadrada? Entonces llena el marco sin recortar nada. */
const esCuadrada = ({ width, height }: { width: number; height: number }) => Math.abs(width / height - 1) < 0.02;

export function TestimoniosSection() {
  if (!site.showTestimonials || testimonios.length === 0) return null;
  const hayEjemplos = testimonios.some((t) => t.esEjemplo);

  return (
    <section id="testimonios" className="bg-brand-cream py-12 sm:py-24">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <SectionHeading title={testimoniosTitulo}>{hayEjemplos ? testimoniosNotaEjemplo : undefined}</SectionHeading>

        <TestimoniosCarousel label="Reseñas de clientes">
          {testimonios.map((t) => (
            <li key={t.author}>
              <figure className="flex h-full flex-col text-left">
                {t.foto && (
                  // La foto va ENCIMA del recuadro blanco de la reseña (lo tapa un poco por arriba, como una foto
                  // puesta sobre una tarjeta): el blanco solo se ve debajo de la foto, donde está el texto.
                  // Marco cuadrado con borde rosa, sin sombra. Una foto cuadrada lo llena; si no lo es,
                  // se ve COMPLETA (object-contain) y las franjas se rellenan con la misma foto desenfocada.
                  <div className="relative z-10">
                    <div className="relative aspect-square overflow-hidden rounded-[1.5rem] border-[5px] border-brand-blush bg-brand-cream">
                      {!esCuadrada(t.foto) && (
                        <Image
                          src={t.foto.src}
                          alt=""
                          fill
                          sizes="25vw"
                          aria-hidden="true"
                          className="scale-125 object-cover opacity-70 blur-2xl"
                        />
                      )}
                      <Image
                        src={t.foto.src}
                        alt={t.foto.alt}
                        fill
                        sizes="(min-width: 1152px) 360px, (min-width: 1024px) 30vw, (min-width: 640px) 45vw, 86vw"
                        className={esCuadrada(t.foto) ? "object-cover" : "object-contain"}
                        style={t.foto.position ? { objectPosition: t.foto.position } : undefined}
                      />
                    </div>
                  </div>
                )}
                <div className={`flex flex-1 flex-col rounded-blob rounded-tl-md bg-white px-6 pb-6 sm:px-7 sm:pb-7 ${t.foto ? "-mt-10 pt-14 sm:-mt-12 sm:pt-16" : "pt-6 sm:pt-7"}`}>
                  <blockquote className="flex-1 text-base leading-relaxed text-brand-cocoa sm:text-lg">“{t.quote}”</blockquote>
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
        </TestimoniosCarousel>
      </div>
    </section>
  );
}
