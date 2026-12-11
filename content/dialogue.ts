import { MASK_OPTIONS } from "./masks";
import { didDaniReadPoem, getPeerFinaleLine, resolveMaruSeedChoice } from "../src/game/accompany";
import { hasWrittenAnswer, summarizeAnswer } from "../src/game/echo";
import { countMiddleChaptersDone, hasAllNotas } from "../src/game/state";
import type { AccompanyTag, DialogueStep, GameState, PromptId } from "../src/game/types";

export interface ScriptCallbacks {
  openPrompt: (id: PromptId) => Promise<void>;
  openCardSort: () => Promise<void>;
  openMaskPicker: (pedestalIndex: number) => Promise<void>;
  showRecuerdo: (id: string, caption?: string, extra?: string) => Promise<void>;
  playSfx: (id: string) => void;
  setAccompany: (peer: "dani" | "joel" | "ainhoa" | "maru" | "vera", tag: AccompanyTag) => void;
  triggerBrambleShout: (shoutNum: number) => void;
  triggerAinhoaRunScene: () => Promise<void>;
  stopRioFlow: () => void;
  growSombraFog: () => void;
  onChapterComplete: (chapter: "c1" | "c2" | "c3" | "c4" | "c5") => Promise<void>;
  openSharePicker: () => Promise<PromptId | "none">;
  finishEpilogue: () => void;
  save: () => void;
}

export function buildPrologueGateScript(state: GameState, cb: ScriptCallbacks): DialogueStep[] {
  return [
    {
      type: "line",
      line: {
        speaker: "vera",
        expr: 1,
        text: "Ah, eres tú. Te estaba esperando, pero sin prisa.",
      },
    },
    {
      type: "line",
      line: {
        speaker: "vera",
        expr: 0,
        text: "Me llamo Vera. Esta noche camino contigo. No vengo a enseñarte el camino: tampoco me lo sé. Lo vamos sabiendo andando.",
      },
    },
    {
      type: "choice",
      choices: [
        {
          label: "«¿Qué es este sitio?»",
          next: [
            {
              type: "line",
              line: {
                speaker: "vera",
                expr: 0,
                text: "Un jardín muy viejo. Dicen que en uno parecido alguien juntó a gente joven para que aprendiera a hacerse preguntas.",
              },
            },
            {
              type: "line",
              line: {
                speaker: "vera",
                expr: 1,
                text: "Este está un poco descuidado. Pasa en las mejores familias.",
              },
            },
          ],
        },
        {
          label: "«¿Y si me pierdo?»",
          next: [
            {
              type: "line",
              line: {
                speaker: "vera",
                expr: 1,
                text: "Entonces nos perdemos dos. Es menos aburrido.",
              },
            },
          ],
        },
        {
          label: "[Asentir sin decir nada]",
          next: [
            {
              type: "line",
              line: {
                speaker: "vera",
                expr: 1,
                text: "También es una forma de empezar.",
              },
            },
          ],
        },
      ],
    },
    {
      type: "line",
      line: {
        speaker: "vera",
        expr: 0,
        text: "Antes de entrar, una cosa. Te voy a hacer preguntas. Ninguna tiene respuesta buena y ninguna es obligatoria.",
      },
    },
    {
      type: "line",
      line: {
        speaker: "vera",
        expr: 1,
        text: "Lo que escribas se queda en tu cuaderno. Yo no lo leo.",
      },
    },
    {
      type: "action",
      run: async () => {
        await cb.openPrompt("r0_partida");
        state.progress.prologueDone = true;
        cb.save();
      },
    },
    {
      type: "line",
      line: {
        speaker: "vera",
        expr: 0,
        text: "Pasa, {nombre}. Si mantienes pulsado Espacio un segundo, puedes respirar conmigo.",
      },
    },
    {
      type: "line",
      line: {
        speaker: "vera",
        expr: 1,
        text: "Para un momento. No para pensar: para mirar. La niebla suele esconder notas y recuerdos.",
      },
    },
  ];
}

