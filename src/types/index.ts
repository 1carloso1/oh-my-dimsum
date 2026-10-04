/** Datos generales del negocio y de la página. */
export interface SiteConfig {
  name: string;
  slogan: string;
  city: string;
  description: string;
  url: string;
  /** WhatsApp del negocio en formato internacional, sin "+", espacios ni guiones (ej. 524921234567). */
  whatsappNumber: string;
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

/** Foto de la galería de productos (sin categorías; se muestran en el orden del arreglo). */
export interface FotoProducto {
  src: string;
  alt: string;
  width: number;
  height: number;
}

/** Puntos de entrega de una ciudad. */
export interface ZonaEntrega {
  /** Ej. "Guadalupe, Zac." */
  city: string;
  places: string[];
}

/** Horario de entrega y las ciudades/puntos donde aplica. Para agregar más, sumar otra entrada en lib/data/schedule.ts. */
export interface Entrega {
  /** En minúsculas, ej. "jueves y sábados". */
  days: string;
  /** Ej. "3 a 5 pm". */
  hours: string;
  zones: ZonaEntrega[];
}

export interface MenuItem {
  id: string;
  name: string;
  /** Precio en MXN. */
  price: number;
}

export type MenuTone = "blush" | "coral" | "cream" | "outline" | "ice";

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
  /** Foto que acompaña la reseña (del producto o, con permiso, de quien la escribió). */
  foto?: FotoProducto;
  /** true = reseña de ejemplo (no es de un cliente real). Se muestra con la etiqueta "Ejemplo". */
  esEjemplo?: boolean;
}

export interface FAQ {
  question: string;
  answer: string;
}

export type SocialKind = "whatsapp" | "instagram" | "maps";

export interface SocialLink {
  kind: SocialKind;
  label: string;
  /** Texto visible (ej. número o nombre de página). */
  handle: string;
  /** URL. Vacía = pendiente; el enlace no se muestra hasta tenerla. */
  href: string;
}
