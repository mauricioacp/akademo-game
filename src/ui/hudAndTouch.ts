import type { InputManager } from "../engine/input";
import type { GameSettings } from "../game/types";
import type { GameAssets } from "../render/assets";
import { drawAtlasFrameToCanvas } from "./pixelSprite";

export class HudAndTouch {
  private hudRoot: HTMLElement;
  private bannerEl: HTMLElement;
  private lanternHudEl: HTMLElement;
  private cuadernoBtn: HTMLButtonElement;
  private touchRoot: HTMLElement;
  private stickKnob: HTMLElement;
  private bannerTimer: number | null = null;

  constructor(
    mount: HTMLElement,
    input: InputManager,
    onCuaderno: () => void,
    onPause: () => void,
  ) {
    this.hudRoot = document.createElement("div");
    this.hudRoot.className = "hud-layer hidden";
    this.hudRoot.innerHTML = `
      <div class="hud-top-left">
        <div class="hud-lanterns hidden" data-testid="hud-lanterns"></div>
      </div>
      <div class="hud-top-right">
        <button type="button" class="hud-icon-btn" title="Cuaderno (Tab)" aria-label="Abrir cuaderno" data-testid="hud-cuaderno">
          <canvas class="pixel-canvas hud-cuaderno-icon"></canvas>
          <span>Cuaderno</span>
        </button>
        <button type="button" class="hud-icon-btn" title="Pausa (Esc)" aria-label="Abrir menú de pausa" data-testid="hud-pause">
          <canvas class="pixel-canvas hud-settings-icon"></canvas>
        </button>
      </div>
      <div class="hud-banner hidden" role="status" aria-live="polite" data-testid="hud-banner"></div>
    `;

    this.bannerEl = this.hudRoot.querySelector(".hud-banner")!;
    this.lanternHudEl = this.hudRoot.querySelector(".hud-lanterns")!;
    this.cuadernoBtn = this.hudRoot.querySelector('[data-testid="hud-cuaderno"]')!;

    this.cuadernoBtn.addEventListener("click", onCuaderno);
    this.hudRoot.querySelector('[data-testid="hud-pause"]')!.addEventListener("click", onPause);

    // Touch controls overlay
    this.touchRoot = document.createElement("div");
    this.touchRoot.className = "touch-layer hidden";
    this.touchRoot.innerHTML = `
      <div class="touch-stick" aria-label="Control de movimiento">
        <div class="touch-stick-knob"></div>
      </div>
      <div class="touch-actions">
        <button type="button" class="touch-btn touch-breathe" aria-label="Mantener para respirar">Respirar</button>
        <button type="button" class="touch-btn touch-interact" aria-label="Hablar o usar">Hablar</button>
      </div>
    `;
    this.stickKnob = this.touchRoot.querySelector(".touch-stick-knob")!;

    const stickBase = this.touchRoot.querySelector<HTMLElement>(".touch-stick")!;
    let stickPointerId: number | null = null;
    const updateStick = (clientX: number, clientY: number) => {
      const rect = stickBase.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const maxR = rect.width * 0.38;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      this.stickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
      input.setTouchStick(dx / maxR, dy / maxR);
    };

    stickBase.addEventListener("pointerdown", (e) => {
      stickPointerId = e.pointerId;
      stickBase.setPointerCapture(e.pointerId);
      updateStick(e.clientX, e.clientY);
    });
    stickBase.addEventListener("pointermove", (e) => {
      if (e.pointerId !== stickPointerId) return;
      updateStick(e.clientX, e.clientY);
    });
    const endStick = (e: PointerEvent) => {
      if (e.pointerId !== stickPointerId) return;
      stickPointerId = null;
      this.stickKnob.style.transform = "translate(0px, 0px)";
      input.setTouchStick(0, 0);
    };
    stickBase.addEventListener("pointerup", endStick);
    stickBase.addEventListener("pointercancel", endStick);

    const breatheBtn = this.touchRoot.querySelector<HTMLButtonElement>(".touch-breathe")!;
    breatheBtn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      input.setTouchBreathe(true);
    });
    const endBreathe = () => input.setTouchBreathe(false);
    breatheBtn.addEventListener("pointerup", endBreathe);
    breatheBtn.addEventListener("pointercancel", endBreathe);
    breatheBtn.addEventListener("pointerleave", endBreathe);

    const actBtn = this.touchRoot.querySelector<HTMLButtonElement>(".touch-interact")!;
    actBtn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      input.setTouchInteract(true);
    });
    const endAct = () => input.setTouchInteract(false);
    actBtn.addEventListener("pointerup", endAct);
    actBtn.addEventListener("pointercancel", endAct);

    mount.append(this.hudRoot, this.touchRoot);
  }

  bindAssets(assets: GameAssets): void {
    const cuadIcon = this.hudRoot.querySelector<HTMLCanvasElement>(".hud-cuaderno-icon")!;
    const setIcon = this.hudRoot.querySelector<HTMLCanvasElement>(".hud-settings-icon")!;
    if (assets.uiFrames.icon_cuaderno) {
      drawAtlasFrameToCanvas(cuadIcon, assets.uiCanvas, assets.uiFrames.icon_cuaderno, 2);
    }
    if (assets.uiFrames.icon_settings) {
      drawAtlasFrameToCanvas(setIcon, assets.uiCanvas, assets.uiFrames.icon_settings, 2);
    }
  }

  setVisible(visible: boolean, settings: GameSettings): void {
    this.hudRoot.classList.toggle("hidden", !visible);
    const hasTouch =
      typeof window !== "undefined" &&
      ("ontouchstart" in window || navigator.maxTouchPoints > 0);
    const showTouch =
      visible &&
      (settings.touchControls === "always" || (settings.touchControls === "auto" && hasTouch));
    this.touchRoot.classList.toggle("hidden", !showTouch);
  }

  pulseCuaderno(): void {
    this.cuadernoBtn.classList.remove("pulse-once");
    void this.cuadernoBtn.offsetWidth;
    this.cuadernoBtn.classList.add("pulse-once");
  }

  setHuertoLanternInfo(text: string | null): void {
    if (!text) {
      this.lanternHudEl.classList.add("hidden");
    } else {
      this.lanternHudEl.textContent = text;
      this.lanternHudEl.classList.remove("hidden");
    }
  }

  showBanner(text: string, variant: "zone" | "bloom" | "hint" = "zone", durationMs = 3000): void {
    this.bannerEl.textContent = text;
    this.bannerEl.className = `hud-banner variant-${variant}`;
    if (this.bannerTimer !== null) window.clearTimeout(this.bannerTimer);
    this.bannerTimer = window.setTimeout(() => {
      this.bannerEl.classList.add("hidden");
    }, durationMs);
  }
}