export function buildVeraHubGuidance(state: GameState): DialogueStep[] {
  if (state.chapters.finale === "open" && !state.progress.finaleSharedDone) {
    return [
      {
        type: "line",
        line: {
          speaker: "vera",
          expr: 1,
          text: "Están todos junto a la hoguera. ¿Te apetece sentarte con ellos un rato?",
        },
      },
    ];
  }
  if (state.chapters.finale === "open" && state.progress.finaleVeraDone && !state.progress.finaleStoneThrown) {
    return [
      {
        type: "line",
        line: {
          speaker: "vera",
          expr: 3,
          text: "La charca está quieta al borde. Acércate y mantén E para lanzar la piedra cuando quieras.",
        },
      },
    ];
  }
  if (state.chapters.c1 !== "done") {
    return [
      {
        type: "line",
        line: {
          speaker: "vera",
          expr: 2,
          text: "Yo empezaría por… no. ¿Has visto ese arco abierto al noroeste? Se oyen aplausos entre los setos.",
        },
      },
      {
        type: "line",
        line: {
          speaker: "vera",
          expr: 1,
          text: "Y prueba a mantener Espacio cerca de las piedras del patio si todavía no has respirado aquí.",
        },
      },
    ];
  }
  if (state.chapters.c5 === "locked") {
    const remaining: string[] = [];
    if (state.chapters.c2 !== "done") remaining.push("el Zarzal al noreste");
    if (state.chapters.c3 !== "done") remaining.push("el Huerto al este");
    if (state.chapters.c4 !== "done") remaining.push("el Río al oeste");
    const list =
      remaining.length === 1
        ? remaining[0]!
        : `${remaining.slice(0, -1).join(", ")} o ${remaining[remaining.length - 1]}`;
    const mid = countMiddleChaptersDone(state);
    return [
      {
        type: "line",
        line: {
          speaker: "vera",
          expr: mid > 0 ? 1 : 0,
          text:
            mid > 0
              ? "¿Has visto cómo se ha aclarado un aro de niebla alrededor de la charca?"
              : "El patio ya tiene su primera flor. Se han abierto tres caminos nuevos.",
        },
      },
      {
        type: "line",
        line: {
          speaker: "vera",
          expr: 2,
          text: `Yo iría primero a… vaya, otra vez mordiéndome la lengua. ¿Hacia dónde te tira el cuerpo? Quedan ${list}.`,
        },
      },
    ];
  }
  if (state.chapters.c5 === "open") {
    return [
      {
        type: "line",
        line: {
          speaker: "vera",
          expr: 0,
          text: "La niebla del túnel norte se ha apartado. El Estanque está abierto.",
        },
      },
      {
        type: "line",
        line: {
          speaker: "vera",
          expr: 1,
          text: "Esta parte puede dar un poco de respeto. No hace falta correr. Voy detrás de ti.",
        },
      },
    ];
  }
  return [
    {
      type: "line",
      line: {
        speaker: "vera",
        expr: 1,
        text: "El jardín ya respira contigo, {nombre}. Pasea lo que quieras.",
      },
    },
  ];
}

export function buildCap1DaniIntro(state: GameState, cb: ScriptCallbacks): DialogueStep[] {
  if (state.chapters.c1 === "done") {
    return [
      {
        type: "line",
        line: {
          speaker: "dani",
          expr: 2,
          text: "Oye. Gracias por el público serio. Ya no necesito los setos para aplaudir.",
        },
      },
    ];
  }

  if (state.progress.daniAccompanied && !state.progress.maskPlaced) {
    return [
      {
        type: "line",
        line: {
          speaker: "dani",
          expr: 2,
          text: "Esos cinco pedestales de atrás llevan años vacíos. Si quieres, acércate a uno y deja ahí la máscara que más pesa.",
        },
      },
    ];
  }

  if (state.progress.daniIntroDone && state.progress.daniFoundSpots.length < 3) {
    const left = 3 - state.progress.daniFoundSpots.length;
    return [
      {
        type: "line",
        line: {
          speaker: "dani",
          expr: 0,
          text: "¡No os vayáis, que aún tengo tres chistes buenísimos sobre cipreses!",
        },
      },
      {
        type: "line",
        line: {
          speaker: "vera",
          expr: 0,
          text: `¿Te animas a mantener Espacio para respirar entre los setos? Todavía se esconde ${left === 1 ? "una vez más" : `${left} veces`}.`,
        },
      },
    ];
  }

  if (state.progress.daniFoundSpots.length >= 3 && !state.progress.daniAccompanied) {
    return buildCap1AccompanyScript(state, cb);
  }

  return [
    {
      type: "line",
      line: {
        speaker: "dani",
        expr: 0,
        text: "¡Damas, caballeros y setos! ¡Bienvenidos al único teatro del mundo donde el público tiene hojas!",
      },
    },
    {
      type: "line",
      line: {
        speaker: "dani",
        expr: 0,
        text: "Tranquilidad, la gente de aquí es muy de reírse por dentro.",
      },
    },
    {
      type: "line",
      line: {
        speaker: "vera",
        expr: 0,
        text: "¿Te has fijado en que no para?",
      },
    },
    {
      type: "line",
      line: {
        speaker: "vera",
        expr: 1,
        text: "Prueba a respirar manteniendo Espacio cerca de las bambalinas, las gradas o la concha del apuntador.",
      },
    },
    {
      type: "action",
      run: () => {
        state.progress.daniIntroDone = true;
        cb.save();
      },
    },
  ];
}

