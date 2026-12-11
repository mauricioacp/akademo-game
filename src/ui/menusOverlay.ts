import { DEFAULT_PLAYER_NAME } from "../tuning";
import type { GardenAudio } from "../audio/audio";
import type { GameSettings } from "../game/types";

export interface MenuCallbacks {
  onNewGame: (playerName: string) => void;
  onContinue: () => void;
  onSettingsChanged: (settings: GameSettings) => void;
  onClearAllData: () => void;
  onResumeFromPause: () => void;
  onOpenCuadernoFromPause: () => void;
  onOpenLetterFromPause: () => void;
  onReturnToTitle: () => void;
  onContinueExploringAfterCredits: () => void;
}

export class MenusOverlay {
  private titleRoot: HTMLElement;
  private prologueRoot: HTMLElement;
  private pauseRoot: HTMLElement;
  private settingsRoot: HTMLElement;
  private creditsRoot: HTMLElement;

  private audio: GardenAudio;
  private cb: MenuCallbacks;
  private currentSettings: GameSettings;
  private settingsReturnTo: "title" | "pause" = "title";
  private creditsReturnTo: "title" | "pause" | "epilogue" = "title";

  constructor(mount: HTMLElement, audio: GardenAudio, settings: GameSettings, cb: MenuCallbacks) {
    this.audio = audio;
    this.cb = cb;
    this.currentSettings = { ...settings };

    // 1. Title screen
    this.titleRoot = document.createElement("div");
    this.titleRoot.className = "screen-overlay title-screen";
    this.titleRoot.dataset.testid = "title-screen";
    this.titleRoot.innerHTML = `
      <div class="title-art-frame">
        <img src="assets/title/title_480x270.png" class="title-art pixel-img" alt="El Patio de la Charca al atardecer con la verja entreabierta" />
        <div class="title-top-header">
          <p class="title-subtitle">LA AKADEMIA · UN PASEO DE AUTOCONOCIMIENTO</p>
          <h1>El Jardín de Akademo</h1>
        </div>
        <div class="title-menu-stack">
          <button type="button" class="btn-primary" data-testid="btn-continue">Continuar</button>
          <button type="button" class="btn-primary" data-testid="btn-start">Empezar</button>
          <div class="title-sub-buttons">
            <button type="button" class="btn-secondary" data-testid="btn-title-settings">Ajustes</button>
            <button type="button" class="btn-secondary" data-testid="btn-title-credits">Créditos</button>
          </div>
        </div>
        <div class="title-legal">
          <p class="title-fiction">Personajes y lugares ficticios. Inspirado en el programa de La Akademia.</p>
          <p class="title-support">Esto es un juego, no una terapia. Si algo de lo que remueve pesa demasiado, habla con tu acompañante o con alguien de confianza. En España, si estás pasando por un momento muy difícil, puedes llamar al <strong>024</strong> (o a la línea de apoyo de tu país).</p>
        </div>
      </div>
    `;

    // 2. Prologue black-screen typewriter + name entry
    this.prologueRoot = document.createElement("div");
    this.prologueRoot.className = "screen-overlay prologue-screen hidden";
    this.prologueRoot.dataset.testid = "prologue-screen";
    this.prologueRoot.innerHTML = `
      <div class="prologue-box">
        <div class="prologue-lines" data-testid="prologue-lines"></div>
        <form class="prologue-name-form hidden" data-testid="name-form">
          <label for="player-name-input">¿Cómo te llamas?</label>
          <div class="name-row">
            <input id="player-name-input" type="text" maxlength="24" value="${DEFAULT_PLAYER_NAME}" placeholder="${DEFAULT_PLAYER_NAME}" data-testid="player-name-input" />
            <button type="submit" class="btn-primary" data-testid="name-submit">Entrar por la verja</button>
          </div>
          <p class="muted-copy">Puedes cambiar el nombre o dejar «${DEFAULT_PLAYER_NAME}». No se envía a ningún sitio.</p>
        </form>
      </div>
    `;

    // 3. Pause menu
    this.pauseRoot = document.createElement("div");
    this.pauseRoot.className = "modal-backdrop hidden";
    this.pauseRoot.dataset.testid = "pause-modal";
    this.pauseRoot.innerHTML = `
      <div class="menu-card">
        <span class="badge-teal">Pausa</span>
        <h2>El Jardín de Akademo</h2>
        <div class="menu-stack">
          <button type="button" class="btn-primary" data-testid="pause-resume">Continuar</button>
          <button type="button" class="btn-secondary" data-testid="pause-cuaderno">Abrir cuaderno</button>
          <button type="button" class="btn-secondary hidden" data-testid="pause-letter">Releer mi carta</button>
          <button type="button" class="btn-secondary" data-testid="pause-settings">Ajustes</button>
          <button type="button" class="btn-secondary" data-testid="pause-credits">Créditos</button>
          <button type="button" class="btn-link" data-testid="pause-title">Guardar y volver al título</button>
        </div>
        <p class="muted-copy controls-legend">WASD/Flechas caminar · E/Enter hablar · Mantener Espacio respirar · Tab cuaderno · Esc pausa</p>
      </div>
    `;

    // 4. Settings overlay
    this.settingsRoot = document.createElement("div");
    this.settingsRoot.className = "modal-backdrop hidden";
    this.settingsRoot.dataset.testid = "settings-modal";

    // 5. Credits overlay
    this.creditsRoot = document.createElement("div");
    this.creditsRoot.className = "modal-backdrop hidden";
    this.creditsRoot.dataset.testid = "credits-modal";
    this.creditsRoot.innerHTML = `
      <div class="menu-card credits-card">
        <span class="badge-teal">Créditos</span>
        <h2>El Jardín de Akademo</h2>
        <p>Inspirado en los siete valores y el acompañamiento del programa educativo de <strong>La Akademia</strong> (Fundación Utopika).</p>
        <p class="muted-copy">Personajes y lugares ficticios. «En La Akademia no te damos respuestas. Te damos las preguntas.»</p>
        <ul class="credits-list">
          <li><strong>Tipografías (OFL-1.1):</strong> Pixelify Sans y Figtree, empaquetadas localmente sin peticiones externas.</li>
          <li><strong>Música y sonido:</strong> Banda sonora adaptativa «El Jardín» y efectos sintetizados en tiempo real con Web Audio.</li>
          <li><strong>Privacidad:</strong> Tus respuestas se guardan únicamente en este navegador y no salen de tu dispositivo.</li>
        </ul>
        <p class="support-note-box">Esto es un juego, no una terapia. Si algo de lo que remueve pesa demasiado, habla con tu acompañante o con alguien de confianza. En España, si estás pasando por un momento muy difícil, puedes llamar al <strong>024</strong>.</p>
        <div class="modal-actions">
          <button type="button" class="btn-secondary hidden" data-testid="credits-explore">Seguir paseando por el jardín</button>
          <button type="button" class="btn-primary" data-testid="credits-close">Volver</button>
        </div>
      </div>
    `;

    this.bindTitleEvents();
    this.bindPauseEvents();
    this.bindCreditsEvents();

    mount.append(
      this.titleRoot,
      this.prologueRoot,
      this.pauseRoot,
      this.settingsRoot,
      this.creditsRoot,
    );
  }

