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
  /**
   * Guardar cada pedido de la web en la base de datos (Supabase) y mostrarle al cliente su folio antes de abrir WhatsApp.
   * En false (o si el servidor no lo logra) el pedido se envía directo por WhatsApp, como antes.
   */
  registrarPedidos: boolean;
}

export interface NavLink {
  label: string;
  href: string;
}

/** Una versión de la imagen del hero. Ancho y alto reales de la foto (si no coinciden, se ve deforme). */
export interface HeroImage {
  /** Ruta en /public. */
  src: string;
  width: number;
  height: number;
}

export interface HeroData {
  title: string;
  intro: string;
  ctaLabel: string;
  secondaryLabel: string;
  secondaryHref: string;
  /** Foto de portada: horizontal para escritorio/tablet y vertical para celular. */
  image: {
    alt: string;
    escritorio: HeroImage;
    movil: HeroImage;
  };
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
  /**
   * Qué parte de la foto se queda visible cuando se recorta al marco (CSS object-position),
   * ej. "center top" o "50% 30%". Por defecto "center".
   */
  position?: string;
}

/** Puntos de entrega de una ciudad. */
export interface ZonaEntrega {
  /** Ej. "Guadalupe, Zac." */
  city: string;
  places: string[];
}

/** Horario de entrega y las ciudades/puntos donde aplica. Para agregar más, sumar otra entrada en lib/data/schedule.ts. */
export interface Entrega {
  /** Texto de los días, ej. "jueves y sábados". Se genera solo a partir de `weekdays` (lib/data/schedule.ts). */
  days: string;
  /** Días de la semana en que aplica (0 = domingo … 6 = sábado). De aquí salen el texto y las fechas que se ofrecen al pedir. */
  weekdays: number[];
  /** Ej. "3 a 5 pm". */
  hours: string;
  zones: ZonaEntrega[];
}

export interface MenuItem {
  id: string;
  name: string;
  /** Precio en MXN. */
  price: number;
  /**
   * Piezas de gyoza/dumpling que lleva el producto. Si existe, al agregarlo el cliente reparte
   * cuántas piezas quiere de cada tipo (lib/data/pieceTypes.ts). Sin este campo (rollos, extras,
   * congelados) el producto se agrega directo.
   */
  pieces?: number;
  /** Una línea bajo el nombre (opcional): qué es o qué lleva. */
  description?: string;
}

/** Tipo de pieza entre las que el cliente reparte un producto (ej. dumpling o gyoza). */
export interface PieceType {
  id: string;
  /** Para "1 dumpling". */
  singular: string;
  /** Para "3 dumplings". */
  plural: string;
  /** Nombre en el selector. */
  label: string;
}

/** Reparto de piezas por tipo, ej. { dumpling: 3, gyoza: 3 }. */
export type PieceSplit = Record<string, number>;

export type MenuTone = "blush" | "coral" | "cream" | "outline" | "ice";

export interface MenuCategory {
  id: string;
  title: string;
  tone: MenuTone;
  /** Texto bajo el título del recuadro (opcional): qué lleva o qué incluye todo lo de la categoría. */
  description?: string;
  items: MenuItem[];
}

/** Hoja (pestaña) del menú: agrupa categorías de lib/data/menu.ts. Ver lib/data/menuSheets.ts. */
export interface MenuSheet {
  id: string;
  /** Texto corto de la pestaña. */
  label: string;
  /** Ids de las categorías de menu.ts que se muestran en esta hoja, en orden. */
  categoryIds: string[];
  /** Fotos de la hoja (carrusel). Sin fotos se muestra la mascota. */
  photos?: FotoProducto[];
}


export interface OrderLine {
  /** Identifica la línea: el id del producto, más el reparto si lo tiene (dos repartos distintos son líneas distintas). */
  key: string;
  item: MenuItem;
  quantity: number;
  /** Reparto de piezas elegido (solo productos con `pieces`). */
  split?: PieceSplit;
  /**
   * Relleno POR TIPO de pieza (solo si hay 2 o más rellenos visibles): llaves «tipo|id del relleno»,
   * ej. { "dumpling|puerco": 3, "gyoza|res": 3 }. Siempre suma lo mismo que `split` en cada tipo.
   */
  fillings?: PieceSplit;
}

/** Punto fijo de entrega (sale de lib/data/schedule.ts). */
export interface DeliveryPoint {
  id: string;
  /** Ej. "Sam's Club". */
  label: string;
  /** Ej. "Guadalupe, Zac.". */
  city: string;
  /** Días en que se entrega aquí (0 = domingo … 6 = sábado). Heredado del horario al que pertenece. */
  weekdays: number[];
  /** Horario de entrega, ej. "3 a 5 pm". Heredado del horario al que pertenece. */
  hours: string;
}

export type PaymentMethod = "efectivo" | "transferencia";

/** Datos que el cliente escribe o elige en el resumen del pedido. */
export interface OrderDetails {
  name: string;
  /** Fecha de entrega elegida, "AAAA-MM-DD" (hora local). */
  dayKey: string;
  /** Id de un punto de `deliveryPoints`, o "otro" (otra ubicación). Vacío = sin elegir. */
  pointId: string;
  /** Dónde entregar cuando `pointId` es "otro". */
  otherPlace: string;
  payment: PaymentMethod | "";
  /** Comentarios libres (opcional). */
  note: string;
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
  /** Opcional: permite enlazar la pregunta (#faq-<id>); al abrir ese enlace la pregunta se despliega sola. */
  id?: string;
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
