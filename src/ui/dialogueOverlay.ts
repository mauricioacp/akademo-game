import { TEXT_SPEED_CPS } from "../tuning";
import type { GardenAudio } from "../audio/audio";
import { resolveEchoText } from "../game/echo";
import type {
  CharacterId,
  DialogueChoice,
  DialogueLine,
  DialogueStep,
  GameState,
} from "../game/types";
import type { GameAssets } from "../render/assets";
import { renderPortraitCanvas } from "./pixelSprite";

const DEFAULT_NAMES: Record<CharacterId | "narrator", string> = {
  player: "Tú",
  vera: "Vera",
  dani: "Dani",
  joel: "Joel",
  ainhoa: "Ainhoa",
  maru: "Maru",
  leo: "Leo",
  sombra: "Tu sombra",
  narrator: "",
};

export interface DialogueHooks {
  onZoomChange?: (active: boolean) => void;
  onShake?: () => void;
}

export class DialogueOverlay {
  private root: HTMLElement;
  private portraitCanvas: HTMLCanvasElement;
  private portraitWrap: HTMLElement;
  private nameEl: HTMLElement;
  private textEl: HTMLElement;
  private choicesEl: HTMLElement;
  private hintEl: HTMLElement;

  private active = false;
  private queue: DialogueStep[] = [];
  private currentLine: DialogueLine | null = null;
  private fullText = "";
  private shownChars = 0;
  private charAccum = 0;
  private tickCounter = 0;
  private waitingChoices: DialogueChoice[] | null = null;
  private selectedChoiceIdx = 0;
  private silenceTimer = 0;
  private resolveRun: (() => void) | null = null;

  private state: GameState | null = null;
  private assets: GameAssets | null = null;
  private audio: GardenAudio;
  private hooks: DialogueHooks;

  constructor(mount: HTMLElement, audio: GardenAudio, hooks: DialogueHooks = {}) {
    this.audio = audio;
    this.hooks = hooks;

    this.root = document.createElement("div");
    this.root.className = "dlg-overlay hidden";
    this.root.setAttribute("role", "dialog");
    this.root.setAttribute("aria-live", "polite");
    this.root.innerHTML = `
      <div class="dlg-box" data-testid="dialogue-box">
        <div class="dlg-portrait-wrap">
          <canvas class="dlg-portrait pixel-canvas"></canvas>
        </div>
        <div class="dlg-content">
          <div class="dlg-nameplate" data-testid="dialogue-speaker"></div>
          <p class="dlg-text" data-testid="dialogue-text"></p>
          <div class="dlg-choices" data-testid="dialogue-choices"></div>
          <div class="dlg-hint">Pulsa E / Enter o haz clic para continuar</div>
        </div>
      </div>
    `;

    this.portraitWrap = this.root.querySelector(".dlg-portrait-wrap")!;
    this.portraitCanvas = this.root.querySelector(".dlg-portrait")!;
    this.nameEl = this.root.querySelector(".dlg-nameplate")!;
    this.textEl = this.root.querySelector(".dlg-text")!;
    this.choicesEl = this.root.querySelector(".dlg-choices")!;
    this.hintEl = this.root.querySelector(".dlg-hint")!;

    this.root.addEventListener("click", (e) => {
      if (!this.active) return;
      if ((e.target as HTMLElement).closest(".dlg-choice-btn")) return;
      this.handleAdvance();
    });

    window.addEventListener("keydown", this.onKeyDown);
    mount.appendChild(this.root);
  }

  destroy(): void {
    window.removeEventListener("keydown", this.onKeyDown);
    this.root.remove();
  }

  get isOpen(): boolean {
    return this.active;
  }

  run(steps: DialogueStep[], state: GameState, assets: GameAssets): Promise<void> {
    this.state = state;
    this.assets = assets;
    this.queue = [...steps];
    this.active = true;
    this.waitingChoices = null;
    this.silenceTimer = 0;
    this.root.classList.remove("hidden");

    return new Promise((resolve) => {
      this.resolveRun = resolve;
      void this.advanceQueue();
    });
  }