  get hasOpenModal(): boolean {
    return (
      !this.titleRoot.classList.contains("hidden") ||
      !this.prologueRoot.classList.contains("hidden") ||
      !this.pauseRoot.classList.contains("hidden") ||
      !this.settingsRoot.classList.contains("hidden") ||
      !this.creditsRoot.classList.contains("hidden")
    );
  }

  showTitle(hasSave: boolean): void {
    this.hideAll();
    const cont = this.titleRoot.querySelector<HTMLButtonElement>('[data-testid="btn-continue"]')!;
    cont.classList.toggle("hidden", !hasSave);
    this.titleRoot.classList.remove("hidden");
  }

  hideAll(): void {
    this.titleRoot.classList.add("hidden");
    this.prologueRoot.classList.add("hidden");
    this.pauseRoot.classList.add("hidden");
    this.settingsRoot.classList.add("hidden");
    this.creditsRoot.classList.add("hidden");
  }

  showPause(canReopenLetter: boolean): void {
    this.hideAll();
    this.pauseRoot
      .querySelector('[data-testid="pause-letter"]')!
      .classList.toggle("hidden", !canReopenLetter);
    this.pauseRoot.classList.remove("hidden");
  }

  showCredits(from: "title" | "pause" | "epilogue"): void {
    this.creditsReturnTo = from;
    this.hideAll();
    const exploreBtn = this.creditsRoot.querySelector<HTMLButtonElement>(
      '[data-testid="credits-explore"]',
    )!;
    const closeBtn = this.creditsRoot.querySelector<HTMLButtonElement>(
      '[data-testid="credits-close"]',
    )!;
    exploreBtn.classList.toggle("hidden", from !== "epilogue");
    closeBtn.textContent = from === "epilogue" ? "Volver al título" : "Volver";
    this.creditsRoot.classList.remove("hidden");
  }

  showSettings(from: "title" | "pause", settings: GameSettings): void {
    this.settingsReturnTo = from;
    this.currentSettings = { ...settings };
    this.hideAll();
    this.renderSettings();
    this.settingsRoot.classList.remove("hidden");
  }