export function buildCap1AccompanyScript(state: GameState, cb: ScriptCallbacks): DialogueStep[] {
  return [
    {
      type: "line",
      line: {
        speaker: "dani",
        expr: 1,
        zoom: true,
        text: "¿Sabes lo peor de ser el gracioso? Que cuando estás mal, la gente cree que estás preparando un chiste.",
      },
    },
    {
      type: "line",
      line: {
        speaker: "dani",
        expr: 3,
        zoom: true,
        text: "Leí un poema mío en clase. Se rieron. No del poema, eh: de mí leyéndolo. Y pensé: vale, pues a partir de ahora os reís cuando yo diga.",
      },
    },
    {
      type: "choice",
      choices: [
        {
          label: "[Sentarte a su lado sin decir nada]",
          tag: "escuchar",
          action: () => cb.setAccompany("dani", "escuchar"),
          next: [
            { type: "silence", durationMs: 2800, caption: "Tres segundos de silencio junto al escenario…" },
            {
              type: "line",
              line: {
                speaker: "dani",
                expr: 2,
                zoom: true,
                text: "… Gracias por no intentar arreglarlo.",
              },
            },
            {
              type: "line",
              line: {
                speaker: "dani",
                expr: 2,
                text: "Era sobre mi abuelo. Silbaba fatal. Desde que no está, en casa nadie silba fatal.",
              },
            },
          ],
        },
        {
          label: "«¿Qué decía el poema?»",
          tag: "preguntar",
          action: () => cb.setAccompany("dani", "preguntar"),
          next: [
            {
              type: "line",
              line: {
                speaker: "dani",
                expr: 2,
                zoom: true,
                text: "Que mi abuelo silbaba fatal. Y que desde que no está, nadie silba fatal en casa. Era más bonito que eso. Pero era eso.",
              },
            },
          ],
        },
        {
          label: "«Pues hoy, ni un chiste. Prueba.»",
          tag: "aconsejar",
          action: () => cb.setAccompany("dani", "aconsejar"),
          next: [
            {
              type: "line",
              line: {
                speaker: "dani",
                expr: 1,
                text: "Vale. Hoy, serio. … Me sale raro, como hablar con la mano izquierda. Pero vale, lo intento.",
              },
            },
          ],
        },
        {
          label: "«Eres muy gracioso, en serio. No cambies.»",
          tag: "quitar_hierro",
          action: () => cb.setAccompany("dani", "quitar_hierro"),
          next: [
            {
              type: "line",
              line: {
                speaker: "dani",
                expr: 0,
                text: "¡Lo sabía! Soy un genio. … Gracias, eh.",
              },
            },
          ],
        },
      ],
    },
    {
      type: "action",
      run: () => {
        state.progress.daniAccompanied = true;
        cb.save();
      },
    },
    {
      type: "line",
      line: {
        speaker: "vera",
        expr: 0,
        text: "Mira la fila de pedestales al fondo del teatro. ¿Cuál es la máscara que te pones tú cuando entras en una sala?",
      },
    },
    {
      type: "line",
      line: {
        speaker: "vera",
        expr: 1,
        text: "Acércate a cualquiera de los cinco pedestales para dejarla ahí esta noche.",
      },
    },
  ];
}

export function buildCap1AfterMaskScript(state: GameState, cb: ScriptCallbacks): DialogueStep[] {
  return [
    {
      type: "line",
      line: {
        speaker: "vera",
        expr: 0,
        text: "Dejarla apoyada un rato no significa tirarla. Solo mirarla desde fuera.",
      },
    },
    {
      type: "line",
      line: {
        speaker: "vera",
        expr: 1,
        text: "Siéntate conmigo en los escalones del escenario un momento.",
      },
    },
    {
      type: "action",
      run: async () => {
        await cb.openPrompt("r1_cuando_nadie");
        await cb.onChapterComplete("c1");
      },
    },
    {
      type: "line",
      line: {
        speaker: "dani",
        expr: 2,
        text: "Oye. Gracias por el público serio.",
      },
    },
    {
      type: "line",
      line: {
        speaker: "vera",
        expr: 1,
        text: "En el patio acaba de brotar el primer parterre. Cuando quieras, volvemos.",
      },
    },
  ];
}

export function buildCap2JoelShout(shoutIndex: number): DialogueStep[] {
  const lines = [
    "¡No me mires así! Ya sé que es una planta. Pero es una planta que me tiene manía.",
    "¡Cada vez que intento salir, crece! Cuanto más empujo, más pincha.",
    "¡Qué asco de zarza! Es como mi vida, pero en verde.",
  ];
  return [
    {
      type: "line",
      line: {
        speaker: "joel",
        expr: 0,
        shake: true,
        text: lines[shoutIndex] ?? lines[0]!,
      },
    },
    ...(shoutIndex === 0
      ? [
          {
            type: "line" as const,
            line: {
              speaker: "vera" as const,
              expr: 0 as const,
              text: "¿Has visto? Cuanto más grita, más cierra el paso. Mira el nudo de ramas en el suelo.",
            },
          },
        ]
      : []),
  ];
}

export function buildCap2JoelEmotionChoice(state: GameState, cb: ScriptCallbacks): DialogueStep[] {
  return [
    {
      type: "line",
      line: {
        speaker: "joel",
        expr: 0,
        text: "Guardé un sitio con mi chaqueta encima. Nadie se sentó. No estoy triste. Estoy cabreado. Que no es lo mismo.",
      },
    },
    {
      type: "choice",
      prompt: {
        speaker: "vera",
        expr: 0,
        text: "¿Y debajo del cabreo?",
      },
      choices: [
        {
          label: "Vergüenza",
          action: () => {
            state.choices.joelEmotion = "Vergüenza";
            cb.save();
          },
          next: [
            {
              type: "line",
              line: {
                speaker: "joel",
                expr: 1,
                zoom: true,
                text: "… Vergüenza. De que todo el mundo viera la chaqueta ahí.",
              },
            },
          ],
        },
        {
          label: "Tristeza",
          action: () => {
            state.choices.joelEmotion = "Tristeza";
            cb.save();
          },
          next: [
            {
              type: "line",
              line: {
                speaker: "joel",
                expr: 3,
                zoom: true,
                text: "Tristeza no. Bueno. Un poco. Bastante. Qué asco de zarza.",
              },
            },
          ],
        },
        {
          label: "Miedo",
          action: () => {
            state.choices.joelEmotion = "Miedo";
            cb.save();
          },
          next: [
            {
              type: "line",
              line: {
                speaker: "joel",
                expr: 1,
                zoom: true,
                text: "Miedo a que sea verdad. A que yo no fuera motivo suficiente para venir.",
              },
            },
          ],
        },
        {
          label: "No lo sé",
          action: () => {
            state.choices.joelEmotion = "Algo sin nombre todavía";
            cb.save();
          },
          next: [
            {
              type: "line",
              line: {
                speaker: "joel",
                expr: 1,
                text: "Ya. Yo tampoco. Pero algo hay.",
              },
            },
          ],
        },
      ],
    },
  ];
}

