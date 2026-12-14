import { getImageProps } from "next/image";
import { hero, site } from "@/lib/data/site";
import { entregas, entregasLabel } from "@/lib/data/schedule";
import { noTimes, resumenConHoras, type DeliveryTimes } from "@/lib/deliveryTimes";
import { HERO_CTA_ID } from "@/lib/heroCta";
import { buildWhatsAppLink } from "@/lib/services/whatsappLink";
import { ButtonLink } from "@/components/ui/Button";
import { ClockIcon, MapPinIcon, WhatsAppIcon } from "@/components/ui/Icons";

export function HeroSection({ times = noTimes }: { times?: DeliveryTimes }) {
  // Dos fotos: la vertical (celular) y la horizontal (tablet y escritorio). Con <picture> el navegador
  // descarga solo la que va a mostrar.
  const { image } = hero;
  const { props: horizontal } = getImageProps({
    ...image.escritorio,
    alt: image.alt,
    preload: true,
    sizes: "(min-width: 1024px) 62vw, 100vw",
  });
  const { props: vertical } = getImageProps({
    ...image.movil,
    alt: image.alt,
    preload: true,
    sizes: "100vw",
  });

  return (
    <section id="inicio" className="relative overflow-hidden bg-brand-cream">
      <div className="relative mx-auto max-w-[1440px]">
        {/* Foto de portada.
            Celular: arriba del texto, con fundido hacia abajo. Tablet: arriba, centrada y con los bordes difuminados.
            Escritorio ancho (≥1280 px): a la derecha, y el texto ocupa el espacio vacío de la foto. */}
        <div className="relative sm:mx-auto sm:max-w-3xl xl:absolute xl:inset-y-0 xl:right-0 xl:mx-0 xl:flex xl:w-[62%] xl:max-w-none xl:items-center">
          <div className="relative w-full xl:h-[min(100%,620px)]">
            <picture className="block h-full">
              <source media="(min-width: 640px)" srcSet={horizontal.srcSet} sizes={horizontal.sizes} />
              {/* eslint-disable-next-line @next/next/no-img-element -- <picture> con dos fotos: Next la optimiza vía getImageProps */}
              <img
                {...vertical}
              loading="eager"
              fetchPriority="high"
                className="block h-[min(104vw,440px)] w-full object-cover object-top sm:aspect-[2/1] sm:h-auto sm:object-[center_30%] xl:aspect-auto xl:h-full xl:object-right"
              />
            </picture>
            {/* Fundidos al color del fondo para que la foto no se vea como un recuadro */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-brand-cream to-transparent sm:h-24 xl:h-10"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 hidden h-8 bg-gradient-to-b from-brand-cream to-transparent sm:block"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 hidden w-14 bg-gradient-to-r from-brand-cream via-brand-cream/50 to-transparent sm:block sm:w-[38%] xl:w-[22%]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 hidden w-14 bg-gradient-to-l from-brand-cream to-transparent sm:block xl:hidden min-[1441px]:block min-[1441px]:w-24"
            />
          </div>
        </div>

        <div className="relative mx-auto -mt-8 max-w-6xl px-5 pb-12 sm:-mt-10 sm:px-8 sm:pb-24 xl:mt-0 xl:pb-32 xl:pt-16">
          <div className="text-center xl:max-w-[34rem] xl:text-left">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-white/70 px-3 py-1 text-base font-semibold text-brand-cocoaMuted">
              <MapPinIcon className="h-4 w-4 text-brand-berryText" />
              {site.city}
            </p>
            <h1 className="mt-4 font-display text-4xl font-bold leading-[1] tracking-tight text-brand-cocoa sm:mt-5 sm:text-6xl lg:text-7xl">
              {hero.title}
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-lg leading-relaxed sm:mt-6 sm:text-xl text-brand-cocoaMuted xl:mx-0">{hero.intro}</p>
            <div className="mt-6 flex flex-col items-center gap-3 sm:mt-8 sm:gap-4 sm:flex-row sm:justify-center xl:justify-start">
              <ButtonLink id={HERO_CTA_ID} href={buildWhatsAppLink()} icon={<WhatsAppIcon className="h-5 w-5" />}>
                {hero.ctaLabel}
              </ButtonLink>
              <a
                href={hero.secondaryHref}
                className="font-display text-base font-semibold text-brand-berryText underline sm:text-lg decoration-2 underline-offset-4 hover:decoration-brand-rose focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa"
              >
                {hero.secondaryLabel}
              </a>
            </div>
            <p className="mt-4 text-balance text-center text-base text-brand-cocoaMuted sm:mt-6 sm:text-lg xl:text-left">
              <ClockIcon className="mr-2 inline-block h-5 w-5 -translate-y-px align-middle text-brand-berryText" />
              <span className="font-semibold text-brand-cocoa">{entregasLabel}</span>{" "}
              {resumenConHoras(entregas, times).map((resumen, i, todos) => (
                <span key={resumen}>
                  {resumen}
                  {i < todos.length - 1 && " · "}
                </span>
              ))}
            </p>
          </div>
        </div>
      </div>

      {/* Borde inferior plisado, como el doblez de un dumpling */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1200 40"
        preserveAspectRatio="none"
        className="absolute inset-x-0 bottom-0 h-6 w-full fill-brand-bg sm:h-8"
      >
        <path d="M0 40V20 Q25 0 50 20 T100 20 T150 20 T200 20 T250 20 T300 20 T350 20 T400 20 T450 20 T500 20 T550 20 T600 20 T650 20 T700 20 T750 20 T800 20 T850 20 T900 20 T950 20 T1000 20 T1050 20 T1100 20 T1150 20 T1200 20 V40Z" />
      </svg>
    </section>
  );
}
