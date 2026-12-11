import { computeLetterAccompanyLine } from "./accompany";
import { hasWrittenAnswer, summarizeAnswer } from "./echo";
import { hasAllNotas } from "./state";
import type { GameState } from "./types";

export interface LetterData {
  greeting: string;
  paragraphs: string[];
  closing: string;
  signature: string;
  allSkipped: boolean;
  hasGoldBorder: boolean;
  values: [string, string, string] | null;
  plainText: string;
}

export function formatSpanishDate(date: Date): string {
  try {
    return new Intl.DateTimeFormat("es-ES", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function buildLetter(state: GameState, now = new Date()): LetterData {
  const fecha = formatSpanishDate(now);
  const greeting = `Hola, ${state.name}:`;
  const hasGoldBorder = hasAllNotas(state);

  const anyWritten =
    hasWrittenAnswer(state, "r0_partida") ||
    hasWrittenAnswer(state, "r1_cuando_nadie") ||
    hasWrittenAnswer(state, "r2_enfado") ||
    hasWrittenAnswer(state, "r3_valores") ||
    hasWrittenAnswer(state, "r4_historia") ||
    hasWrittenAnswer(state, "r5a_talento") ||
    hasWrittenAnswer(state, "r5b_autocompasion") ||
    hasWrittenAnswer(state, "r6a_nota") ||
    hasWrittenAnswer(state, "r6b_un_paso") ||
    Boolean(state.choices.maskLabel) ||
    Boolean(state.choices.values);

  if (!anyWritten) {
    const body = `Hola, ${state.name}: esta noche caminaste sin escribir nada, y también eso es un punto de partida. El jardín se acuerda de que estuviste.`;
    const closing = "No es un diploma. Es un punto de partida nuevo.\nLéela dentro de un mes y mira qué ha cambiado.";
    const signature = `— Escrita en el Jardín de Akademo, ${fecha}.`;
    return {
      greeting,
      paragraphs: [body],
      closing,
      signature,
      allSkipped: true,
      hasGoldBorder,
      values: state.choices.values ?? null,
      plainText: `${body}\n\n${closing}\n\n${signature}\n`,
    };
  }

  const paragraphs: string[] = [];

  const r0 = summarizeAnswer(state.answers.r0_partida);
  if (r0) {
    paragraphs.push(`Esta noche empezaste diciendo: «${r0}».`);
  }

  const mask = state.choices.maskLabel;
  const r1 = summarizeAnswer(state.answers.r1_cuando_nadie);
  if (mask && r1) {
    paragraphs.push(`Dejaste en el teatro la máscara de ${mask}. Cuando nadie te mira, «${r1}».`);
  } else if (mask) {
    paragraphs.push(`Dejaste en el teatro la máscara de ${mask}.`);
  } else if (r1) {
    paragraphs.push(`Cuando nadie te mira, «${r1}».`);
  }

  const r2 = state.answers.r2_enfado;
  if (r2 && !r2.skipped) {
    const emoc = r2.chips?.length ? r2.chips.join(" y ") : null;
    const nec =
      r2.secondaryText?.trim() ||
      (r2.secondaryChips?.length ? r2.secondaryChips.join(", ") : null);
    const manos = r2.tertiaryText?.trim() || null;
    const parts: string[] = [];
    if (emoc && nec) {
      parts.push(`Debajo de un enfado encontraste ${emoc}; lo que necesitabas era ${nec}.`);
    } else if (emoc) {
      parts.push(`Debajo de un enfado encontraste ${emoc}.`);
    } else if (nec) {
      parts.push(`En medio de un enfado descubriste que necesitabas ${nec}.`);
    }
    if (manos) {
      parts.push(`Y en tus manos está: «${manos}».`);
    }
    if (parts.length > 0) paragraphs.push(parts.join(" "));
  }

  const vals = state.choices.values;
  const r3 = state.answers.r3_valores;
  const r3No = r3 && !r3.skipped ? r3.secondaryText?.trim() : null;
  if (vals && r3No) {
    paragraphs.push(
      `Elegiste iluminar tres cosas: ${vals[0]}, ${vals[1]} y ${vals[2]}. Para dejarles sitio, vas a decir que no a: «${r3No}».`,
    );
  } else if (vals) {
    paragraphs.push(`Elegiste iluminar tres cosas: ${vals[0]}, ${vals[1]} y ${vals[2]}.`);
  } else if (r3No) {
    paragraphs.push(`Para dejar sitio a lo que importa, vas a decir que no a: «${r3No}».`);
  }

  const r4 = summarizeAnswer(state.answers.r4_historia);
  if (r4) {
    paragraphs.push(`De un momento difícil de tu historia te quedaste con: «${r4}».`);
  }

  const r5a = summarizeAnswer(state.answers.r5a_talento);
  const r5b = summarizeAnswer(state.answers.r5b_autocompasion);
  if (r5a && r5b) {
    paragraphs.push(`Tu sombra te devolvió algo que escondías: ${r5a}. Y tú le dijiste: «${r5b}».`);
  } else if (r5a) {
    paragraphs.push(`Tu sombra te devolvió algo que escondías: ${r5a}.`);
  } else if (r5b) {
    paragraphs.push(`A tu propia sombra le dijiste: «${r5b}».`);
  }

  const accLine = computeLetterAccompanyLine(state);
  if (accLine) {
    paragraphs.push(accLine);
  }

  const r6b = state.answers.r6b_un_paso;
  if (r6b && !r6b.skipped && r6b.text?.trim() && r6b.secondaryText?.trim()) {
    paragraphs.push(
      `Te llevas esto: cuando ${r6b.text.trim()}, voy a ${r6b.secondaryText.trim()}.`,
    );
  } else if (r6b && !r6b.skipped && r6b.text?.trim()) {
    paragraphs.push(`Te llevas este paso pequeño: «${r6b.text.trim()}».`);
  }

  const r6a = summarizeAnswer(state.answers.r6a_nota);
  if (r6a) {
    paragraphs.push(`Y dejaste, para quien venga detrás: «${r6a}».`);
  }

  const closing =
    "No es un diploma. Es un punto de partida nuevo.\nLéela dentro de un mes y mira qué ha cambiado.";
  const signature = `— Escrita en el Jardín de Akademo, ${fecha}.`;

  const plainText = [greeting, "", ...paragraphs, "", closing, "", signature, ""].join("\n");

  return {
    greeting,
    paragraphs,
    closing,
    signature,
    allSkipped: false,
    hasGoldBorder,
    values: vals ?? null,
    plainText,
  };
}
