import { proceso, procesoFoto, procesoFotoEtiqueta, procesoIntro } from "@/lib/data/process";
import { ProcesoConFoto } from "./ProcesoConFoto";
import { SectionHeading } from "@/components/ui/SectionHeading";

const circle =
  "grid h-16 w-16 shrink-0 place-items-center rounded-full bg-brand-rose font-display text-3xl font-bold text-white ring-[6px] ring-brand-blush ring-offset-4 ring-offset-brand-bg";

export function ProcesoSection() {
  return (
    <section id="proceso" className="overflow-x-clip bg-brand-bg py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <SectionHeading title="Cómo lo hacemos">{procesoIntro}</SectionHeading>

        {procesoFoto ? (
          // Con foto: la foto a un lado y los pasos como línea de tiempo vertical (en celular, foto arriba)
          <ProcesoConFoto foto={procesoFoto} etiqueta={procesoFotoEtiqueta} pasos={proceso} />
        ) : (
          <ol className="relative mt-14 grid gap-12 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
            {/* Línea punteada que une los pasos en escritorio */}
            <span
              aria-hidden="true"
              className="absolute left-[12.5%] right-[12.5%] top-8 hidden border-t-[3px] border-dashed border-brand-blush lg:block"
            />
            {proceso.map((paso, i) => (
              <li key={paso.title} className="relative text-center">
                <span className={`mx-auto ${circle}`}>{i + 1}</span>
                <h3 className="mt-6 font-display text-2xl font-bold text-brand-cocoa">{paso.title}</h3>
                <p className="mx-auto mt-2 max-w-xs text-lg leading-relaxed text-brand-cocoaMuted">{paso.description}</p>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
