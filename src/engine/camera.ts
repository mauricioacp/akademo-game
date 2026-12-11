import { CAMERA_SMOOTH_S, DIALOGUE_ZOOM_S, DIALOGUE_ZOOM_TARGET, NATIVE_H, NATIVE_W } from "../tuning";

export class Camera {
  public x = 0;
  public y = 0;
  public zoom = 1;
  private targetZoom = 1;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  public shakeX = 0;
  public shakeY = 0;

  // Iris transition state (0 = fully open, 1 = fully closed amber dot)
  public iris = 0;
  private irisTarget = 0;
  private irisCallback: (() => void) | null = null;

  snapTo(targetX: number, targetY: number, mapW: number, mapH: number): void {
    this.x = this.clampX(targetX - NATIVE_W / 2, mapW);
    this.y = this.clampY(targetY - NATIVE_H / 2, mapH);
  }

  private clampX(cx: number, mapW: number): number {
    if (mapW <= NATIVE_W) return Math.round((mapW - NATIVE_W) / 2);
    return Math.max(0, Math.min(mapW - NATIVE_W, cx));
  }

  private clampY(cy: number, mapH: number): number {
    if (mapH <= NATIVE_H) return Math.round((mapH - NATIVE_H) / 2);
    return Math.max(0, Math.min(mapH - NATIVE_H, cy));
  }

  setEmotionalZoom(active: boolean, reducedMotion: boolean): void {
    this.targetZoom = active && !reducedMotion ? DIALOGUE_ZOOM_TARGET : 1;
  }

  triggerShake(intensityPx: number, durationS: number, reducedMotion: boolean): void {
    if (reducedMotion) return;
    this.shakeIntensity = Math.max(this.shakeIntensity, intensityPx);
    this.shakeTimer = Math.max(this.shakeTimer, durationS);
  }

  irisClose(onClosed: () => void): void {
    this.irisTarget = 1;
    this.irisCallback = onClosed;
  }

  irisOpen(): void {
    this.irisTarget = 0;
    this.irisCallback = null;
  }

  update(dt: number, targetX: number, targetY: number, mapW: number, mapH: number): void {
    const goalX = this.clampX(targetX - NATIVE_W / 2, mapW);
    const goalY = this.clampY(targetY - NATIVE_H / 2, mapH);
    const alpha = 1 - Math.exp(-dt / CAMERA_SMOOTH_S);
    this.x += (goalX - this.x) * alpha;
    this.y += (goalY - this.y) * alpha;

    const zAlpha = 1 - Math.exp(-dt / (DIALOGUE_ZOOM_S * 0.4));
    this.zoom += (this.targetZoom - this.zoom) * zAlpha;

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      const amp = this.shakeIntensity * (this.shakeTimer > 0 ? 1 : 0);
      this.shakeX = Math.round((Math.random() * 2 - 1) * amp);
      this.shakeY = Math.round((Math.random() * 2 - 1) * amp);
      if (this.shakeTimer === 0) {
        this.shakeIntensity = 0;
        this.shakeX = 0;
        this.shakeY = 0;
      }
    }

    if (this.iris !== this.irisTarget) {
      const speed = 3.2;
      if (this.iris < this.irisTarget) {
        this.iris = Math.min(this.irisTarget, this.iris + dt * speed);
        if (this.iris >= 1 && this.irisCallback) {
          const cb = this.irisCallback;
          this.irisCallback = null;
          cb();
        }
      } else {
        this.iris = Math.max(this.irisTarget, this.iris - dt * speed);
      }
    }
  }

  get renderX(): number {
    return Math.round(this.x) + this.shakeX;
  }

  get renderY(): number {
    return Math.round(this.y) + this.shakeY;
  }
}
