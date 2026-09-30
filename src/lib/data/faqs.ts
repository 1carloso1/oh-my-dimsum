import type { FAQ } from "@/types";
import { entregasParaFaq } from "@/lib/data/schedule";

// Preguntas reales que entregó el cliente. Las respuestas con [PENDIENTE] requieren su información.
export const faqs: FAQ[] = [
  {
    question: "¿Cuál es el menú?",
    answer:
      "Lo tienes completo aquí mismo, en la sección Menú, con todos los precios. Puedes armar tu pedido ahí y enviárnoslo por WhatsApp.",
  },
  {
    question: "¿De qué están rellenos?",
    answer: "[PENDIENTE: rellenos disponibles de dumplings, gyozas y rollitos]",
  },
  {
    question: "¿Qué tienen de diferente?",
    answer:
      "Todo se hace de manera artesanal y al momento: masas y rellenos desde cero con ingredientes frescos, y cada gyoza y dumpling doblado a mano.",
  },
  {
    question: "¿Dónde te ubicas?",
    answer: "Estamos en Zacatecas, Zacatecas. [PENDIENTE: dirección o punto de entrega/recolección]",
  },
  {
    question: "¿Dónde realizas entregas?",
    answer: `Hacemos entregas en puntos específicos. ${entregasParaFaq()}`,
  },
];