export function buildCap2JoelHeartScript(state: GameState, cb: ScriptCallbacks): DialogueStep[] {
  if (state.chapters.c2 === "done") {
    return [
      {
        type: "line",
        line: {
          speaker: "joel",
          expr: 2,
          text: "Me sigue dando rabia que no viniera. Pero ya no tengo ganas de patear nada.",
        },
      },
    ];
  }

  if (state.progress.joelAccompanied && !state.progress.knotsSolved.includes(2)) {
    return [
      {
        type: "line",
        line: {
          speaker: "vera",
          expr: 0,
          text: "Queda un último nudo en el suelo, el tuyo. Acércate cuando te apetezca desenredarlo.",
        },
      },
    ];
  }

  return [
    {
      type: "line",
      line: {
        speaker: "joel",
        expr: 1,
        zoom: true,
        text: "No elegí que no viniera. Eso no es mío.",
      },
    },
    {
      type: "line",
      line: {
        speaker: "vera",
        expr: 0,
        text: "No. Eso no es tuyo.",
      },
    },
    {
      type: "line",
      line: {
        speaker: "joel",
        expr: 1,
        zoom: true,
        text: "Pero lo de ir dando patadas a todo lo que se mueve… eso igual sí.",
      },
    },
    {
      type: "choice",
      choices: [
        {
          label: "«¿Qué harías con eso, si fuera tuyo?»",
          tag: "preguntar",
          action: () => cb.setAccompany("joel", "preguntar"),
          next: [
            {
              type: "line",
              line: {
                speaker: "joel",
                expr: 3,
                zoom: true,
                text: "Pues… dejar de pagarla con mi madre. Que ella sí vino. Ostras.",
              },
            },
          ],
        },
        {
          label: "[Quedarte cerca, sin decir nada]",
          tag: "escuchar",
          action: () => cb.setAccompany("joel", "escuchar"),
          next: [
            { type: "silence", durationMs: 2200, caption: "Joel se sienta en una raíz…" },
            {
              type: "line",
              line: {
                speaker: "joel",
                expr: 3,
                zoom: true,
                text: "Mi madre sí vino. Llegó tarde del curro, con el uniforme. Y le grité por llegar tarde. Le debo una.",
              },
            },
          ],
        },
        {
          label: "«Tendrías que llamarle y decírselo todo.»",
          tag: "aconsejar",
          action: () => cb.setAccompany("joel", "aconsejar"),
          next: [
            {
              type: "line",
              line: {
                speaker: "joel",
                expr: 1,
                text: "¿A mi padre? Ya… igual. Lo pienso.",
              },
            },
          ],
        },
        {
          label: "«Bah, no merece la pena, olvídalo.»",
          tag: "quitar_hierro",
          action: () => cb.setAccompany("joel", "quitar_hierro"),
          next: [
            {
              type: "line",
              line: {
                speaker: "joel",
                expr: 0,
                text: "Ya, eso me digo yo. Y mira cómo está la zarza.",
              },
            },
          ],
        },
      ],
    },
    {
      type: "action",
      run: () => {
        state.progress.joelAccompanied = true;
        cb.save();
      },
    },
    {
      type: "line",
      line: {
        speaker: "vera",
        expr: 0,
        text: "El tercer nudo del camino lleva tu nombre. Acércate a él cuando quieras abrir el cuaderno.",
      },
    },
  ];
}

export function buildCap3AinhoaScript(state: GameState, cb: ScriptCallbacks): DialogueStep[] {
  if (state.chapters.c3 === "done") {
    return [
      {
        type: "line",
        line: {
          speaker: "ainhoa",
          expr: 2,
          text: "¡Ene! Mira qué tranquilo está el huerto con solo tres luces. Me da hasta sueño.",
        },
      },
    ];
  }

  if (state.progress.huertoLightsSolved && !state.progress.ainhoaAccompanied) {
    return buildCap3AccompanyScript(state, cb);
  }

  if (state.progress.valuesSorted) {
    return [
      {
        type: "line",
        line: {
          speaker: "ainhoa",
          expr: 0,
          text: "Tienes tres faroles. Colócalos en las bases de la terraza central y gira los espejos para iluminar tus tres brotes.",
        },
      },
      {
        type: "line",
        line: {
          speaker: "vera",
          expr: 1,
          text: "Fíjate en que los canales de riego cortan los haces de luz. No hace falta iluminar los ocho.",
        },
      },
    ];
  }

  return [
    {
      type: "line",
      line: {
        speaker: "ainhoa",
        expr: 0,
        text: "¡Perdona, perdona! Ahora no puedo. Bueno, sí puedo. Siempre puedo. ¿Qué necesitas?",
      },
    },
    {
      type: "line",
      line: {
        speaker: "ainhoa",
        expr: 3,
        text: "Son siete farolas. Si se apaga una, se nota. Si se apagan dos, la gente pregunta. Si se apagan tres… ¡Ay, no, no, no!",
      },
    },
    {
      type: "line",
      line: {
        speaker: "vera",
        expr: 0,
        text: "En tus manos solo caben tres faroles, {nombre}. Antes de encender nada, elige tres cosas que sean tuyas de verdad.",
      },
    },
    {
      type: "action",
      run: async () => {
        state.progress.ainhoaIntroDone = true;
        await cb.openCardSort();
        state.progress.valuesSorted = true;
        cb.save();
      },
    },
    {
      type: "line",
      line: {
        speaker: "vera",
        expr: 1,
        text: "Tus tres palabras han brotado en la terraza central: {v1}, {v2} y {v3}. Coloca tus 3 faroles en las bases y gira los espejos para iluminar esos tres brotes.",
      },
    },
  ];
}

