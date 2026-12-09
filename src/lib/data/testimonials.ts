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
      "Muy ricos. Le pusimos salsa de soya y le dio muy buen sabor. Gracias!!",
    author: "Carlos O.",
    detail: "Paquete de 12 piezas y 3 rollos",
    foto: {
      src: "/productos/reseñas/reseña-1.webp",
      alt: "",
      width: 1000, 
      height: 1000,
    },
    esEjemplo: false,
  },
  {
    quote:
      "El sabor de las gyozas y dumplings explotan en tu boca y se nota que todo lo preparan al momento. Mi entrega fue en Sam's Club y todo llegó en su punto.",
    author: "Erick",
    detail: "Dumplings y gyozas",
    foto: {
      src: "/productos/reseñas/reseña-2.webp",
      alt: "",
      width: 1000,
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
      src: "/productos/reseñas/reseña-3.webp",
      alt: "",
      width: 1000,
      height: 1000,
    },
    esEjemplo: false,
  },
    {
    quote:
      "Las gyozas son deliciosas, la base crujiente y el relleno jugoso le dan un sabor único.",
    author: "Roberto Castañeda",
    detail: "Paquete de gyozas",
    foto: {
      src: "/productos/reseñas/reseña-4.webp",
      alt: "",
      width: 1000,
      height: 1000,
    },
    esEjemplo: false,
  },
  {
    quote:
      "Pedi un paquete de 12 piezas y cada bocado fue una delicia, la entrega fue puntual y el empaque muy bonito. Sin duda volveré a pedir.",
    author: "Norma L.",
    detail: "Paquete de 12 piezas",
    foto: {
      src: "/productos/reseñas/reseña-5.webp",
      alt: "",
      width: 1000,
      height: 1000,
    },
    esEjemplo: false,
  },
];
