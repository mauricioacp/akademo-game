import { MASK_OPTIONS, type MaskOption } from "../../content/masks";
import type { GardenAudio } from "../audio/audio";
import type { MaskId } from "../game/types";
import type { GameAssets } from "../render/assets";
import { drawAtlasFrameToCanvas } from "./pixelSprite";

export interface MaskPickResult {
  id: MaskId;
  label: string;
}

export class MaskPickerOverlay {
  private root: HTMLElement;
  private listEl: HTMLElement;
  private customInput: HTMLInputElement;
  private customBtn: HTMLButtonElement;
  private audio: GardenAudio;
  private resolveFn: ((res: MaskPickResult) => void) | null = null;

  constructor(mount: HTMLElement, audio: GardenAudio) {
    this.audio = audio;
    this.root = document.createElement("div");
    this.root.className = "modal-backdrop hidden";
    this.root.setAttribute("role", "dialog");
    this.root.setAttribute("aria-modal", "true");
    this.root.innerHTML = `
      <div class="menu-card mask-picker-card" data-testid="mask-picker-modal">
        <span class="badge-teal">La galería de máscaras</span>
        <h2>¿Qué máscara dejas hoy en este pedestal?</h2>
        <p class="muted-copy">Se quedará aquí mientras caminas por el jardín.</p>
        <div class="mask-options-grid" data-testid="mask-options"></div>
        <div class="cardsort-custom">
          <label for="custom-mask-input">Otra máscara:</label>
          <input id="custom-mask-input" type="text" maxlength="42" placeholder="La de quien..." />
          <button type="button" class="btn-secondary" data-testid="mask-custom-submit">Dejar esta</button>
        </div>
      </div>
    `;

    this.listEl = this.root.querySelector(".mask-options-grid")!;
    this.customInput = this.root.querySelector("#custom-mask-input")!;
    this.customBtn = this.root.querySelector('[data-testid="mask-custom-submit"]')!;

    this.customBtn.addEventListener("click", () => {
      const val = this.customInput.value.trim();
      if (!val || !this.resolveFn) return;
      this.pick({ id: "otra", label: val });
    });

    mount.appendChild(this.root);
  }

  get isOpen(): boolean {
    return this.resolveFn !== null;
  }

  open(assets: GameAssets): Promise<MaskPickResult> {
    this.listEl.innerHTML = "";
    this.customInput.value = "";

    for (const opt of MASK_OPTIONS) {
      if (opt.id === "otra") continue;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mask-choice-btn";
      btn.dataset.testid = `mask-option-${opt.id}`;

      const icon = document.createElement("canvas");
      icon.className = "pixel-canvas";
      const f = assets.propsFrames[opt.propFrame];
      if (f) drawAtlasFrameToCanvas(icon, assets.propsCanvas, f, 3);

      const span = document.createElement("span");
      span.textContent = opt.label;
      btn.append(icon, span);
      btn.addEventListener("click", () => this.pickFromOption(opt));
      this.listEl.appendChild(btn);
    }

    this.root.classList.remove("hidden");
    return new Promise((resolve) => {
      this.resolveFn = resolve;
    });
  }

  private pickFromOption(opt: MaskOption): void {
    this.pick({ id: opt.id, label: opt.shortLabel });
  }

  private pick(res: MaskPickResult): void {
    if (!this.resolveFn) return;
    this.audio.playSfx("mask_place");
    this.root.classList.add("hidden");
    const done = this.resolveFn;
    this.resolveFn = null;
    done(res);
  }
}
