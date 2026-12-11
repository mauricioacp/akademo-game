import { describe, expect, it } from "vitest";
import {
  computeLetterAccompanyLine,
  didDaniReadPoem,
  getJoelThistleVariant,
  getPeerFinaleLine,
  resolveMaruSeedChoice,
  shouldRioStopFlowing,
} from "./accompany";
import { buildLetterIcs } from "./exportLetter";
import { buildLetter } from "./letter";
import { createInitialState } from "./state";

describe("ending letter & export & accompaniment outcomes", () => {
  it("generates the gentle all-skipped letter when player skips every reflection", () => {
    const state = createInitialState("Andrea");
    const letter = buildLetter(state, new Date("2026-12-11T12:00:00Z"));
    expect(letter.allSkipped).toBe(true);
    expect(letter.plainText).toContain(
      "Hola, Andrea: esta noche caminaste sin escribir nada, y también eso es un punto de partida.",
    );
    expect(letter.plainText).not.toContain("undefined");
  });

  it("generates full personalized letter with gold border when all answers & 7 notas exist", () => {
    const state = createInitialState("Noa");
    state.found.notas = [1, 2, 3, 4, 5, 6, 7];
    state.choices.maskLabel = "quien no molesta";
    state.choices.values = ["Libertad", "Crear", "Amistad"];
    state.accompany = {
      dani: "escuchar",
      joel: "preguntar",
      ainhoa: "preguntar",
      maru: "escuchar",
      vera: "preguntar",
    };
    state.answers = {
      r0_partida: { chips: ["Con muchas preguntas"], skipped: false, at: "2026-12-11T12:00:00Z" },
      r1_cuando_nadie: { text: "canto en la ducha", skipped: false, at: "2026-12-11T12:00:00Z" },
      r2_enfado: {
        chips: ["tristeza", "impotencia"],
        secondaryChips: ["que me escucharan"],
        tertiaryText: "decir cómo me siento sin gritar",
        skipped: false,
        at: "2026-12-11T12:00:00Z",
      },
      r3_valores: {
        text: "El sábado dibujando",
        secondaryText: "quedar por compromiso",
        skipped: false,
        at: "2026-12-11T12:00:00Z",
      },
      r4_historia: { text: "que sé pedir ayuda", skipped: false, at: "2026-12-11T12:00:00Z" },
      r5a_talento: { chips: ["escuchar"], skipped: false, at: "2026-12-11T12:00:00Z" },
      r5b_autocompasion: {
        text: "gracias por intentar protegerme",
        skipped: false,
        at: "2026-12-11T12:00:00Z",
      },
      r6a_nota: { text: "no tengas prisa por tener respuestas", skipped: false, at: "2026-12-11T12:00:00Z" },
      r6b_un_paso: {
        text: "note que voy a decir sí sin pensarlo",
        secondaryText: "decir déjame que lo mire",
        skipped: false,
        at: "2026-12-11T12:00:00Z",
      },
    };

    const letter = buildLetter(state, new Date("2026-12-11T12:00:00Z"));
    expect(letter.allSkipped).toBe(false);
    expect(letter.hasGoldBorder).toBe(true);
    expect(letter.plainText).toContain("Hola, Noa:");
    expect(letter.plainText).toContain("«Con muchas preguntas»");
    expect(letter.plainText).toContain("quien no molesta");
    expect(letter.plainText).toContain("«canto en la ducha»");
    expect(letter.plainText).toContain("tristeza y impotencia");
    expect(letter.plainText).toContain("Libertad, Crear y Amistad");
    expect(letter.plainText).toContain("«quedar por compromiso»");
    expect(letter.plainText).toContain("«que sé pedir ayuda»");
    expect(letter.plainText).toContain("escuchar");
    expect(letter.plainText).toContain("«gracias por intentar protegerme»");
    expect(letter.plainText).toContain("cuando note que voy a decir sí sin pensarlo, voy a decir déjame que lo mire");
    expect(letter.plainText).toContain("«no tengas prisa por tener respuestas»");
    expect(letter.plainText).toContain("No es un diploma. Es un punto de partida nuevo.");
  });

  it("exports valid 30-day .ics reminder", () => {
    const state = createInitialState("Noa");
    const now = new Date("2026-12-11T12:00:00Z");
    const ics = buildLetterIcs(state, now);
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("SUMMARY:Releer mi carta del Jardín de Akademo");
    expect(ics).toContain("DTSTART;VALUE=DATE:20270110");
    expect(ics).toContain("END:VCALENDAR");
  });

  it("maps accompaniment choices to world bonuses and observational lines without scores", () => {
    const state = createInitialState("Alex");
    state.accompany.joel = "preguntar";
    state.accompany.dani = "escuchar";
    state.accompany.maru = "escuchar";
    state.accompany.ainhoa = "aconsejar";
    state.choices.maruSeed = "later";

    expect(getJoelThistleVariant(state)).toBe("gold");
    expect(didDaniReadPoem(state)).toBe(true);
    expect(shouldRioStopFlowing(state)).toBe(true);
    expect(getPeerFinaleLine("dani", state)).toContain("poema");
    expect(computeLetterAccompanyLine(state)).toContain("Escuchaste mucho");

    state.accompany.joel = "aconsejar";
    expect(getJoelThistleVariant(state)).toBe("brown");
    expect(resolveMaruSeedChoice("aconsejar")).toBe("now");
    expect(resolveMaruSeedChoice("quitar_hierro")).toBe("later");
    expect(resolveMaruSeedChoice("preguntar", () => 0.1)).toBe("now");
    expect(resolveMaruSeedChoice("preguntar", () => 0.9)).toBe("later");
  });
});