  async runPrologueIntro(defaultName = DEFAULT_PLAYER_NAME): Promise<string> {
    this.hideAll();
    this.prologueRoot.classList.remove("hidden");
    const linesEl = this.prologueRoot.querySelector<HTMLElement>('[data-testid="prologue-lines"]')!;
    const form = this.prologueRoot.querySelector<HTMLFormElement>('[data-testid="name-form"]')!;
    const input = this.prologueRoot.querySelector<HTMLInputElement>('[data-testid="player-name-input"]')!;
    linesEl.innerHTML = "";
    form.classList.add("hidden");
    input.value = defaultName;

    const lines = [
      "Hoy ha sido tu primer taller.",
      "Al salir, alguien te ha dado un cuaderno.",
      "En la primera página solo hay una pregunta.",
    ];

    const delayMs = this.currentSettings.textSpeed === "instant" ? 40 : 420;
    for (const text of lines) {
      const p = document.createElement("p");
      p.textContent = text;
      p.className = "prologue-line";
      linesEl.appendChild(p);
      this.audio.playDialogueTick("narrator");
      await new Promise((r) => window.setTimeout(r, delayMs));
    }

    form.classList.remove("hidden");
    input.focus();
    input.select();

    return new Promise((resolve) => {
      const handler = (e: Event) => {
        e.preventDefault();
        form.removeEventListener("submit", handler);
        const name = input.value.trim() || DEFAULT_PLAYER_NAME;
        this.audio.playSfx("gate_creak");
        this.prologueRoot.classList.add("hidden");
        resolve(name);
      };
      form.addEventListener("submit", handler);
    });
  }

  private bindTitleEvents(): void {
    this.titleRoot.querySelector('[data-testid="btn-continue"]')!.addEventListener("click", () => {
      this.audio.unlock();
      this.audio.playSfx("chispa");
      this.hideAll();
      this.cb.onContinue();
    });
    this.titleRoot.querySelector('[data-testid="btn-start"]')!.addEventListener("click", async () => {
      this.audio.unlock();
      this.audio.playSfx("chispa");
      const name = await this.runPrologueIntro();
      this.cb.onNewGame(name);
    });
    this.titleRoot
      .querySelector('[data-testid="btn-title-settings"]')!
      .addEventListener("click", () => {
        this.audio.unlock();
        this.audio.playSfx("ui_select");
        this.showSettings("title", this.currentSettings);
      });
    this.titleRoot
      .querySelector('[data-testid="btn-title-credits"]')!
      .addEventListener("click", () => {
        this.audio.unlock();
        this.audio.playSfx("ui_select");
        this.showCredits("title");
      });
  }

  private bindPauseEvents(): void {
    this.pauseRoot.querySelector('[data-testid="pause-resume"]')!.addEventListener("click", () => {
      this.audio.playSfx("ui_select");
      this.hideAll();
      this.cb.onResumeFromPause();
    });
    this.pauseRoot.querySelector('[data-testid="pause-cuaderno"]')!.addEventListener("click", () => {
      this.hideAll();
      this.cb.onOpenCuadernoFromPause();
    });
    this.pauseRoot.querySelector('[data-testid="pause-letter"]')!.addEventListener("click", () => {
      this.hideAll();
      this.cb.onOpenLetterFromPause();
    });
    this.pauseRoot.querySelector('[data-testid="pause-settings"]')!.addEventListener("click", () => {
      this.audio.playSfx("ui_select");
      this.showSettings("pause", this.currentSettings);
    });
    this.pauseRoot.querySelector('[data-testid="pause-credits"]')!.addEventListener("click", () => {
      this.audio.playSfx("ui_select");
      this.showCredits("pause");
    });
    this.pauseRoot.querySelector('[data-testid="pause-title"]')!.addEventListener("click", () => {
      this.audio.playSfx("ui_select");
      this.cb.onReturnToTitle();
    });
  }

  private bindCreditsEvents(): void {
    this.creditsRoot.querySelector('[data-testid="credits-explore"]')!.addEventListener("click", () => {
      this.audio.playSfx("chispa");
      this.hideAll();
      this.cb.onContinueExploringAfterCredits();
    });
    this.creditsRoot.querySelector('[data-testid="credits-close"]')!.addEventListener("click", () => {
      this.audio.playSfx("ui_select");
      if (this.creditsReturnTo === "pause") {
        this.pauseRoot.classList.remove("hidden");
        this.creditsRoot.classList.add("hidden");
      } else {
        this.cb.onReturnToTitle();
      }
    });
  }