export function buildCap3AccompanyScript(state: GameState, cb: ScriptCallbacks): DialogueStep[] {
  return [
    {
      type: "line",
      line: {
        speaker: "vera",
        expr: 1,
        text: "No es que las demás no importen. Es que hoy no les toca tu luz.",
      },
    },
    {
      type: "line",
      line: {
        speaker: "ainhoa",
        expr: 1,
        zoom: true,
        text: "¿Tres? ¿Y las demás qué? ¿Las dejo a oscuras?",
      },
    },
    {
      type: "choice",
      choices: [
        {
          label: "«¿Cuál apagarías si nadie se fuera a enfadar?»",
          tag: "preguntar",
          action: () => cb.setAccompany("ainhoa", "preguntar"),
          next: [
            { type: "silence", durationMs: 1800, caption: "Un silencio largo entre las farolas…" },
            {
              type: "line",
              line: {
                speaker: "ainhoa",
                expr: 2,
                zoom: true,
                text: "La de ser la primera de la clase. Lo he dicho en voz alta. Qué miedo. Qué gusto.",
              },
            },
          ],
        },
        {
          label: "[Apagar una farola y sentarte en el suelo]",
          tag: "escuchar",
          action: () => cb.setAccompany("ainhoa", "escuchar"),
          next: [
            { type: "silence", durationMs: 2000, caption: "Ainhoa se sienta a tu lado en la tierra fresca…" },
            {
              type: "line",
              line: {
                speaker: "ainhoa",
                expr: 2,
                zoom: true,
                text: "Hacía mil años que no me sentaba en el suelo. Está frío. Me encanta.",
              },
            },
          ],
        },
        {
          label: "«Tienes que aprender a decir que no.»",
          tag: "aconsejar",
          action: () => cb.setAccompany("ainhoa", "aconsejar"),
          next: [
            {
              type: "line",
              line: {
                speaker: "ainhoa",
                expr: 0,
                text: "Ya, ya. Lo apunto. Entre «comprar folios» y «llamar a la tía».",
              },
            },
          ],
        },
        {
          label: "«Déjame, yo te las mantengo encendidas.»",
          tag: "arreglar",
          action: () => cb.setAccompany("ainhoa", "arreglar"),
          next: [
            {
              type: "action",
              run: async () => {
                await cb.triggerAinhoaRunScene();
              },
            },
            {
              type: "line",
              line: {
                speaker: "ainhoa",
                expr: 3,
                text: "Gracias… Pero ahora estamos agotadas las dos.",
              },
            },
          ],
        },
      ],
    },
    {
      type: "action",
      run: async () => {
        state.progress.ainhoaAccompanied = true;
        await cb.openPrompt("r3_valores");
        await cb.onChapterComplete("c3");
      },
    },
    {
      type: "line",
      line: {
        speaker: "ainhoa",
        expr: 2,
        text: "¡Aupa! Mira esos tres farolillos. Ya no necesito correr.",
      },
    },
  ];
}

export function buildCap4MaruScript(state: GameState, cb: ScriptCallbacks): DialogueStep[] {
  if (state.chapters.c4 === "done") {
    return [
      {
        type: "line",
        line: {
          speaker: "maru",
          expr: 2,
          text:
            state.choices.maruSeed === "now"
              ? "Se siente bonito ver el guayacán en el patio, ¿sí ve? Sin olvidar de dónde viene."
              : "La semilla sigue aquí conmigo, sin afán. Qué bueno caminar con vos.",
        },
      },
    ];
  }

  if (state.progress.rioSixthEngraved && !state.progress.maruAccompanied) {
    return buildCap4AccompanyScript(state, cb);
  }

  if (state.progress.maruIntroDone) {
    const collected = state.progress.rioShardsCollected.length;
    const flipped = state.progress.rioStonesFlipped.length;
    if (flipped < 5) {
      return [
        {
          type: "line",
          line: {
            speaker: "maru",
            expr: 0,
            text:
              collected > flipped
                ? "Acérquese a las piedras del cruce para colocar y voltear el recuerdo que recogió."
                : `Respire profundo (mantenga Espacio) junto a la orilla derecha. Todavía quedan ${5 - collected} fragmentos bajo el agua.`,
          },
        },
      ];
    }
    return [
      {
        type: "line",
        line: {
          speaker: "maru",
          expr: 2,
          text: "Falta solo la sexta piedra para llegar a la otra orilla. Esa ya no es mía, es suya.",
        },
      },
    ];
  }

  return [
    {
      type: "line",
      line: {
        speaker: "maru",
        expr: 0,
        text: "Este río corre para atrás, ¿sí ve? Hacia donde yo vine. Llevo un rato mirándolo, por si me lleva.",
      },
    },
    {
      type: "line",
      line: {
        speaker: "maru",
        expr: 2,
        text: "Mi abuela Celia tenía un guayacán en el patio. Amarillo, amarillo, como si alguien hubiera dejado el sol ahí olvidado.",
      },
    },
    {
      type: "action",
      run: async () => {
        if (!state.found.recuerdos.includes("maru_celia")) {
          state.found.recuerdos.push("maru_celia");
        }
        await cb.showRecuerdo("maru_celia");
      },
    },
    {
      type: "line",
      line: {
        speaker: "maru",
        expr: 1,
        zoom: true,
        text: "Me dio una semilla cuando me vine. «Pa' que tengás dónde volver», me dijo. Y no la he sembrado.",
      },
    },
    {
      type: "line",
      line: {
        speaker: "maru",
        expr: 1,
        text: "Porque si la siembro aquí es que me quedo. Y si me quedo… es que ya me fui.",
      },
    },
    {
      type: "line",
      line: {
        speaker: "vera",
        expr: 0,
        text: "Bajo el agua de la orilla brillan recuerdos suyos. Mantén Espacio para respirar junto al río, recógelos y colócalos en las piedras del vado.",
      },
    },
    {
      type: "action",
      run: () => {
        state.progress.maruIntroDone = true;
        cb.save();
      },
    },
  ];
}

