import type { HeroData, NavLink, SiteConfig } from "@/types";

/**
 * Marcador de contenido faltante: cualquier texto con "[PENDIENTE" debe
 * reemplazarse con información real del cliente antes de publicar.
 * Búsqueda rápida: grep -rn "PENDIENTE" src/lib/data
 */
export const site: SiteConfig = {
  name: "Oh My Dimsum!",
  slogan: "Bocaditos de felicidad",
  city: "Zacatecas, Zac.",
  description:
    "Dumplings, gyozas y rollitos primavera hechos de manera artesanal y al momento en Zacatecas. Arma tu pedido y envíalo por WhatsApp.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://oh-my-dimsum.vercel.app",
  // El cliente pidió la sección con ejemplos; los testimonios reales siguen pendientes.
  // Antes de publicar: dejar en true SOLO con testimonios reales aprobados (A7), o poner false.
  showTestimonials: true,
};

export const navLinks: NavLink[] = [
  { label: "Menú", href: "#menu" },
  { label: "Cómo lo hacemos", href: "#proceso" },
  { label: "Preguntas", href: "#preguntas" },
  { label: "Contacto", href: "#contacto" },
];

export const hero: HeroData = {
  title: "Dumplings y gyozas hechos a mano, al momento.",
  intro:
    "Dim sum es como un abrazo al corazón: pequeños bocados llenos de cariño que invitan a compartir risas y momentos inolvidables alrededor de la mesa.",
  ctaLabel: "Pide por WhatsApp",
  secondaryLabel: "Ver el menú",
  secondaryHref: "#menu",
};
