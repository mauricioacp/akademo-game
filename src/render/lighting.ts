import { NATIVE_H, NATIVE_W } from "../tuning";
import type { MapId, TimeOfDay } from "../game/types";

export interface PointLight {
  x: number;
  y: number;
  radius: number;
  color: string;
  pulse?: number;
}

interface AmbientProfile {
  multiplyColor: [number, number, number];
  darkness: number; // 0 = bright daylight, 1 = deep night
  warmWash?: string;
}

const TOD_PROFILES: Record<TimeOfDay, AmbientProfile> = {
  dusk: {
    multiplyColor: [188, 174, 198],
    darkness: 0.24,
    warmWash: "rgba(220, 147, 46, 0.08)",
  },
  early_night: {
    multiplyColor: [112, 134, 178],
    darkness: 0.42,
  },
  night_1: {
    multiplyColor: [94, 118, 166],
    darkness: 0.48,
  },
  night_2: {
    multiplyColor: [80, 106, 156],
    darkness: 0.54,
  },
  night_3: {
    multiplyColor: [68, 96, 146],
    darkness: 0.58,
  },
  darkest: {
    multiplyColor: [48, 72, 110],
    darkness: 0.68,
  },
  predawn: {
    multiplyColor: [134, 128, 168],
    darkness: 0.36,
    warmWash: "rgba(218, 160, 110, 0.08)",
  },
  dawn: {
    multiplyColor: [252, 232, 196],
    darkness: 0.08,
    warmWash: "rgba(247, 210, 115, 0.14)",
  },
  epilogue_dusk: {
    multiplyColor: [204, 178, 186],
    darkness: 0.22,
    warmWash: "rgba(220, 147, 46, 0.10)",
  },
};

export class LightingLayer {
  private lightCanvas: HTMLCanvasElement;
  private lightCtx: CanvasRenderingContext2D;
  private waterCanvas: HTMLCanvasElement;
  private waterCtx: CanvasRenderingContext2D;
  private waterPhase = 0;

  constructor() {
    this.lightCanvas = document.createElement("canvas");
    this.lightCanvas.width = NATIVE_W;
    this.lightCanvas.height = NATIVE_H;
    this.lightCtx = this.lightCanvas.getContext("2d")!;
    this.lightCtx.imageSmoothingEnabled = false;

    this.waterCanvas = document.createElement("canvas");
    this.waterCanvas.width = NATIVE_W;
    this.waterCanvas.height = NATIVE_H;
    this.waterCtx = this.waterCanvas.getContext("2d")!;
    this.waterCtx.imageSmoothingEnabled = false;
  }

  /**
   * Renders crisp 2-colour dither water surface overlay masked strictly by plan_debug water pixels.
   * For Río, animates uphill (bottom-left -> top-right) and slows to 0 when stopped.
   */
  drawWaterOverlay(
    targetCtx: CanvasRenderingContext2D,
    mapId: MapId,
    waterMask: { w: number; h: number; mask: Uint8Array } | null,
    camX: number,
    camY: number,
    dt: number,
    rioFlowScale: number,
  ): void {
    if (!waterMask) return;
    const speed = mapId === "rio" ? 18 * rioFlowScale : 6;
    this.waterPhase += dt * speed;

    const img = this.waterCtx.createImageData(NATIVE_W, NATIVE_H);
    const d = img.data;
    const mw = waterMask.w;
    const mh = waterMask.h;
    const mask = waterMask.mask;
    const phase = Math.floor(this.waterPhase);

    for (let sy = 0; sy < NATIVE_H; sy++) {
      const wy = sy + camY;
      if (wy < 0 || wy >= mh) continue;
      const rowOff = wy * mw;
      for (let sx = 0; sx < NATIVE_W; sx++) {
        const wx = sx + camX;
        if (wx < 0 || wx >= mw) continue;
        if (mask[rowOff + wx] === 0) continue;

        let sparkle = false;
        let bright = false;
        if (mapId === "rio") {
          // Uphill diagonal wave pattern (bottom-left -> top-right)
          const u = Math.floor(wx * 0.9 - wy * 0.45 - phase);
          const v = Math.floor(wx * 0.35 + wy * 0.85);
          const wave = ((u & 15) === 0 || (u & 15) === 1) && (v & 7) < 4;
          const glint = ((u + 7) & 31) === 0 && (v & 15) === 2;
          sparkle = wave || glint;
          bright = glint;
        } else if (mapId === "hub") {
          const u = (wx + Math.floor(phase * 0.5)) & 15;
          const v = (wy + Math.floor(phase * 0.25)) & 11;
          sparkle = (u === 0 || u === 1) && v === 3;
          bright = u === 0 && ((wx + wy) & 31) === 0;
        } else {
          // Estanque: calm starry mirror glints
          const h = ((wx * 73856093) ^ (wy * 19349663)) & 511;
          if (h === 0) {
            sparkle = true;
            bright = ((phase + wx) & 7) < 4;
          }
        }

        if (sparkle) {
          const idx = (sy * NATIVE_W + sx) * 4;
          if (bright) {
            d[idx] = 223;
            d[idx + 1] = 246;
            d[idx + 2] = 253;
            d[idx + 3] = mapId === "estanque" ? 130 : 115;
          } else {
            d[idx] = 65;
            d[idx + 1] = 111;
            d[idx + 2] = 125;
            d[idx + 3] = 85;
          }
        }
      }
    }

    this.waterCtx.putImageData(img, 0, 0);
    targetCtx.drawImage(this.waterCanvas, 0, 0);
  }