export function buildCap4AccompanyScript(state: GameState, cb: ScriptCallbacks): DialogueStep[] {
  const chooseOutcome = (tag: AccompanyTag) => {
    cb.setAccompany("maru", tag);
    state.choices.maruSeed = resolveMaruSeedChoice(tag);
    if (tag === "escuchar") cb.stopRioFlow();
    cb.save();
  };

  return [
    {
      type: "line",
      line: {
        speaker: "maru",
        expr: 0,
        zoom: true,
        text: "¿Usted qué haría? ¿La siembro?",
      },
    },
    {
      type: "choice",
      choices: [
        {
          label: "«¿Qué te dice la semilla a ti?»",
          tag: "preguntar",
          action: () => chooseOutcome("preguntar"),
          next: [
            {
              type: "line",
              line: {
                speaker: "maru",
                expr: 2,
                zoom: true,
                text: "Que no tiene afán. Que yo tampoco tengo por qué tenerlo.",
              },
            },
          ],
        },
        {
          label: "[Sentarte a su lado a mirar el río]",
          tag: "escuchar",
          action: () => chooseOutcome("escuchar"),
          next: [
            { type: "silence", durationMs: 2200, caption: "El río va frenando poco a poco hasta quedarse quieto…" },
            {
              type: "line",
              line: {
                speaker: "maru",
                expr: 2,
                zoom: true,
                text: "Mire. Ya no se va.",
              },
            },
          ],
        },
        {
          label: "«Siémbrala ya. Así empiezas aquí.»",
          tag: "aconsejar",
          action: () => chooseOutcome("aconsejar"),
          next: [
            {
              type: "line",
              line: {
                speaker: "maru",
                expr: 1,
                text: "Bueno… si usted lo dice. Aunque todavía me tiembla un poquito la mano.",
              },
            },
          ],
        },
        {
          label: "«No le des tantas vueltas, es una semilla.»",
          tag: "quitar_hierro",
          action: () => chooseOutcome("quitar_hierro"),
          next: [
            {
              type: "line",
              line: {
                speaker: "maru",
                expr: 1,
                text: "Pues sí. Una semillita.",
              },
            },
          ],
        },
      ],
    },
    {
      type: "action",
      run: async () => {
        state.progress.maruAccompanied = true;
        await cb.onChapterComplete("c4");
      },
    },
    {
      type: "line",
      line: {
        speaker: "maru",
        expr: 3,
        text: "{choice:maruSeedLine}",
      },
    },
  ];
}

