import { site } from "@/lib/data/site";
import { testimonios } from "@/lib/data/testimonials";
import { SectionHeading } from "@/components/ui/SectionHeading";

export function TestimoniosSection() {
  if (!site.showTestimonials || testimonios.length === 0) return null;

  return (
    <section id="testimonios" className="bg-brand-cream py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <SectionHeading title="Lo que dicen quienes ya probaron" />
        <ul className="mt-12 grid gap-6 md:grid-cols-3">
          {testimonios.map((t, i) => (
            <li key={i}>
              <figure className="h-full rounded-blob rounded-tl-md bg-white p-7 text-left">
                <blockquote className="text-lg leading-relaxed text-brand-cocoa">“{t.quote}”</blockquote>
                <figcaption className="mt-5">
                  <span className="block font-display text-lg font-bold text-brand-berryText">{t.author}</span>
                  {t.detail && <span className="text-base text-brand-cocoaMuted">{t.detail}</span>}
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