  update(dt: number): void {
    if (!this.active || !this.state) return;

    if (this.silenceTimer > 0) {
      this.silenceTimer -= dt;
      if (this.silenceTimer <= 0) {
        this.silenceTimer = 0;
        void this.advanceQueue();
      }
      return;
    }

    if (this.currentLine && this.shownChars < this.fullText.length) {
      const cps = TEXT_SPEED_CPS[this.state.settings.textSpeed];
      this.charAccum += dt * cps;
      const step = Math.floor(this.charAccum);
      if (step > 0) {
        this.charAccum -= step;
        const nextChars = Math.min(this.fullText.length, this.shownChars + step);
        if (nextChars > this.shownChars) {
          this.tickCounter += nextChars - this.shownChars;
          if (this.tickCounter >= 2) {
            this.tickCounter = 0;
            this.audio.playDialogueTick(this.currentLine.speaker);
          }
        }
        this.shownChars = nextChars;
        this.textEl.textContent = this.fullText.slice(0, this.shownChars);
        if (this.shownChars >= this.fullText.length) {
          this.onLineFinishedTyping();
        }
      }
    }
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (!this.active) return;
    if (e.target instanceof HTMLElement && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) {
      return;
    }

    if (this.waitingChoices && this.shownChars >= this.fullText.length) {
      if (e.code === "ArrowUp" || e.code === "KeyW") {
        e.preventDefault();
        this.selectedChoiceIdx =
          (this.selectedChoiceIdx - 1 + this.waitingChoices.length) % this.waitingChoices.length;
        this.highlightChoice();
        this.audio.playSfx("ui_select");
        return;
      }
      if (e.code === "ArrowDown" || e.code === "KeyS") {
        e.preventDefault();
        this.selectedChoiceIdx = (this.selectedChoiceIdx + 1) % this.waitingChoices.length;
        this.highlightChoice();
        this.audio.playSfx("ui_select");
        return;
      }
      if (e.code === "KeyE" || e.code === "Enter" || e.code === "Space") {
        e.preventDefault();
        const choice = this.waitingChoices[this.selectedChoiceIdx];
        if (choice) this.pickChoice(choice);
        return;
      }
      return;
    }

    if (e.code === "KeyE" || e.code === "Enter" || e.code === "Space") {
      e.preventDefault();
      this.handleAdvance();
    }
  };

  private handleAdvance(): void {
    if (this.silenceTimer > 0) {
      // Allow skipping silence after 0.6 s so players aren't trapped if impatient
      if (this.silenceTimer < 2.4) {
        this.silenceTimer = 0;
        void this.advanceQueue();
      }
      return;
    }
    if (this.currentLine && this.shownChars < this.fullText.length) {
      this.shownChars = this.fullText.length;
      this.textEl.textContent = this.fullText;
      this.onLineFinishedTyping();
      return;
    }
    if (this.waitingChoices) return;
    void this.advanceQueue();
  }

  private async advanceQueue(): Promise<void> {
    this.choicesEl.innerHTML = "";
    this.waitingChoices = null;

    while (this.queue.length > 0) {
      const next = this.queue.shift()!;
      if (next.type === "action") {
        await next.run();
        continue;
      }
      if (next.type === "silence") {
        this.currentLine = null;
        this.fullText = next.caption ?? "…";
        this.shownChars = this.fullText.length;
        this.portraitWrap.classList.add("hidden");
        this.nameEl.classList.add("hidden");
        this.textEl.textContent = this.fullText;
        this.textEl.classList.add("dlg-silence");
        this.hintEl.textContent = "Un momento en silencio…";
        this.silenceTimer = next.durationMs / 1000;
        return;
      }
      if (next.type === "line") {
        this.showLine(next.line, null);
        return;
      }
      if (next.type === "choice") {
        if (next.prompt) {
          this.showLine(next.prompt, next.choices);
        } else {
          this.currentLine = null;
          this.fullText = "";
          this.shownChars = 0;
          this.waitingChoices = next.choices;
          this.renderChoices(next.choices);
        }
        return;
      }
    }

    this.finish();
  }

