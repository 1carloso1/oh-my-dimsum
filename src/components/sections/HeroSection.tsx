import Image from "next/image";
import { hero, site } from "@/lib/data/site";
import { entregasLabel, entregasResumenLista } from "@/lib/data/schedule";
import { buildWhatsAppLink } from "@/lib/services/whatsappLink";
import { ButtonLink } from "@/components/ui/Button";
import { ClockIcon, MapPinIcon, WhatsAppIcon } from "@/components/ui/Icons";

export function HeroSection() {
  return (
    <section id="inicio" className="relative overflow-hidden bg-brand-cream">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-24 pt-10 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:gap-6 lg:pb-32 lg:pt-16">
        {/* Logo como vaporera: anillos concéntricos (como en el logo) + vapor */}
        <div className="relative mx-auto aspect-square w-[min(78vw,300px)] sm:w-[360px] lg:order-2 lg:w-[480px]">
          <div
            aria-hidden="true"
            className="absolute -inset-[18%] rounded-full [background:repeating-radial-gradient(circle,transparent_0_26px,rgba(221,87,97,0.16)_26px_28px)] [mask-image:radial-gradient(circle,black_45%,transparent_72%)]"
          />
          <div aria-hidden="true" className="absolute -top-8 left-1/2 flex -translate-x-1/2 gap-6">
            {[0, 0.9, 1.7].map((delay) => (
              <span
                key={delay}
                style={{ animationDelay: `${delay}s` }}
                className="block h-10 w-3 rounded-full bg-white/80 opacity-0 blur-[3px] motion-safe:animate-steam"
              />
            ))}
          </div>
          <Image
            src="/brand/logo-oh-my-dimsum.webp"
            alt={`Logo de ${site.name}: dos dumplings sonrientes con palillos`}
            fill
            priority
            sizes="(min-width: 1024px) 480px, (min-width: 640px) 360px, 78vw"
            className="relative object-contain drop-shadow-[0_14px_0_rgba(221,87,97,0.18)]"
          />
        </div>

        <div className="text-center lg:order-1 lg:text-left">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-white/70 px-3 py-1 text-base font-semibold text-brand-cocoaMuted">
            <MapPinIcon className="h-4 w-4 text-brand-berryText" />
            {site.city}
          </p>
          <h1 className="mt-5 font-display text-5xl font-bold leading-[0.98] tracking-tight text-brand-cocoa sm:text-6xl lg:text-7xl">
            {hero.title}
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-xl leading-relaxed text-brand-cocoaMuted lg:mx-0">{hero.intro}</p>
          <div className="mt-8 flex flex-col items-center gap-4 sm:flex-row sm:justify-center lg:justify-start">
            <ButtonLink href={buildWhatsAppLink()} icon={<WhatsAppIcon className="h-5 w-5" />}>
              {hero.ctaLabel}
            </ButtonLink>
            <a
              href={hero.secondaryHref}
              className="font-display text-lg font-semibold text-brand-berryText underline decoration-2 underline-offset-4 hover:decoration-brand-rose focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa"
            >
              {hero.secondaryLabel}
            </a>
          </div>
          <p className="mt-6 text-balance text-center text-lg text-brand-cocoaMuted lg:text-left">
            <ClockIcon className="mr-2 inline-block h-5 w-5 -translate-y-px align-middle text-brand-berryText" />
            <span className="font-semibold text-brand-cocoa">{entregasLabel}</span>{" "}
            {entregasResumenLista().map((resumen, i, todos) => (
              <span key={resumen}>
                {resumen}
                {i < todos.length - 1 && " · "}
              </span>
            ))}
          </p>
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
