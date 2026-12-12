import type { FAQ } from "@/types";
import { entregas } from "@/lib/data/schedule";
import { entregasParaFaqConHoras, noTimes, type DeliveryTimes } from "@/lib/deliveryTimes";

// Preguntas reales que entregó el cliente. Las respuestas con [PENDIENTE] requieren su información.
export function buildFaqs(times: DeliveryTimes = noTimes): FAQ[] {
  return [
  {
    question: "¿Cuál es el menú?",
    answer:
      "Lo tienes completo aquí mismo, en la sección Menú, con todos los precios. Puedes armar tu pedido ahí y enviárnoslo por WhatsApp.",
  },
  {
    question: "¿De qué están rellenos?",
    answer: "Contamos con 2 tipos de relleno: \n1. Rica carne de trozo de cerdo con verduras, sazonada con la salsa especial de la casa.\n 2. Ricas verduras sazonadas con la salsa especial de la casa.",
  },
  {
    question: "¿Qué tienen de diferente?",
    answer:
      "Todo se hace de manera artesanal y al momento: masas y rellenos desde cero con ingredientes frescos, y cada gyoza y dumpling doblado a mano.",
  },
  {
    question: "¿Dónde te ubicas?",
    answer: "Estamos ubicados en Col. Rinconada de la Isabelica, Zacatecas, Zac. para colectas personales.",
  },
  {
    question: "¿Dónde realizas entregas?",
        answer: `Hacemos entregas en puntos específicos.\n${entregasParaFaqConHoras(entregas, times)}`,
  },
];
}

/** Las preguntas con el horario general de las entregas (sin horas por punto). */
export const faqs: FAQ[] = buildFaqs();