  private showLine(line: DialogueLine, choicesAfter: DialogueChoice[] | null): void {
    if (!this.state || !this.assets) return;
    this.currentLine = line;
    this.waitingChoices = choicesAfter;
    this.textEl.classList.remove("dlg-silence");

    const resolved = resolveEchoText(line.text, this.state);
    this.fullText = resolved;
    this.shownChars = this.state.settings.textSpeed === "instant" ? resolved.length : 0;
    this.charAccum = 0;
    this.tickCounter = 0;

    if (line.speaker === "narrator") {
      this.portraitWrap.classList.add("hidden");
      this.nameEl.classList.add("hidden");
    } else {
      this.portraitWrap.classList.remove("hidden");
      this.nameEl.classList.remove("hidden");
      renderPortraitCanvas(this.portraitCanvas, this.assets, line.speaker, line.expr ?? 0, 2);
      const displayName =
        line.name ?? (line.speaker === "player" ? this.state.name : DEFAULT_NAMES[line.speaker]);
      this.nameEl.textContent = displayName;
      this.nameEl.classList.toggle("is-vera", line.speaker === "vera");
      this.nameEl.classList.toggle("is-sombra", line.speaker === "sombra");
    }

    this.hooks.onZoomChange?.(Boolean(line.zoom));
    if (line.shake) this.hooks.onShake?.();
    line.onShow?.();

    this.textEl.textContent = this.fullText.slice(0, this.shownChars);
    this.hintEl.textContent = choicesAfter
      ? "Elige una respuesta"
      : "Pulsa E / Enter o haz clic para continuar";

    if (this.shownChars >= this.fullText.length) {
      this.onLineFinishedTyping();
    }
  }

  private onLineFinishedTyping(): void {
    if (this.waitingChoices) {
      this.renderChoices(this.waitingChoices);
    }
  }

  private renderChoices(choices: DialogueChoice[]): void {
    if (!this.state) return;
    this.selectedChoiceIdx = 0;
    this.choicesEl.innerHTML = "";
    this.hintEl.textContent = "↑/↓ y Enter o haz clic";

    choices.forEach((choice, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "dlg-choice-btn";
      btn.dataset.index = String(idx);
      btn.dataset.testid = `dialogue-choice-${idx}`;
      const labelText = resolveEchoText(choice.label, this.state!);
      btn.innerHTML = `<span class="dlg-chispa" aria-hidden="true">✦</span><span>${escapeHtml(labelText)}</span>`;
      btn.addEventListener("mouseenter", () => {
        this.selectedChoiceIdx = idx;
        this.highlightChoice();
      });
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.pickChoice(choice);
      });
      this.choicesEl.appendChild(btn);
    });

    this.highlightChoice();
  }

  private highlightChoice(): void {
    const btns = this.choicesEl.querySelectorAll<HTMLButtonElement>(".dlg-choice-btn");
    btns.forEach((b, i) => {
      b.classList.toggle("selected", i === this.selectedChoiceIdx);
    });
  }

  private pickChoice(choice: DialogueChoice): void {
    this.audio.playSfx("chispa");
    this.waitingChoices = null;
    this.choicesEl.innerHTML = "";
    choice.action?.();
    const extraSteps = choice.buildNext ? choice.buildNext() : choice.next;
    if (extraSteps && extraSteps.length > 0) {
      this.queue = [...extraSteps, ...this.queue];
    }
    void this.advanceQueue();
  }

  private finish(): void {
    this.active = false;
    this.currentLine = null;
    this.waitingChoices = null;
    this.hooks.onZoomChange?.(false);
    this.root.classList.add("hidden");
    const done = this.resolveRun;
    this.resolveRun = null;
    done?.();
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
