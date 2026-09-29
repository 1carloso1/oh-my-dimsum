/** Datos generales del negocio y de la página. */
export interface SiteConfig {
  name: string;
  slogan: string;
  city: string;
  description: string;
  url: string;
  /** Mostrar la sección de testimonios (solo con testimonios reales aprobados, ver A7). */
  showTestimonials: boolean;
}

export interface NavLink {
  label: string;
  href: string;
}

export interface HeroData {
  title: string;
  intro: string;
  ctaLabel: string;
  secondaryLabel: string;
  secondaryHref: string;
}

/** Producto destacado en la sección "Lo que preparamos". */
export interface Producto {
  id: string;
  name: string;
  description: string;
  /** Ruta en /public. Opcional hasta recibir las fotos del cliente. */
  image?: string;
}

export interface MenuItem {
  id: string;
  name: string;
  /** Precio en MXN. */
  price: number;
}

export type MenuTone = "blush" | "coral" | "cream" | "outline";

export interface MenuCategory {
  id: string;
  title: string;
  tone: MenuTone;
  items: MenuItem[];
}

export interface OrderLine {
  item: MenuItem;
  quantity: number;
}

export interface PasoProceso {
  title: string;
  description: string;
}

export interface Testimonio {
  quote: string;
  author: string;
  detail?: string;
}

export interface FAQ {
  question: string;
  answer: string;
}

export type SocialKind = "whatsapp" | "facebook" | "maps";

export interface SocialLink {
  kind: SocialKind;
  label: string;
  /** Texto visible (ej. número o nombre de página). */
  handle: string;
  /** URL. Vacía = pendiente; el enlace no se muestra hasta tenerla. */
  href: string;
}