  /**
   * Apply time-of-day colour grading and warm lantern/firepit/lamp light pools over the 480x270 scene.
   */
  drawLighting(
    targetCtx: CanvasRenderingContext2D,
    tod: TimeOfDay,
    lights: readonly PointLight[],
    camX: number,
    camY: number,
    time: number,
    breatheVignette: number,
  ): void {
    const profile = TOD_PROFILES[tod];
    const [mr, mg, mb] = profile.multiplyColor;

    // 1. Build ambient shadow mask with light holes punched out
    const ctx = this.lightCtx;
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, NATIVE_W, NATIVE_H);
    ctx.fillStyle = `rgb(${mr}, ${mg}, ${mb})`;
    ctx.fillRect(0, 0, NATIVE_W, NATIVE_H);

    // Punch warm brightness into ambient multiply map so lit zones show full true colour
    ctx.globalCompositeOperation = "lighter";
    for (const light of lights) {
      const pulseAmp = light.pulse ?? 0.06;
      const r = light.radius * (1 + Math.sin(time * 3.6 + light.x * 0.1) * pulseAmp);
      const lx = Math.round(light.x - camX);
      const ly = Math.round(light.y - camY);
      if (lx + r < 0 || lx - r > NATIVE_W || ly + r < 0 || ly - r > NATIVE_H) continue;
      const grad = ctx.createRadialGradient(lx, ly, r * 0.08, lx, ly, r);
      grad.addColorStop(0, "rgba(255, 240, 210, 0.92)");
      grad.addColorStop(0.55, "rgba(210, 170, 120, 0.45)");
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(lx, ly, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Apply ambient multiply to scene
    targetCtx.save();
    targetCtx.globalCompositeOperation = "multiply";
    targetCtx.globalAlpha = Math.min(0.88, profile.darkness + 0.18);
    targetCtx.drawImage(this.lightCanvas, 0, 0);
    targetCtx.restore();

    // 2. Subtle warm additive lantern pools (never blown-out)
    targetCtx.save();
    targetCtx.globalCompositeOperation = "lighter";
    for (const light of lights) {
      const pulseAmp = light.pulse ?? 0.06;
      const r = light.radius * 0.85 * (1 + Math.sin(time * 3.6 + light.x * 0.1) * pulseAmp);
      const lx = Math.round(light.x - camX);
      const ly = Math.round(light.y - camY);
      if (lx + r < 0 || lx - r > NATIVE_W || ly + r < 0 || ly - r > NATIVE_H) continue;
      const grad = targetCtx.createRadialGradient(lx, ly, 1, lx, ly, r);
      grad.addColorStop(0, "rgba(255, 198, 108, 0.24)");
      grad.addColorStop(0.5, "rgba(220, 147, 46, 0.10)");
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
      targetCtx.fillStyle = grad;
      targetCtx.beginPath();
      targetCtx.arc(lx, ly, r, 0, Math.PI * 2);
      targetCtx.fill();
    }
    targetCtx.restore();

    // 3. Dusk/dawn warm atmosphere wash
    if (profile.warmWash) {
      targetCtx.fillStyle = profile.warmWash;
      targetCtx.fillRect(0, 0, NATIVE_W, NATIVE_H);
    }

    // 4. Breathe calm vignette
    if (breatheVignette > 0.01) {
      const grad = targetCtx.createRadialGradient(
        NATIVE_W / 2,
        NATIVE_H / 2,
        NATIVE_H * 0.28,
        NATIVE_W / 2,
        NATIVE_H / 2,
        NATIVE_W * 0.65,
      );
      grad.addColorStop(0, "rgba(0, 0, 0, 0)");
      grad.addColorStop(1, `rgba(10, 26, 34, ${breatheVignette.toFixed(3)})`);
      targetCtx.fillStyle = grad;
      targetCtx.fillRect(0, 0, NATIVE_W, NATIVE_H);
    }
  }
}
