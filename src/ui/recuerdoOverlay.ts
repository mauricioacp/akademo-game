import type { RecuerdoDef } from "../../content/recuerdos";
import type { GardenAudio } from "../audio/audio";

export class RecuerdoOverlay {
  private root: HTMLElement;
  private titleEl: HTMLElement;
  private imgEl: HTMLImageElement;
  private captionEl: HTMLElement;
  private subEl: HTMLElement;
  private btnEl: HTMLButtonElement;
  private audio: GardenAudio;
  private resolveFn: (() => void) | null = null;

  constructor(mount: HTMLElement, audio: GardenAudio) {
    this.audio = audio;
    this.root = document.createElement("div");
    this.root.className = "modal-backdrop hidden";
    this.root.setAttribute("role", "dialog");
    this.root.setAttribute("aria-modal", "true");
    this.root.innerHTML = `
      <div class="recuerdo-card" data-testid="recuerdo-modal">
        <div class="recuerdo-header">
          <span class="recuerdo-tag">Recuerdo</span>
          <h2 class="recuerdo-title"></h2>
        </div>
        <div class="recuerdo-strip-wrap">
          <img class="recuerdo-strip pixel-img" alt="Escena del recuerdo en tres viñetas" />
        </div>
        <p class="recuerdo-caption"></p>
        <p class="recuerdo-sub hidden"></p>
        <div class="modal-actions">
          <button type="button" class="btn-primary" data-testid="recuerdo-close">Guardar en el cuaderno</button>
        </div>
      </div>
    `;
    this.titleEl = this.root.querySelector(".recuerdo-title")!;
    this.imgEl = this.root.querySelector(".recuerdo-strip")!;
    this.captionEl = this.root.querySelector(".recuerdo-caption")!;
    this.subEl = this.root.querySelector(".recuerdo-sub")!;
    this.btnEl = this.root.querySelector(".btn-primary")!;

    this.btnEl.addEventListener("click", () => this.close());
    window.addEventListener("keydown", (e) => {
      if (!this.resolveFn) return;
      if (e.code === "Escape" || e.code === "Enter" || e.code === "KeyE" || e.code === "Space") {
        e.preventDefault();
        this.close();
      }
    });

    mount.appendChild(this.root);
  }

  get isOpen(): boolean {
    return this.resolveFn !== null;
  }

  show(def: RecuerdoDef, overrideCaption?: string, extraNote?: string): Promise<void> {
    this.audio.playSfx("recuerdo");
    this.titleEl.textContent = def.title;
    this.imgEl.src = def.stripSrc;
    this.captionEl.textContent = overrideCaption ?? def.caption;
    if (extraNote) {
      this.subEl.textContent = extraNote;
      this.subEl.classList.remove("hidden");
    } else {
      this.subEl.classList.add("hidden");
    }
    this.root.classList.remove("hidden");
    this.btnEl.focus();

    return new Promise((resolve) => {
      this.resolveFn = resolve;
    });
  }

  private close(): void {
    if (!this.resolveFn) return;
    this.audio.playSfx("page_turn");
    this.root.classList.add("hidden");
    const done = this.resolveFn;
    this.resolveFn = null;
    done();
  }
}