export function buildCap5SombraIntro(state: GameState, cb: ScriptCallbacks): DialogueStep[] {
  const hasR1 = hasWrittenAnswer(state, "r1_cuando_nadie");

  const buildTopicChoices = (): DialogueStep => ({
    type: "choice",
    choices: [
      {
        label: "«Vete.»",
        action: () => {
          if (!state.progress.sombraTopicsAsked.includes("vete")) {
            state.progress.sombraTopicsAsked.push("vete");
          }
          cb.growSombraFog();
        },
        buildNext: () => [
          {
            type: "line",
            line: {
              speaker: "sombra",
              expr: 2,
              shake: true,
              text: "Llevo oyendo eso toda la vida.",
            },
          },
          {
            type: "line",
            line: {
              speaker: "vera",
              expr: 0,
              text: "Irse también es una respuesta. A veces, la buena. Pero esta noche, ¿probamos otra?",
            },
          },
          buildTopicChoices(),
        ],
      },
      {
        label: "«¿Qué quieres de mí?»",
        action: () => {
          if (!state.progress.sombraTopicsAsked.includes("quieres")) {
            state.progress.sombraTopicsAsked.push("quieres");
          }
        },
        buildNext: () => [
          {
            type: "line",
            line: {
              speaker: "sombra",
              expr: 0,
              text: "Nada. Que dejes de hacer como que no estoy.",
            },
          },
          buildTopicChoices(),
        ],
      },
      {
        label: "«Cuéntame qué guardas.»",
        action: () => {
          if (!state.progress.sombraTopicsAsked.includes("guardas")) {
            state.progress.sombraTopicsAsked.push("guardas");
          }
        },
        buildNext: () => [
          {
            type: "line",
            line: {
              speaker: "sombra",
              expr: 2,
              zoom: true,
              text: "Te guardo de que te vean fallar. De que te quieran por algo que no eres. Lo hago fatal, pero lo hago por ti.",
            },
          },
          {
            type: "line",
            line: {
              speaker: "sombra",
              expr: 1,
              zoom: true,
              text: "También guardo otra cosa. Eso que te dicen que haces bien y tú siempre contestas «bah, no es para tanto». Lo escondiste conmigo.",
            },
          },
          {
            type: "action",
            run: async () => {
              await cb.openPrompt("r5a_talento");
              state.progress.sombraR5aDone = true;
              cb.save();
            },
          },
          {
            type: "line",
            line: {
              speaker: "vera",
              expr: 0,
              text: "El puente está roto, pero en esta orilla hay tres pedestales de farol. Prueba dónde cae tu propia sombra si dejas allí la luz.",
            },
          },
        ],
      },
    ],
  });

  const introLines: DialogueStep[] = [
    {
      type: "line",
      line: {
        speaker: "sombra",
        expr: 0,
        zoom: true,
        text: "Qué bien lo has hecho esta noche. Con todos. Escuchando, preguntando… Qué buena persona.",
      },
    },
    {
      type: "line",
      line: {
        speaker: "sombra",
        expr: 2,
        text: "¿Y tú? Llevas toda la noche con «{choice:mask|fallback:tu máscara}» puesta y nadie se ha dado cuenta. Ni tú.",
      },
    },
  ];

  if (hasR1) {
    introLines.push({
      type: "line",
      line: {
        speaker: "sombra",
        expr: 1,
        zoom: true,
        text: "Yo soy la parte de ti que escribió: «{answer:r1_cuando_nadie|max:60|fallback:lo que guardas en secreto}». Solo me dejas salir cuando no hay nadie. Como a un gato a las tres de la mañana.",
      },
    });
  }

  introLines.push(buildTopicChoices());
  return introLines;
}

export function buildCap5SombraMergeScript(state: GameState, cb: ScriptCallbacks): DialogueStep[] {
  return [
    {
      type: "line",
      line: {
        speaker: "sombra",
        expr: 3,
        zoom: true,
        text: "Has cruzado sobre mí sin pisarme. Ya no hace falta gritar desde la otra orilla.",
      },
    },
    {
      type: "action",
      run: async () => {
        await cb.openPrompt("r5b_autocompasion");
      },
    },
    {
      type: "line",
      line: {
        speaker: "sombra",
        expr: 1,
        zoom: true,
        text: "{r5b:sombraReply}",
      },
    },
    {
      type: "action",
      run: async () => {
        cb.playSfx("shadow_merge");
        state.progress.sombraMerged = true;
        await cb.onChapterComplete("c5");
      },
    },
    {
      type: "line",
      line: {
        speaker: "vera",
        expr: 3,
        text: "Mira el cielo. Empieza a clarear. Volvamos al patio: los demás ya han encendido la hoguera.",
      },
    },
  ];
}

export function buildFinalePeerScript(
  peer: "dani" | "joel" | "ainhoa" | "maru",
  state: GameState,
): DialogueStep[] {
  const steps: DialogueStep[] = [
    {
      type: "line",
      line: {
        speaker: peer,
        expr: 2,
        text: getPeerFinaleLine(peer, state),
      },
    },
  ];
  if (peer === "dani" && didDaniReadPoem(state)) {
    steps.push({
      type: "line",
      line: {
        speaker: "dani",
        expr: 1,
        zoom: true,
        text: "«Mi abuelo desafinaba hasta al silbar el agua hirviendo. Cuando se fue, la cocina aprendió a estar en silencio.»",
      },
    });
  }
  return steps;
}

export function buildFinaleFirepitScript(state: GameState, cb: ScriptCallbacks): DialogueStep[] {
  if (!state.progress.finaleSharedDone) {
    return [
      {
        type: "line",
        line: {
          speaker: "vera",
          expr: 1,
          text: "Bienvenida sea esta madrugada. Si quieres, puedes leer algo de tu cuaderno en voz alta. Solo si te apetece.",
        },
      },
      {
        type: "action",
        run: async () => {
          const picked = await cb.openSharePicker();
          state.choices.sharedPrompt = picked;
          state.progress.finaleSharedDone = true;
          cb.save();
        },
      },
      ...buildShareReactionSteps(),
      ...(hasAllNotas(state)
        ? [
            {
              type: "line" as const,
              line: {
                speaker: "vera" as const,
                expr: 3 as const,
                text: "Por cierto… encontraste las siete notas que dejó gente de otras ediciones. Sabes mirar con cariño.",
              },
            },
          ]
        : []),
      ...buildFinaleVeraReversal(state, cb),
    ];
  }

  if (!state.progress.finaleVeraDone) {
    return buildFinaleVeraReversal(state, cb);
  }

  return [
    {
      type: "line",
      line: {
        speaker: "vera",
        expr: 1,
        text: "Acércate al borde sur de la charca y mantén E para lanzar la piedra.",
      },
    },
  ];
}