  private renderSettings(): void {
    const s = this.currentSettings;
    this.settingsRoot.innerHTML = `
      <div class="menu-card settings-card">
        <span class="badge-teal">Ajustes</span>
        <h2>Sonido, texto y accesibilidad</h2>
        <div class="settings-grid">
          <label>
            <span>Volumen general (${Math.round(s.masterVolume * 100)}%)</span>
            <input type="range" min="0" max="100" value="${Math.round(s.masterVolume * 100)}" data-setting="masterVolume" />
          </label>
          <label>
            <span>Música (${Math.round(s.musicVolume * 100)}%)</span>
            <input type="range" min="0" max="100" value="${Math.round(s.musicVolume * 100)}" data-setting="musicVolume" />
          </label>
          <label>
            <span>Efectos (${Math.round(s.sfxVolume * 100)}%)</span>
            <input type="range" min="0" max="100" value="${Math.round(s.sfxVolume * 100)}" data-setting="sfxVolume" />
          </label>
          <label class="checkbox-row">
            <input type="checkbox" ${s.muted ? "checked" : ""} data-setting="muted" />
            <span>Silenciar todo el sonido</span>
          </label>
          <label>
            <span>Velocidad del texto</span>
            <select data-setting="textSpeed">
              <option value="slow" ${s.textSpeed === "slow" ? "selected" : ""}>Lento</option>
              <option value="normal" ${s.textSpeed === "normal" ? "selected" : ""}>Normal</option>
              <option value="instant" ${s.textSpeed === "instant" ? "selected" : ""}>Instantáneo</option>
            </select>
          </label>
          <label>
            <span>Tipografía en diálogos</span>
            <select data-setting="fontMode">
              <option value="pixel" ${s.fontMode === "pixel" ? "selected" : ""}>Pixelify Sans (estilo píxel)</option>
              <option value="readable" ${s.fontMode === "readable" ? "selected" : ""}>Figtree (lectura fácil)</option>
            </select>
          </label>
          <label class="checkbox-row">
            <input type="checkbox" ${s.largeText ? "checked" : ""} data-setting="largeText" />
            <span>Texto más grande</span>
          </label>
          <label class="checkbox-row">
            <input type="checkbox" ${s.reducedMotion ? "checked" : ""} data-setting="reducedMotion" />
            <span>Reducir movimiento (sin sacudidas ni zoom)</span>
          </label>
          <label>
            <span>Controles táctiles</span>
            <select data-setting="touchControls">
              <option value="auto" ${s.touchControls === "auto" ? "selected" : ""}>Automático (móvil/tablet)</option>
              <option value="always" ${s.touchControls === "always" ? "selected" : ""}>Mostrar siempre</option>
              <option value="off" ${s.touchControls === "off" ? "selected" : ""}>Ocultar</option>
            </select>
          </label>
        </div>
        <p class="support-note-box">Esto es un juego, no una terapia. Si algo de lo que remueve pesa demasiado, habla con tu acompañante o con alguien de confianza. En España, si estás pasando por un momento muy difícil, puedes llamar al <strong>024</strong>.</p>
        <div class="settings-danger">
          <button type="button" class="btn-danger" data-testid="btn-clear-data">Borrar todo lo que he escrito</button>
          <span class="clear-confirm hidden"></span>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn-primary" data-testid="settings-close">Volver</button>
        </div>
      </div>
    `;

    this.settingsRoot.querySelectorAll<HTMLInputElement | HTMLSelectElement>("[data-setting]").forEach((el) => {
      el.addEventListener("input", () => {
        const key = el.dataset.setting as keyof GameSettings;
        if (el instanceof HTMLInputElement && el.type === "range") {
          (this.currentSettings[key] as number) = Number(el.value) / 100;
        } else if (el instanceof HTMLInputElement && el.type === "checkbox") {
          (this.currentSettings[key] as boolean) = el.checked;
        } else if (el instanceof HTMLSelectElement) {
          (this.currentSettings[key] as string) = el.value;
        }
        this.cb.onSettingsChanged({ ...this.currentSettings });
        this.renderSettings();
      });
    });

    let confirmArmed = false;
    const clearBtn = this.settingsRoot.querySelector<HTMLButtonElement>('[data-testid="btn-clear-data"]')!;
    clearBtn.addEventListener("click", () => {
      if (!confirmArmed) {
        confirmArmed = true;
        clearBtn.textContent = "¿Seguro? Pulsa de nuevo para borrar todo";
        return;
      }
      this.audio.playSfx("page_turn");
      this.cb.onClearAllData();
    });

    this.settingsRoot.querySelector('[data-testid="settings-close"]')!.addEventListener("click", () => {
      this.audio.playSfx("ui_select");
      this.settingsRoot.classList.add("hidden");
      if (this.settingsReturnTo === "pause") {
        this.pauseRoot.classList.remove("hidden");
      } else {
        this.titleRoot.classList.remove("hidden");
      }
    });
  }
}
