import type { SocialLink } from "@/types";
import { buildWhatsAppLink, formatPhone, getWhatsAppNumber } from "@/lib/services/whatsappLink";

// Canales elegidos por el cliente: WhatsApp, Instagram y Google Maps.
// href vacío = pendiente → el canal no se muestra como enlace hasta tener la URL real.
export const socials: SocialLink[] = [
  {
    kind: "whatsapp",
    label: "WhatsApp",
    handle: formatPhone(getWhatsAppNumber()),
    href: buildWhatsAppLink(),
  },
  {
    kind: "instagram",
    label: "Instagram",
    handle: "@el_bazar_de_lizzy_",
    href: "https://www.instagram.com/el_bazar_de_lizzy_/",
  },
  {
    kind: "maps",
    label: "Ubicación",
    handle: "Col. Rinconada de la Isabelica, Zacatecas, Zac.",
    href: "",
  },
];

/** URL de "insertar mapa" de Google Maps (Compartir → Insertar un mapa). Vacía = no se muestra. */
export const mapsEmbedUrl = "";
