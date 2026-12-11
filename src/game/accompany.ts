import type { AccompanyPeer, AccompanyTag, GameState } from "./types";

export type AccompanyOutcomeTier = "warm" | "advised" | "guarded";

export function classifyAccompanyStyle(tag: AccompanyTag | undefined): AccompanyOutcomeTier {
  if (tag === "escuchar" || tag === "preguntar") return "warm";
  if (tag === "aconsejar") return "advised";
  return "guarded";
}

export function getJoelThistleVariant(state: GameState): "gold" | "brown" {
  return classifyAccompanyStyle(state.accompany.joel) === "warm" ? "gold" : "brown";
}

export function shouldRioStopFlowing(state: GameState): boolean {
  return state.accompany.maru === "escuchar";
}

export function resolveMaruSeedChoice(
  tag: AccompanyTag,
  rng: () => number = Math.random,
): "now" | "later" {
  if (tag === "aconsejar") return "now";
  if (tag === "quitar_hierro") return "later";
  return rng() < 0.5 ? "now" : "later";
}

export function didDaniReadPoem(state: GameState): boolean {
  return classifyAccompanyStyle(state.accompany.dani) === "warm";
}

export function getPeerFinaleLine(peer: Exclude<AccompanyPeer, "vera">, state: GameState): string {
  const tag = state.accompany[peer];
  switch (peer) {
    case "dani": {
      if (tag === "escuchar" || tag === "preguntar") {
        return "Traigo el poema del abuelo. Si no os importa… me gustaría leerlo sin hacer ningún chiste antes.";
      }
      if (tag === "aconsejar") {
        return "He aguantado media hora sin soltar un chiste, como me dijiste. Me pican los dedos, pero oye, sigo vivo.";
      }
      return "¡Buenas noches, hoguera! Bueno… en realidad solo quería sentarme un rato sin tener que entretener a nadie.";
    }
    case "joel": {
      if (tag === "escuchar" || tag === "preguntar") {
        return "Cuando salga de aquí voy a invitar a desayunar a mi madre. Llegó con el uniforme a mi graduación y yo ni la miré.";
      }
      if (tag === "aconsejar") {
        return "Al final no le llamé. No era mío hacerlo así. Pero le he escrito a mi madre.";
      }
      return "La zarza ya no pincha tanto. Bueno, un poco sí, pero ya no me peleo con ella.";
    }
    case "ainhoa": {
      if (tag === "escuchar" || tag === "preguntar") {
        return "He dejado las siete farolas apagadas y… perdona, que me estoy quedando dormida en el banco… qué gusto…";
      }
      if (tag === "aconsejar") {
        return "He tachado tres cosas de la agenda. Lo hice porque me dijiste que practicara, aunque todavía me da vértigo.";
      }
      return "Me he quedado con solo tres farolas. Todavía me cuesta soltar las otras, pero ya no corro.";
    }
    case "maru": {
      if (tag === "escuchar" || tag === "preguntar") {
        return state.choices.maruSeed === "now"
          ? "Al final la sembré, ¿sí vio? No porque tocara, sino porque me dieron ganas de verla crecer aquí."
          : "La semilla sigue en su bolsita, con una luz al lado. Cuando quiera germinar, aquí estoy.";
      }
      if (tag === "aconsejar") {
        return "La sembré como me dijo… todavía no sé si era el momento, pero la riego despacio.";
      }
      return "Me guardé la semilla cerca. Qué pena con usted, es que a veces necesito ir más despacio.";
    }
  }
}

export function computeLetterAccompanyLine(state: GameState): string | null {
  const entries = Object.values(state.accompany).filter(Boolean) as AccompanyTag[];
  if (entries.length === 0) return null;

  let escuchar = 0;
  let preguntar = 0;
  let aconsejar = 0;

  for (const tag of entries) {
    if (tag === "escuchar") escuchar++;
    else if (tag === "preguntar") preguntar++;
    else if (tag === "aconsejar" || tag === "arreglar") aconsejar++;
  }

  if (escuchar >= 2 && escuchar >= preguntar && escuchar >= aconsejar) {
    return "Escuchaste mucho. A veces escuchar es lo más difícil.";
  }
  if (aconsejar > preguntar && aconsejar >= 2) {
    return "Esta noche diste muchos consejos: se nota que te importa la gente. Quizá la próxima vez pruebes también a preguntar.";
  }
  if (preguntar + escuchar > aconsejar) {
    return "Con la gente que encontraste preguntaste más de lo que aconsejaste. Se notó.";
  }
  return "Caminaste con cada persona a tu manera, y todas llegaron contigo hasta el alba.";
}
