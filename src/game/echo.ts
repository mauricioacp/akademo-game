import type { GameState, PromptId, ReflectionAnswer } from "./types";

function truncateClean(text: string, maxLen: number): string {
  const trimmed = text.trim();
  if (trimmed.length <= maxLen) return trimmed;
  const slice = trimmed.slice(0, Math.max(1, maxLen - 1)).trimEnd();
  return `${slice}…`;
}

export function summarizeAnswer(ans: ReflectionAnswer | undefined): string | null {
  if (!ans || ans.skipped) return null;
  if (ans.text && ans.text.trim().length > 0) return ans.text.trim();
  if (ans.chips && ans.chips.length > 0) return ans.chips.join(" y ");
  return null;
}

export function hasWrittenAnswer(state: GameState, promptId: PromptId): boolean {
  const ans = state.answers[promptId];
  if (!ans || ans.skipped) return false;
  return Boolean(
    (ans.text && ans.text.trim()) ||
      (ans.chips && ans.chips.length > 0) ||
      (ans.secondaryText && ans.secondaryText.trim()) ||
      (ans.secondaryChips && ans.secondaryChips.length > 0) ||
      (ans.tertiaryText && ans.tertiaryText.trim()),
  );
}

export function resolveEchoText(template: string, state: GameState): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawExpr: string) => {
    const parts = rawExpr.split("|");
    const head = parts[0]?.trim() ?? "";
    let maxLen: number | null = null;
    let fallback = "";

    for (let i = 1; i < parts.length; i++) {
      const seg = parts[i] ?? "";
      if (seg.startsWith("max:")) {
        const parsed = Number.parseInt(seg.slice(4), 10);
        if (Number.isFinite(parsed) && parsed > 0) maxLen = parsed;
      } else if (seg.startsWith("fallback:")) {
        fallback = seg.slice(9);
      }
    }

    let resolved: string | null = null;

    if (head === "nombre") {
      resolved = state.name;
    } else if (head === "mask" || head === "choice:mask") {
      resolved = state.choices.maskLabel ?? null;
    } else if (head === "choice:joelEmotion") {
      resolved = state.choices.joelEmotion ?? null;
    } else if (head === "choice:maruSeedLine") {
      resolved =
        state.choices.maruSeed === "now"
          ? "Ya sé qué quiero hacer: voy a llevarla al patio para sembrarla. Con su tierra y con la mía."
          : "Voy a dejar la bolsita en el patio con un farol al lado, para cuando sea el momento. También esperar es querer.";
    } else if (head === "share:reaction") {
      const sp = state.choices.sharedPrompt;
      if (sp && sp !== "none") {
        const summary = summarizeAnswer(state.answers[sp]);
        if (summary) {
          resolved = `Me quedo con lo que acabas de leer: «${truncateClean(summary, 95)}». Gracias por compartirlo.`;
        }
      }
      if (!resolved) {
        resolved = "Y también se agradece compartir el silencio alrededor del fuego.";
      }
    } else if (head === "r5b:sombraReply") {
      const summary = summarizeAnswer(state.answers.r5b_autocompasion);
      resolved = summary
        ? `«${truncateClean(summary, 110)}» … Nadie me había hablado así.`
        : "No hace falta decirlo en alto. Con haber venido hasta aquí basta.";
    } else if (head === "choice:values") {
      resolved = state.choices.values ? state.choices.values.join(", ") : null;
    } else if (head === "v1") {
      resolved = state.choices.values?.[0] ?? null;
    } else if (head === "v2") {
      resolved = state.choices.values?.[1] ?? null;
    } else if (head === "v3") {
      resolved = state.choices.values?.[2] ?? null;
    } else if (head.startsWith("answer:")) {
      const key = head.slice("answer:".length);
      if (key === "r2_emociones") {
        const ans = state.answers.r2_enfado;
        resolved = ans && !ans.skipped && ans.chips?.length ? ans.chips.join(" y ") : null;
      } else if (key === "r2_necesidad") {
        const ans = state.answers.r2_enfado;
        if (ans && !ans.skipped) {
          resolved =
            ans.secondaryText?.trim() ||
            (ans.secondaryChips?.length ? ans.secondaryChips.join(", ") : null);
        }
      } else if (key === "r2_manos") {
        const ans = state.answers.r2_enfado;
        resolved = ans && !ans.skipped && ans.tertiaryText?.trim() ? ans.tertiaryText.trim() : null;
      } else if (key === "r3_no") {
        const ans = state.answers.r3_valores;
        resolved = ans && !ans.skipped && ans.secondaryText?.trim() ? ans.secondaryText.trim() : null;
      } else if (key === "r6b_cuando") {
        const ans = state.answers.r6b_un_paso;
        resolved = ans && !ans.skipped && ans.text?.trim() ? ans.text.trim() : null;
      } else if (key === "r6b_voy") {
        const ans = state.answers.r6b_un_paso;
        resolved = ans && !ans.skipped && ans.secondaryText?.trim() ? ans.secondaryText.trim() : null;
      } else {
        resolved = summarizeAnswer(state.answers[key as PromptId]);
      }
    }

    const finalText = resolved && resolved.length > 0 ? resolved : fallback;
    return maxLen !== null ? truncateClean(finalText, maxLen) : finalText;
  });
}
