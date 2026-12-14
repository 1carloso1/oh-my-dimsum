import Image from "next/image";
import { galeria, productos } from "@/lib/data/products";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { PhotoCarousel } from "@/components/ui/PhotoCarousel";

export function ProductosSection() {
  return (
    <section id="productos" className="bg-brand-cream py-12 sm:py-24">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-end sm:justify-between">
          <SectionHeading title="Lo que preparamos" />
          <Image
            src="/brand/dumplings-ilustracion.webp"
            alt=""
            width={264}
            height={148}
            className="w-44 sm:w-56"
          />
        </div>

        {galeria.length > 0 && (
          <div className="mt-10">
            <PhotoCarousel fotos={galeria} label="Fotos de nuestros platillos" />
          </div>
        )}

        <ul className={`${galeria.length > 0 ? "mt-10 sm:mt-14" : "mt-8 sm:mt-10"} grid gap-8 sm:gap-10 sm:grid-cols-3 sm:gap-8`}>
          {productos.map((p) => (
            <li key={p.id} className="text-center sm:text-left">
              {p.image && (
                <div className="relative mb-5 aspect-[4/3] overflow-hidden rounded-blob">
                  <Image src={p.image} alt={p.name} fill sizes="(min-width: 640px) 33vw, 100vw" className="object-cover" />
                </div>
              )}
              <h3 className="border-b-2 border-dashed border-brand-blush pb-2 font-display text-2xl font-bold sm:pb-3 sm:text-3xl text-brand-berryText">
                {p.name}
              </h3>
              <p className="mt-3 text-base leading-relaxed text-brand-cocoaMuted sm:mt-4 sm:text-lg">{p.description}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
