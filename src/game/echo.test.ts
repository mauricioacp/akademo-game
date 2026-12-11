import { describe, expect, it } from "vitest";
import { resolveEchoText } from "./echo";
import { createInitialState } from "./state";

describe("echo token interpolation", () => {
  it("quotes player name, mask, values, and truncated reflections cleanly", () => {
    const state = createInitialState("Sam");
    state.choices.maskLabel = "quien siempre puede";
    state.choices.values = ["Libertad", "Crear", "Honestidad"];
    state.answers.r1_cuando_nadie = {
      text: "bailo en calcetines cuando pongo la música alta y nadie está en casa",
      skipped: false,
      at: "2026-12-11T12:00:00.000Z",
    };

    expect(resolveEchoText("Hola, {nombre}.", state)).toBe("Hola, Sam.");
    expect(resolveEchoText("Llevas «{choice:mask|fallback:una máscara}».", state)).toBe(
      "Llevas «quien siempre puede».",
    );
    expect(resolveEchoText("Tus tres luces: {v1}, {v2} y {v3}.", state)).toBe(
      "Tus tres luces: Libertad, Crear y Honestidad.",
    );

    const truncated = resolveEchoText(
      "Escribiste: «{answer:r1_cuando_nadie|max:30|fallback:algo tuyo}».",
      state,
    );
    expect(truncated).toContain("…»");
    expect(truncated.length).toBeLessThanOrEqual(46);
  });

  it("uses fallback when answer is missing or skipped", () => {
    const state = createInitialState("Alex");
    state.answers.r1_cuando_nadie = { skipped: true, at: "2026-12-11T12:00:00.000Z" };

    expect(
      resolveEchoText(
        "Guardaste: {answer:r1_cuando_nadie|max:60|fallback:lo que prefieres callar}.",
        state,
      ),
    ).toBe("Guardaste: lo que prefieres callar.");

    expect(resolveEchoText("{r5b:sombraReply}", state)).toBe(
      "No hace falta decirlo en alto. Con haber venido hasta aquí basta.",
    );
  });

  it("echoes only the shared reflection in the finale firepit reaction", () => {
    const state = createInitialState("Alex");
    state.answers.r0_partida = {
      chips: ["Con ganas, y con miedo"],
      skipped: false,
      at: "2026-12-11T12:00:00.000Z",
    };
    state.choices.sharedPrompt = "r0_partida";
    expect(resolveEchoText("{share:reaction}", state)).toContain("Con ganas, y con miedo");

    state.choices.sharedPrompt = "none";
    expect(resolveEchoText("{share:reaction}", state)).toContain("silencio alrededor del fuego");
  });
});
