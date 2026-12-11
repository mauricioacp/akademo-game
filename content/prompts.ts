import type { PromptId } from "../src/game/types";

export interface PromptDef {
  id: PromptId;
  title: string;
  chapterLabel: string;
  question: string;
  placeholder?: string;
  smallPrint?: string;
  chips?: string[];
  maxChips?: number;
  allowFreeText: boolean;
  secondaryQuestion?: string;
  secondaryChips?: string[];
  secondaryPlaceholder?: string;
  tertiaryQuestion?: string;
  tertiaryPlaceholder?: string;
  rotatingExamples?: string[];
  mode: "standard" | "enfado_triple" | "valores_r3" | "if_then";
}

export const PROMPTS: Record<PromptId, PromptDef> = {
  r0_partida: {
    id: "r0_partida",
    title: "Punto de partida",
    chapterLabel: "Prólogo · La verja",
    question: "¿Desde dónde empiezas hoy?",
    placeholder: "Escribe una frase corta, o elige una de abajo.",
    chips: [
      "Con muchas preguntas",
      "Con cansancio de hacer lo que se espera de mí",
      "Con ganas, y con miedo",
      "No lo sé, vengo a ver",
    ],
    maxChips: 1,
    allowFreeText: true,
    mode: "standard",
  },
  r1_cuando_nadie: {
    id: "r1_cuando_nadie",
    title: "Cuando nadie mira",
    chapterLabel: "Cap. 1 · El Teatro de Setos",
    question: "Cuando nadie te mira, ¿qué haces que no harías delante de otros?",
    placeholder: "Algo pequeño vale: cantar en la ducha, hablar a solas, no hacer nada.",
    allowFreeText: true,
    mode: "standard",
  },
  r2_enfado: {
    id: "r2_enfado",
    title: "Debajo del enfado",
    chapterLabel: "Cap. 2 · El Zarzal",
    question: "Piensa en algo que te enfadó hace poco. Debajo del enfado, ¿qué más había?",
    chips: [
      "tristeza",
      "miedo",
      "vergüenza",
      "impotencia",
      "cansancio",
      "decepción",
      "celos",
      "soledad",
      "no lo sé",
    ],
    maxChips: 2,
    allowFreeText: false,
    secondaryQuestion: "¿Y qué necesitabas en ese momento?",
    secondaryChips: [
      "que me escucharan",
      "descanso",
      "respeto",
      "que me tuvieran en cuenta",
      "tiempo",
      "ayuda",
    ],
    secondaryPlaceholder: "Otra necesidad (opcional)...",
    tertiaryQuestion: "De todo eso, ¿qué parte sí está en tus manos?",
    tertiaryPlaceholder: "No todo depende de ti. Algo, quizá sí.",
    mode: "enfado_triple",
  },
  r3_valores: {
    id: "r3_valores",
    title: "Elegir dónde poner luz",
    chapterLabel: "Cap. 3 · El Huerto de las Lámparas",
    question: "Elige uno de tus tres valores. ¿Cuándo fue la última vez que viviste de acuerdo con él?",
    placeholder: "Un momento concreto, aunque durara cinco minutos.",
    allowFreeText: true,
    secondaryQuestion: "¿A qué podrías decir que no esta semana para dejarle sitio?",
    secondaryPlaceholder: "Un «no» pequeño también cuenta.",
    mode: "valores_r3",
  },
  r4_historia: {
    id: "r4_historia",
    title: "La sexta piedra",
    chapterLabel: "Cap. 4 · El Río al Revés",
    question:
      "Piensa en un momento difícil de tu historia. No tiene que haber sido bueno. ¿Hay algo que hoy tienes gracias a él?",
    placeholder: "Tu frase quedará grabada en la sexta piedra.",
    smallPrint: "Si la respuesta es «nada», también vale. A veces lo difícil solo fue difícil.",
    allowFreeText: true,
    mode: "standard",
  },
  r5a_talento: {
    id: "r5a_talento",
    title: "Lo que escondiste en la sombra",
    chapterLabel: "Cap. 5 · El Estanque de la Sombra",
    question: "¿Qué te dicen que haces bien y tú le quitas importancia?",
    placeholder: "Otra cosa que te cueste reconocer...",
    chips: [
      "escuchar",
      "hacer reír",
      "organizar",
      "explicar cosas",
      "crear con las manos",
      "cuidar",
      "tranquilizar a otros",
    ],
    maxChips: 1,
    allowFreeText: true,
    mode: "standard",
  },
  r5b_autocompasion: {
    id: "r5b_autocompasion",
    title: "Hablarle a tu sombra",
    chapterLabel: "Cap. 5 · El Puente de Sombra",
    question:
      "Escríbele dos líneas a esa parte de ti. Como se las escribirías a alguien a quien quieres.",
    placeholder: "Sin arreglar nada. Solo hablarle bonito.",
    allowFreeText: true,
    mode: "standard",
  },
  r6a_nota: {
    id: "r6a_nota",
    title: "Para quien venga detrás",
    chapterLabel: "Final · La Charca al alba",
    question:
      "Has encontrado notas de gente que pasó antes por aquí. Deja tú una para quien venga después.",
    placeholder: "Lo que te habría gustado leer al entrar por la verja.",
    allowFreeText: true,
    mode: "standard",
  },
  r6b_un_paso: {
    id: "r6b_un_paso",
    title: "Un paso pequeño",
    chapterLabel: "Final · Un nuevo punto de partida",
    question: "Elige algo pequeño de esta noche que quieras llevarte.",
    placeholder: "una situación concreta (ej.: note que voy a decir «sí» sin pensarlo)",
    secondaryPlaceholder: "una acción pequeña (ej.: decir «déjame que lo mire»)",
    allowFreeText: true,
    rotatingExamples: [
      "Cuando note que voy a decir «sí» sin pensarlo → voy a decir «déjame que lo mire».",
      "Cuando me enfade con mi madre → voy a respirar tres veces antes de contestar.",
      "Cuando me descubra poniendo una máscara → voy a preguntarme qué necesito de verdad.",
    ],
    mode: "if_then",
  },
};

export const PROMPT_ORDER: readonly PromptId[] = [
  "r0_partida",
  "r1_cuando_nadie",
  "r2_enfado",
  "r3_valores",
  "r4_historia",
  "r5a_talento",
  "r5b_autocompasion",
  "r6a_nota",
  "r6b_un_paso",
];
