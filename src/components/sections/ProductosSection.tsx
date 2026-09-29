import Image from "next/image";
import { productos } from "@/lib/data/products";
import { SectionHeading } from "@/components/ui/SectionHeading";

export function ProductosSection() {
  return (
    <section id="productos" className="bg-brand-bg py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-end sm:justify-between">
          <SectionHeading title="Lo que preparamos" />
          <Image
            src="/brand/dumplings-ilustracion.webp"
            alt=""
            width={280}
            height={151}
            className="w-44 sm:w-56"
          />
        </div>

        <ul className="mt-12 grid gap-10 sm:grid-cols-3 sm:gap-8">
          {productos.map((p) => (
            <li key={p.id} className="text-center sm:text-left">
              {p.image && (
                <div className="relative mb-5 aspect-[4/3] overflow-hidden rounded-blob">
                  <Image src={p.image} alt={p.name} fill sizes="(min-width: 640px) 33vw, 100vw" className="object-cover" />
                </div>
              )}
              <h3 className="border-b-2 border-dashed border-brand-blush pb-3 font-display text-3xl font-bold text-brand-berryText">
                {p.name}
              </h3>
              <p className="mt-4 text-lg leading-relaxed text-brand-cocoaMuted">{p.description}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
