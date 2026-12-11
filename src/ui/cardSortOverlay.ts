import { VALUE_CARDS } from "../../content/masks";
import type { GardenAudio } from "../audio/audio";

export class CardSortOverlay {
  private root: HTMLElement;
  private slotsEl: HTMLElement;
  private gridEl: HTMLElement;
  private customInput: HTMLInputElement;
  private customBtn: HTMLButtonElement;
  private confirmBtn: HTMLButtonElement;
  private audio: GardenAudio;
  private selected: string[] = [];
  private resolveFn: ((values: [string, string, string]) => void) | null = null;

  constructor(mount: HTMLElement, audio: GardenAudio) {
    this.audio = audio;
    this.root = document.createElement("div");
    this.root.className = "modal-backdrop hidden";
    this.root.setAttribute("role", "dialog");
    this.root.setAttribute("aria-modal", "true");
    this.root.innerHTML = `
      <div class="cardsort-panel" data-testid="cardsort-modal">
        <div class="cardsort-head">
          <span class="badge-teal">El valor de los valores</span>
          <h2>Elige tres. No los más bonitos: los tuyos.</h2>
          <p class="muted-copy">Solo caben tres faroles en tus manos. Lo que elijas dará nombre a tres brotes del huerto.</p>
        </div>
        <div class="cardsort-slots" data-testid="cardsort-slots"></div>
        <div class="cardsort-grid" data-testid="cardsort-grid"></div>
        <div class="cardsort-custom">
          <label for="custom-value-input">Otro valor propio:</label>
          <input id="custom-value-input" type="text" maxlength="22" placeholder="Escribe uno si falta..." />
          <button type="button" class="btn-secondary" data-testid="cardsort-add-custom">Añadir</button>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn-primary" disabled data-testid="cardsort-confirm">Encender estos tres</button>
        </div>
      </div>
    `;
    this.slotsEl = this.root.querySelector(".cardsort-slots")!;
    this.gridEl = this.root.querySelector(".cardsort-grid")!;
    this.customInput = this.root.querySelector("#custom-value-input")!;
    this.customBtn = this.root.querySelector('[data-testid="cardsort-add-custom"]')!;
    this.confirmBtn = this.root.querySelector('[data-testid="cardsort-confirm"]')!;

    this.customBtn.addEventListener("click", () => {
      const val = this.customInput.value.trim();
      if (!val || this.selected.includes(val) || this.selected.length >= 3) return;
      this.audio.playSfx("lantern_ignite");
      this.selected.push(val);
      this.customInput.value = "";
      this.render();
    });

    this.confirmBtn.addEventListener("click", () => {
      if (this.selected.length !== 3 || !this.resolveFn) return;
      this.audio.playSfx("bloom_chime");
      const out: [string, string, string] = [
        this.selected[0]!,
        this.selected[1]!,
        this.selected[2]!,
      ];
      this.root.classList.add("hidden");
      const done = this.resolveFn;
      this.resolveFn = null;
      done(out);
    });

    mount.appendChild(this.root);
  }

  get isOpen(): boolean {
    return this.resolveFn !== null;
  }

  open(initial?: [string, string, string]): Promise<[string, string, string]> {
    this.selected = initial ? [...initial] : [];
    this.root.classList.remove("hidden");
    this.render();
    return new Promise((resolve) => {
      this.resolveFn = resolve;
    });
  }

  private toggleCard(val: string): void {
    const idx = this.selected.indexOf(val);
    if (idx >= 0) {
      this.selected.splice(idx, 1);
      this.audio.playSfx("ui_select");
    } else if (this.selected.length < 3) {
      this.selected.push(val);
      this.audio.playSfx("lantern_ignite");
    }
    this.render();
  }

  private render(): void {
    this.slotsEl.innerHTML = "";
    for (let i = 0; i < 3; i++) {
      const slot = document.createElement("div");
      const val = this.selected[i];
      slot.className = `lantern-slot ${val ? "filled" : ""}`;
      slot.innerHTML = val
        ? `<span class="slot-icon">✦</span><span>${val}</span>`
        : `<span class="slot-empty">Farol ${i + 1}</span>`;
      if (val) {
        slot.title = "Haz clic para quitar";
        slot.addEventListener("click", () => this.toggleCard(val));
      }
      this.slotsEl.appendChild(slot);
    }

    this.gridEl.innerHTML = "";
    for (const val of VALUE_CARDS) {
      const btn = document.createElement("button");
      btn.type = "button";
      const chosen = this.selected.includes(val);
      btn.className = `value-card ${chosen ? "selected" : ""}`;
      btn.dataset.testid = `value-card-${val.toLowerCase().replace(/\s+/g, "-")}`;
      btn.textContent = val;
      btn.disabled = !chosen && this.selected.length >= 3;
      btn.addEventListener("click", () => this.toggleCard(val));
      this.gridEl.appendChild(btn);
    }

    this.confirmBtn.disabled = this.selected.length !== 3;
  }
}
