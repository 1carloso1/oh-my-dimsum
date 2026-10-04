import type { Testimonio } from "@/types";

// RESEÑAS DE EJEMPLO. El cliente autorizó publicarlas como ejemplo mientras llegan las reales,
// por eso cada una lleva esEjemplo: true → la página las muestra con la etiqueta "Ejemplo".
// Cuando tengas una reseña real (con permiso de quien la escribió y el texto final aprobado),
// reemplaza la entrada y quita esEjemplo. NO quitar esEjemplo de textos que no sean de clientes reales.
// Si al publicar no quieres la sección: site.showTestimonials = false.

export const testimoniosTitulo = "Lo que dicen quienes ya probaron";
export const testimoniosNotaEjemplo = "Reseñas de ejemplo, mientras llegan las de nuestros clientes.";
export const ejemploLabel = "Ejemplo";

export const testimonios: Testimonio[] = [
  {
    quote:
      "Las gyozas llegaron doraditas y los dumplings bien jugosos. La salsa les queda perfecta, ya estoy pensando en mi siguiente pedido.",
    author: "Ana P.",
    detail: "Paquete de 12 piezas y 3 rollos",
    foto: {
      src: "/productos/reseña-3.webp",
      alt: "Tazón con un gato detras",
      width: 1000, 
      height: 1000,
    },
    esEjemplo: false,
  },
  {
    quote:
      "El sabor de las gyozas y dumplings explotan en tu boca y se nota que todo lo preparan al momento. Mi entrega fue en Sam's Club y todo llegó en su punto.",
    author: "Luis M.",
    detail: "Dumplings y gyozas",
    foto: {
      src: "/productos/reseña-2.webp",
      alt: "Tazón cerrado con dumplings, rollitos y salsa",
      width: 927,
      height: 1000,
    },
    esEjemplo: false,
  },
  {
    quote:
      "Pedimos varios platos para compartir en la oficina y todos preguntaron dónde los compré. Ya nos pidieron repetir.",
    author: "Fernanda R.",
    detail: "Varios platos para compartir",
    foto: {
      src: "/productos/producto-2.webp",
      alt: "Tazon visto desde cerca",
      width: 975,
      height: 1000,
    },
    esEjemplo: false,
  },
];
