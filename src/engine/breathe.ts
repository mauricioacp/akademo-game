import {
  BREATHE_GROW_S,
  BREATHE_RADIUS_MAX,
  BREATHE_RADIUS_MIN,
  BREATHE_START_HOLD_S,
  BREATHE_TIME_SCALE,
} from "../tuning";

export class BreatheController {
  public holding = false;
  public active = false;
  public holdSeconds = 0;
  public progress = 0; // 0..1 while active
  public radius = 0;
  public timeScale = 1;
  public vignetteAlpha = 0;
  public justStarted = false;
  public justEnded = false;

  update(dt: number, held: boolean): void {
    this.justStarted = false;
    this.justEnded = false;
    this.holding = held;

    if (held) {
      this.holdSeconds += dt;
      if (!this.active && this.holdSeconds >= BREATHE_START_HOLD_S) {
        this.active = true;
        this.justStarted = true;
      }
      if (this.active) {
        const elapsed = this.holdSeconds - BREATHE_START_HOLD_S;
        this.progress = Math.min(1, elapsed / BREATHE_GROW_S);
        // Smooth ease-out expansion
        const eased = 1 - Math.pow(1 - this.progress, 2);
        this.radius = BREATHE_RADIUS_MIN + (BREATHE_RADIUS_MAX - BREATHE_RADIUS_MIN) * eased;
        this.timeScale = BREATHE_TIME_SCALE;
        this.vignetteAlpha = Math.min(0.42, this.vignetteAlpha + dt * 1.4);
      }
    } else {
      if (this.active) {
        this.justEnded = true;
      }
      this.active = false;
      this.holdSeconds = 0;
      this.progress = Math.max(0, this.progress - dt * 3);
      this.radius = Math.max(0, this.radius - dt * 260);
      this.timeScale = 1;
      this.vignetteAlpha = Math.max(0, this.vignetteAlpha - dt * 2.2);
    }
  }

  reset(): void {
    this.holding = false;
    this.active = false;
    this.holdSeconds = 0;
    this.progress = 0;
    this.radius = 0;
    this.timeScale = 1;
    this.vignetteAlpha = 0;
    this.justStarted = false;
    this.justEnded = false;
  }
}
