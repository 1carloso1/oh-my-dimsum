import Image from "next/image";
import type { SocialKind } from "@/types";
import { mapsEmbedUrl, socials } from "@/lib/data/socials";
import { site } from "@/lib/data/site";
import { buildWhatsAppLink } from "@/lib/services/whatsappLink";
import { ButtonLink } from "@/components/ui/Button";
import { FacebookIcon, MapPinIcon, WhatsAppIcon } from "@/components/ui/Icons";

const icons: Record<SocialKind, typeof WhatsAppIcon> = {
  whatsapp: WhatsAppIcon,
  facebook: FacebookIcon,
  maps: MapPinIcon,
};

export function ContactoSection() {
  return (
    <section id="contacto" className="overflow-hidden bg-brand-blush pt-20 sm:pt-24">
      <div className="mx-auto grid max-w-6xl items-end gap-12 px-5 sm:px-8 lg:grid-cols-2">
        <div className="text-center sm:text-left">
          <h2 className="font-display text-5xl font-bold leading-[1.02] text-brand-cocoa sm:text-6xl">
            ¿Se te antojó?
          </h2>
          <p className="mt-4 text-xl leading-relaxed text-brand-cocoa">
            Escríbenos por WhatsApp y cuéntanos qué quieres pedir.
          </p>
          <ButtonLink href={buildWhatsAppLink()} icon={<WhatsAppIcon className="h-5 w-5" />} className="mt-8">
            Pide por WhatsApp
          </ButtonLink>
          {/* Mascota del menú impreso, apoyada en el borde inferior de la sección */}
          <Image
            src="/brand/mascota-delicioso.webp"
            alt=""
            width={293}
            height={366}
            className="mx-auto mt-10 hidden w-56 sm:mx-0 lg:block"
          />
        </div>

        <div className="mb-20 rounded-blob bg-brand-bg p-6 sm:mb-24 sm:p-8">
          <ul className="space-y-5">
            {socials.map((s) => {
              const Icon = icons[s.kind];
              const content = (
                <>
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-brand-rose text-white">
                    <Icon className="h-6 w-6" />
                  </span>
                  <span>
                    <span className="block font-display text-lg font-bold text-brand-cocoa">{s.label}</span>
                    <span className="block text-base text-brand-cocoaMuted">{s.handle}</span>
                  </span>
                </>
              );
              return (
                <li key={s.kind}>
                  {s.href ? (
                    <a
                      href={s.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-4 rounded-2xl p-1 transition-colors duration-150 hover:bg-brand-cream focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-brand-cocoa"
                    >
                      {content}
                    </a>
                  ) : (
                    <div className="flex items-center gap-4 p-1">{content}</div>
                  )}
                </li>
              );
            })}
          </ul>

          {mapsEmbedUrl && (
            <iframe
              src={mapsEmbedUrl}
              title={`Ubicación de ${site.name} en Google Maps`}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="mt-6 aspect-[4/3] w-full rounded-2xl border-0"
            />
          )}
        </div>
      </div>
    </section>
  );
}
