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
    answer:
      "Nuestros dumplings y gyozas van rellenos de carne de puerco con verduras: calabaza, zanahoria, apio y cebollín, sazonados con la salsa especial de la casa.\nLos rollitos primavera van rellenos de la ensalada de verduras: calabaza, zanahoria, apio, cebolla morada, repollo y poro.",
  },
  {
    question: "¿Cuál es la diferencia entre gyoza y dumpling?",
    answer:
      "Los dos llevan la misma masa; cambian el doblez y la forma de cocinarlos. La gyoza se dora un poco de la base para que quede crujiente y después se termina al vapor. El dumpling va solo al vapor. En los dos, la carne ya viene precocida.",
  },
  {
    id: "alergenos",
    question: "¿Contienen alérgenos?",
    answer:
      "Nuestros platillos contienen gluten (la masa lleva harina de trigo), soya (salsa de soya), ajonjolí y cacahuate (la salsa macha lleva cacahuate). La masa no lleva huevo.\nSi tienes alguna alergia, escríbenos por WhatsApp antes de pedir y revisamos juntos los ingredientes.",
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
