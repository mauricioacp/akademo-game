import type { GardenAudio } from "../audio/audio";
import {
  downloadLetterIcs,
  downloadLetterPng,
  downloadLetterTxt,
} from "../game/exportLetter";
import { buildLetter } from "../game/letter";
import { VALUE_DEFS } from "../game/state";
import type { GameState } from "../game/types";
import type { GameAssets } from "../render/assets";
import { drawAtlasFrameToCanvas } from "./pixelSprite";

export class LetterOverlay {
  private root: HTMLElement;
  private paperEl: HTMLElement;
  private contentEl: HTMLElement;
  private bedsEl: HTMLElement;
  private statusEl: HTMLElement;
  private continueBtn: HTMLButtonElement;
  private audio: GardenAudio;
  private state: GameState | null = null;
  private assets: GameAssets | null = null;
  private resolveFn: (() => void) | null = null;

  constructor(mount: HTMLElement, audio: GardenAudio) {
    this.audio = audio;
    this.root = document.createElement("div");
    this.root.className = "modal-backdrop hidden letter-backdrop";
    this.root.setAttribute("role", "dialog");
    this.root.setAttribute("aria-modal", "true");
    this.root.innerHTML = `
      <div class="letter-shell" data-testid="letter-modal">
        <article class="letter-paper" data-testid="letter-paper">
          <div class="letter-header">
            <span class="letter-kicker">EL JARDÍN DE AKADEMO</span>
            <h2>Un nuevo punto de partida</h2>
          </div>
          <div class="letter-content" data-testid="letter-content"></div>
          <div class="letter-beds" data-testid="letter-beds"></div>
        </article>
        <div class="letter-toolbar no-print">
          <p class="letter-privacy">Es tuya. Compártela solo si quieres.</p>
          <div class="letter-export-row">
            <button type="button" class="btn-secondary" data-testid="letter-export-png">Descargar imagen</button>
            <button type="button" class="btn-secondary" data-testid="letter-export-txt">Descargar texto</button>
            <button type="button" class="btn-secondary" data-testid="letter-copy">Copiar</button>
            <button type="button" class="btn-secondary" data-testid="letter-print">Imprimir</button>
            <button type="button" class="btn-secondary" data-testid="letter-ics">Recordármelo en un mes</button>
          </div>
          <p class="letter-status" aria-live="polite"></p>
          <div class="modal-actions">
            <button type="button" class="btn-primary" data-testid="letter-continue">Seguir hacia la verja</button>
          </div>
        </div>
      </div>
    `;

    this.paperEl = this.root.querySelector(".letter-paper")!;
    this.contentEl = this.root.querySelector(".letter-content")!;
    this.bedsEl = this.root.querySelector(".letter-beds")!;
    this.statusEl = this.root.querySelector(".letter-status")!;
    this.continueBtn = this.root.querySelector('[data-testid="letter-continue"]')!;

    this.root.querySelector('[data-testid="letter-export-png"]')!.addEventListener("click", async () => {
      if (!this.state || !this.assets) return;
      this.audio.playSfx("ink_save");
      await downloadLetterPng(this.state, {
        uiCanvas: this.assets.uiCanvas,
        uiFrames: this.assets.uiFrames,
        propsCanvas: this.assets.propsCanvas,
        propsFrames: this.assets.propsFrames,
      });
      this.statusEl.textContent = "Imagen guardada (1080×1350 PNG).";
    });

    this.root.querySelector('[data-testid="letter-export-txt"]')!.addEventListener("click", () => {
      if (!this.state) return;
      this.audio.playSfx("page_turn");
      downloadLetterTxt(this.state);
      this.statusEl.textContent = "Archivo de texto descargado (.txt).";
    });

    this.root.querySelector('[data-testid="letter-copy"]')!.addEventListener("click", async () => {
      if (!this.state) return;
      const letter = buildLetter(this.state);
      try {
        await navigator.clipboard.writeText(letter.plainText);
        this.statusEl.textContent = "Carta copiada al portapapeles.";
      } catch {
        this.statusEl.textContent = "No se pudo copiar automáticamente; usa «Descargar texto».";
      }
      this.audio.playSfx("chispa");
    });

    this.root.querySelector('[data-testid="letter-print"]')!.addEventListener("click", () => {
      this.audio.playSfx("page_turn");
      window.print();
    });

    this.root.querySelector('[data-testid="letter-ics"]')!.addEventListener("click", () => {
      if (!this.state) return;
      this.audio.playSfx("chispa");
      downloadLetterIcs(this.state);
      this.statusEl.textContent = "Recordatorio descargado para dentro de 30 días (.ics).";
    });

    this.continueBtn.addEventListener("click", () => {
      this.audio.playSfx("page_turn");
      this.root.classList.add("hidden");
      const done = this.resolveFn;
      this.resolveFn = null;
      done?.();
    });

    mount.appendChild(this.root);
  }

  get isOpen(): boolean {
    return this.resolveFn !== null;
  }

  open(state: GameState, assets: GameAssets, continueLabel = "Seguir hacia la verja"): Promise<void> {
    this.state = state;
    this.assets = assets;
    this.audio.playSfx("bloom_chime");
    const letter = buildLetter(state);

    this.paperEl.classList.toggle("gold-border", letter.hasGoldBorder);
    this.statusEl.textContent = "";
    this.continueBtn.textContent = continueLabel;

    const parts: string[] = [];
    if (!letter.allSkipped) {
      parts.push(`<p class="letter-greeting">${escapeHtml(letter.greeting)}</p>`);
    }
    for (const p of letter.paragraphs) {
      parts.push(`<p>${escapeHtml(p)}</p>`);
    }
    parts.push(
      `<p class="letter-closing">${escapeHtml(letter.closing).replace(/\n/g, "<br />")}</p>`,
    );
    parts.push(`<p class="letter-signature">${escapeHtml(letter.signature)}</p>`);

    if (letter.values) {
      parts.push(
        `<div class="letter-values">${letter.values.map((v) => `<span>${escapeHtml(v)}</span>`).join("")}</div>`,
      );
    }

    this.contentEl.innerHTML = parts.join("");

    // Render pixel strip of your 7 bloomed flowers + Vera's lantern
    this.bedsEl.innerHTML = "";
    for (const v of VALUE_DEFS) {
      const stage = state.beds[v.id];
      const item = document.createElement("div");
      item.className = "letter-bed-item";
      const c = document.createElement("canvas");
      c.className = "pixel-canvas";
      const fk =
        stage >= 2
          ? `${v.flowerId}_bloom`
          : stage === 1
            ? `${v.flowerId}_bud`
            : `${v.flowerId}_sprout`;
      const f = assets.propsFrames[fk] ?? assets.propsFrames.sprout_dormant;
      if (f) drawAtlasFrameToCanvas(c, assets.propsCanvas, f, 2);
      const span = document.createElement("span");
      span.textContent = v.label;
      item.append(c, span);
      this.bedsEl.appendChild(item);
    }

    const lanternFrame = assets.propsFrames.lantern;
    if (lanternFrame) {
      const lc = document.createElement("canvas");
      lc.className = "pixel-canvas letter-lantern";
      lc.title = "El farol de Vera";
      drawAtlasFrameToCanvas(lc, assets.propsCanvas, lanternFrame, 2);
      this.bedsEl.appendChild(lc);
    }

    this.root.classList.remove("hidden");
    this.continueBtn.focus();

    return new Promise((resolve) => {
      this.resolveFn = resolve;
    });
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
