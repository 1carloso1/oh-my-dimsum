import Image from "next/image";
import type { SocialKind } from "@/types";
import { mapsEmbedUrl, socials } from "@/lib/data/socials";
import { site } from "@/lib/data/site";
import { entregaOtra, entregas, entregasLabel } from "@/lib/data/schedule";
import { noTimes, placeGroups, scheduleHours, type DeliveryTimes } from "@/lib/deliveryTimes";
import { buildWhatsAppLink } from "@/lib/services/whatsappLink";
import { capitalize } from "@/lib/utils";
import { ButtonLink } from "@/components/ui/Button";
import { ClockIcon, InstagramIcon, MapPinIcon, WhatsAppIcon } from "@/components/ui/Icons";

const icons: Record<SocialKind, typeof WhatsAppIcon> = {
  whatsapp: WhatsAppIcon,
  instagram: InstagramIcon,
  maps: MapPinIcon,
};

export function ContactoSection({ times = noTimes }: { times?: DeliveryTimes }) {
  return (
    <section id="contacto" className="overflow-hidden bg-brand-blush pt-12 sm:pt-24">
      <div className="mx-auto grid max-w-6xl items-end gap-12 px-5 sm:px-8 lg:grid-cols-2">
        <div className="text-center sm:text-left">
          <h2 className="font-display text-4xl font-bold leading-[1.05] text-brand-cocoa sm:text-6xl">
            ¿Se te antojó?
          </h2>
          <p className="mt-3 text-lg leading-relaxed text-brand-cocoa sm:mt-4 sm:text-xl">
            Escríbenos por WhatsApp y cuéntanos qué quieres pedir.
          </p>
          <ButtonLink href={buildWhatsAppLink()} icon={<WhatsAppIcon className="h-5 w-5" />} className="mt-8">
            Pide por WhatsApp
          </ButtonLink>
          {/* Mascota del menú impreso, apoyada en el borde inferior de la sección */}
          <Image
            src="/brand/mascota-delicioso.webp"
            alt=""
            width={261}
            height={360}
            className="mx-auto mt-10 hidden w-56 sm:mx-0 lg:block"
          />
        </div>

        <div className="mb-20 rounded-blob bg-brand-bg p-6 sm:mb-24 sm:p-8">
          <div className="mb-6 border-b-2 border-dashed border-brand-blush pb-6">
            <h3 className="flex items-center gap-2 font-display text-lg font-bold text-brand-cocoa">
              <ClockIcon className="h-5 w-5 text-brand-berryText" />
              {entregasLabel}
            </h3>
            <ul className="mt-3 space-y-3">
              {entregas.map((e) => (
                <li key={`${e.days}-${e.hours}`}>
                  <span className="block font-display text-xl font-bold text-brand-berryText">
                    {capitalize(e.days)}, {scheduleHours(e, times)}
                  </span>
                  <dl className="mt-2 space-y-2">
                    {e.zones.map((z) => (
                      <div key={z.city}>
                        <dt className="font-display text-base font-bold text-brand-cocoa">{z.city}</dt>
                        <dd className="text-lg text-brand-cocoaMuted">
                          {placeGroups(z.city, z.places, times).map((g) => (
                            <span key={g} className="block">
                              {g}
                            </span>
                          ))}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </li>
              ))}
            </ul>
            {entregaOtra && (
              <p className="mt-3 text-lg text-brand-cocoaMuted">
                <span className="font-display text-base font-bold text-brand-cocoa">{entregaOtra.label}: </span>
                {entregaOtra.detail}
              </p>
            )}
          </div>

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