function buildShareReactionSteps(): DialogueStep[] {
  return [
    {
      type: "line",
      line: {
        speaker: "dani",
        expr: 2,
        text: "{nombre}, gracias por estar aquí junto a la hoguera. Quita mucho frío compartir la madrugada así.",
      },
    },
    {
      type: "line",
      line: {
        speaker: "maru",
        expr: 2,
        text: "{share:reaction}",
      },
    },
  ];
}

function buildFinaleVeraReversal(state: GameState, cb: ScriptCallbacks): DialogueStep[] {
  return [
    {
      type: "line",
      line: {
        speaker: "vera",
        expr: 2,
        zoom: true,
        text: "Te confieso una cosa. Yo también llegué con una máscara. La de quien lo tiene claro.",
      },
    },
    {
      type: "line",
      line: {
        speaker: "vera",
        expr: 0,
        zoom: true,
        text: "Estudié lo que quería mi padre. Lo hice muy bien. Y una mañana, en el metro, me di cuenta de que no sabía qué me gustaba desayunar.",
      },
    },
    {
      type: "line",
      line: {
        speaker: "vera",
        expr: 1,
        text: "Alguien caminó a mi lado, como yo contigo. No me dijo qué hacer. Me preguntó cosas. Muchas. Algunas, muy pesadas.",
      },
    },
    {
      type: "choice",
      choices: [
        {
          label: "«¿Y qué te gustaba desayunar?»",
          tag: "preguntar",
          action: () => cb.setAccompany("vera", "preguntar"),
          next: [
            {
              type: "line",
              line: {
                speaker: "vera",
                expr: 3,
                zoom: true,
                text: "Tostadas con tomate. Treinta y dos años para averiguarlo.",
              },
            },
          ],
        },
        {
          label: "[Quedarte a su lado]",
          tag: "escuchar",
          action: () => cb.setAccompany("vera", "escuchar"),
          next: [
            { type: "silence", durationMs: 2000, caption: "El cielo se tiñe de violeta y oro…" },
            {
              type: "line",
              line: {
                speaker: "vera",
                expr: 3,
                zoom: true,
                text: "… Gracias. Esta noche me has acompañado tú a mí.",
              },
            },
          ],
        },
        {
          label: "«Pues ahora lo tienes clarísimo, ¿no?»",
          tag: "quitar_hierro",
          action: () => cb.setAccompany("vera", "quitar_hierro"),
          next: [
            {
              type: "line",
              line: {
                speaker: "vera",
                expr: 1,
                text: "Más o menos. Pero mira: aquí estoy.",
              },
            },
          ],
        },
      ],
    },
    {
      type: "line",
      line: {
        speaker: "vera",
        expr: 3,
        text: "Toma esta piedra lisa. Tírala tú a la charca. Yo ya tiré la mía.",
      },
    },
    {
      type: "action",
      run: () => {
        state.progress.finaleVeraDone = true;
        cb.save();
      },
    },
  ];
}

export function buildEpilogueLeoScript(state: GameState, cb: ScriptCallbacks): DialogueStep[] {
  const playerNote = summarizeAnswer(state.answers.r6a_nota);
  return [
    {
      type: "line",
      line: {
        speaker: "leo",
        expr: 0,
        zoom: true,
        text: "Perdona… ¿es aquí? Me dijeron que… bueno, no sé lo que me dijeron.",
      },
    },
    {
      type: "choice",
      choices: [
        {
          label: "«Te estaba esperando, pero sin prisa.»",
          next: [
            {
              type: "line",
              line: {
                speaker: "leo",
                expr: 2,
                text: "Uf… menos mal. Pensaba que llegaba tarde o que me había equivocado de jardín.",
              },
            },
          ],
        },
        {
          label: "[Levantarte y caminar a su lado]",
          next: [
            {
              type: "line",
              line: {
                speaker: "leo",
                expr: 2,
                text: "Gracias. Ir acompañado por aquí da bastante menos vértigo.",
              },
            },
          ],
        },
        {
          label: "«Yo tampoco lo sabía.»",
          next: [
            {
              type: "line",
              line: {
                speaker: "leo",
                expr: 1,
                text: "¿En serio? Qué alivio oír eso justo al entrar.",
              },
            },
          ],
        },
      ],
    },
    {
      type: "line",
      line: {
        speaker: "leo",
        expr: 1,
        zoom: true,
        text: "Espera… hay un papel doblado junto a la verja. Dice:",
      },
    },
    {
      type: "line",
      line: {
        speaker: "leo",
        expr: 2,
        zoom: true,
        text: playerNote
          ? `«${playerNote}»`
          : "«No hace falta traer respuestas. Solo ganas de mirar un rato.»",
      },
    },
    {
      type: "line",
      line: {
        speaker: "leo",
        expr: 2,
        text: "Creo que me lo voy a guardar en el cuaderno. ¿Entramos?",
      },
    },
    {
      type: "action",
      run: () => {
        state.progress.epilogueDone = true;
        state.chapters.epilogue = "done";
        cb.save();
        cb.finishEpilogue();
      },
    },
  ];
}

export function getMaskOptionById(id: string | undefined) {
  return MASK_OPTIONS.find((m) => m.id === id) ?? MASK_OPTIONS[0]!;
}
