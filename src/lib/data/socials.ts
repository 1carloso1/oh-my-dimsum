import type { SocialLink } from "@/types";
import {
  buildWhatsAppLink,
  formatPhone,
  getWhatsAppNumber,
  isPlaceholderNumber,
} from "@/lib/services/whatsappLink";

// Canales elegidos por el cliente: WhatsApp, Facebook y Google Maps.
// href vacío = pendiente → el canal no se muestra como enlace hasta tener la URL real.
export const socials: SocialLink[] = [
  {
    kind: "whatsapp",
    label: "WhatsApp",
    handle: isPlaceholderNumber()
      ? "[PENDIENTE: configurar NEXT_PUBLIC_WHATSAPP_NUMBER]"
      : formatPhone(getWhatsAppNumber()),
    href: buildWhatsAppLink(),
  },
  {
    kind: "facebook",
    label: "Facebook",
    handle: "[PENDIENTE: nombre de la página]",
    href: "",
  },
  {
    kind: "maps",
    label: "Google Maps",
    handle: "Zacatecas, Zac.",
    href: "",
  },
];

/** URL de "insertar mapa" de Google Maps (Compartir → Insertar un mapa). Vacía = no se muestra. */
export const mapsEmbedUrl = "";
