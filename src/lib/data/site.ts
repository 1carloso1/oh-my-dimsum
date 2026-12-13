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
    url: "https://oh-my-dimsum.vercel.app",
  whatsappNumber: "524922007299",
  showTestimonials: true,
  registrarPedidos: true,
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
  // Para cambiar la foto de portada: sustituye los archivos de public/brand (o cambia la ruta aquí)
  // y pon el ancho y alto reales. La horizontal deja libre el lado izquierdo (ahí va el texto);
  // la vertical deja libre la parte de abajo.
  image: {
    alt: "Caja de gyozas recién hechas con el sello de Oh My Dimsum, junto a salsa, ensalada y palillos",
    escritorio: { src: "/brand/hero-escritorio.webp", width: 1344, height: 756 },
    movil: { src: "/brand/hero-movil.webp", width: 895, height: 1120 },
  },
};
