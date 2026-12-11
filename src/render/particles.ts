import { GROUND_K, RIPPLE_COUNT, RIPPLE_GAP_S, RIPPLE_SPEED } from "../tuning";
import type { GameAssets } from "./assets";

export interface DustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface Firefly {
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  phase: number;
  speed: number;
}

export interface FogWisp {
  x: number;
  y: number;
  frame: number;
  speed: number;
  alpha: number;
}

export interface OneShotVfx {
  effect: "petal_burst" | "ripple" | "stone_rings";
  x: number;
  y: number;
  age: number;
  tint?: string;
}

export interface ExpandingRippleRing {
  cx: number;
  cy: number;
  radius: number;
  maxRadius: number;
  delay: number;
}

export class ParticleSystem {
  public dust: DustParticle[] = [];
  public fireflies: Firefly[] = [];
  public fogWisps: FogWisp[] = [];
  public oneShots: OneShotVfx[] = [];
  public pondRings: ExpandingRippleRing[] = [];
  private time = 0;

  resetForMap(mapW: number, mapH: number, fireflyCount: number, fogCount: number): void {
    this.dust = [];
    this.oneShots = [];
    this.pondRings = [];
    this.fireflies = [];
    this.fogWisps = [];

    for (let i = 0; i < fireflyCount; i++) {
      const bx = 40 + Math.random() * (mapW - 80);
      const by = 45 + Math.random() * (mapH - 90);
      this.fireflies.push({
        x: bx,
        y: by,
        baseX: bx,
        baseY: by,
        phase: Math.random() * Math.PI * 2,
        speed: 0.7 + Math.random() * 0.8,
      });
    }

    for (let i = 0; i < fogCount; i++) {
      this.fogWisps.push({
        x: Math.random() * mapW,
        y: 36 + Math.random() * (mapH - 72),
        frame: i % 3,
        speed: 6 + Math.random() * 8,
        alpha: 0.32 + Math.random() * 0.22,
      });
    }
  }

  spawnFootstepDust(x: number, y: number): void {
    for (let i = 0; i < 2; i++) {
      this.dust.push({
        x: x + (Math.random() - 0.5) * 6,
        y: y + (Math.random() - 0.5) * 2,
        vx: (Math.random() - 0.5) * 10,
        vy: -5 - Math.random() * 7,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.15,
        color: i === 0 ? "#c8b88c" : "#888266",
      });
    }
  }

  spawnOneShot(effect: OneShotVfx["effect"], x: number, y: number): void {
    this.oneShots.push({ effect, x, y, age: 0 });
  }

  spawnFinalePondRings(cx: number, cy: number): void {
    this.pondRings = [];
    for (let i = 0; i < RIPPLE_COUNT; i++) {
      this.pondRings.push({
        cx,
        cy,
        radius: 6,
        maxRadius: 520,
        delay: i * RIPPLE_GAP_S,
      });
    }
  }

  update(
    dt: number,
    mapW: number,
    playerX: number,
    playerY: number,
    breathing: boolean,
    reducedMotion: boolean,
  ): void {
    this.time += dt;

    // Dust
    for (let i = this.dust.length - 1; i >= 0; i--) {
      const p = this.dust[i]!;
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life >= p.maxLife) this.dust.splice(i, 1);
    }

    // Fireflies drift lazily, or gently toward the player while breathing
    for (const f of this.fireflies) {
      f.phase += dt * f.speed;
      if (breathing && !reducedMotion) {
        const dx = playerX - f.x;
        const dy = playerY - 14 - f.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 20 && dist < 170) {
          f.x += (dx / dist) * 18 * dt;
          f.y += (dy / dist) * 18 * dt;
          continue;
        }
      }
      const targetX = f.baseX + Math.cos(f.phase) * 16;
      const targetY = f.baseY + Math.sin(f.phase * 1.3) * 10;
      f.x += (targetX - f.x) * Math.min(1, dt * 1.6);
      f.y += (targetY - f.y) * Math.min(1, dt * 1.6);
    }

    // Fog wisps scroll gently
    for (const w of this.fogWisps) {
      w.x += w.speed * dt;
      if (w.x > mapW + 64) w.x = -64;
    }

    // One-shot sprite VFX
    for (let i = this.oneShots.length - 1; i >= 0; i--) {
      const fx = this.oneShots[i]!;
      fx.age += dt;
      if (fx.age > 0.75) this.oneShots.splice(i, 1);
    }

    // Finale pond ripple rings
    for (let i = this.pondRings.length - 1; i >= 0; i--) {
      const r = this.pondRings[i]!;
      if (r.delay > 0) {
        r.delay -= dt;
      } else {
        r.radius += RIPPLE_SPEED * dt;
        if (r.radius > r.maxRadius) this.pondRings.splice(i, 1);
      }
    }
  }

  drawGroundEffects(ctx: CanvasRenderingContext2D, assets: GameAssets, camX: number, camY: number): void {
    // One-shot ground effects (ripple, stone_rings)
    for (const fx of this.oneShots) {
      if (fx.effect === "petal_burst") continue;
      const def = assets.vfxDefs[fx.effect];
      if (!def) continue;
      const idx = Math.floor(fx.age * def.fps);
      if (idx >= def.frames.length) continue;
      const frame = assets.vfxFrames[def.frames[idx]!];
      if (!frame) continue;
      ctx.drawImage(
        assets.vfxCanvas,
        frame.x,
        frame.y,
        frame.w,
        frame.h,
        Math.round(fx.x - camX - frame.ax),
        Math.round(fx.y - camY - frame.ay),
        frame.w,
        frame.h,
      );
    }

    // Finale expanding stone-in-the-pond ripple rings (squashed by K=0.6)
    for (const ring of this.pondRings) {
      if (ring.delay > 0) continue;
      const alpha = Math.max(0, 1 - ring.radius / ring.maxRadius);
      ctx.save();
      ctx.strokeStyle = `rgba(223, 246, 253, ${(alpha * 0.85).toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(
        Math.round(ring.cx - camX),
        Math.round(ring.cy - camY),
        Math.round(ring.radius),
        Math.round(ring.radius * GROUND_K),
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();

      ctx.strokeStyle = `rgba(247, 225, 107, ${(alpha * 0.45).toFixed(2)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(
        Math.round(ring.cx - camX),
        Math.round(ring.cy - camY),
        Math.max(2, Math.round(ring.radius - 4)),
        Math.max(2, Math.round((ring.radius - 4) * GROUND_K)),
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
      ctx.restore();
    }
  }

  drawAirEffects(
    ctx: CanvasRenderingContext2D,
    assets: GameAssets,
    camX: number,
    camY: number,
    fogOpacity: number,
    hubFogRings: number,
    pondCenter: { x: number; y: number } | null,
  ): void {
    // Footstep dust puffs
    for (const p of this.dust) {
      const alpha = 1 - p.life / p.maxLife;
      ctx.fillStyle = p.color;
      ctx.globalAlpha = alpha * 0.7;
      ctx.fillRect(Math.round(p.x - camX), Math.round(p.y - camY), 2, 2);
    }
    ctx.globalAlpha = 1;

    // One-shot upright effects (petal_burst)
    for (const fx of this.oneShots) {
      if (fx.effect !== "petal_burst") continue;
      const def = assets.vfxDefs.petal_burst;
      if (!def) continue;
      const idx = Math.floor(fx.age * def.fps);
      if (idx >= def.frames.length) continue;
      const frame = assets.vfxFrames[def.frames[idx]!];
      if (!frame) continue;
      ctx.drawImage(
        assets.vfxCanvas,
        frame.x,
        frame.y,
        frame.w,
        frame.h,
        Math.round(fx.x - camX - frame.ax),
        Math.round(fx.y - camY - frame.ay),
        frame.w,
        frame.h,
      );
    }

    // Concentric hub fog rings (echo of La Akademia's organigrama aros)
    if (hubFogRings > 0 && pondCenter) {
      const ringRadii = [116, 158, 204];
      for (let i = 0; i < hubFogRings; i++) {
        const r = ringRadii[i]!;
        ctx.save();
        ctx.strokeStyle = "rgba(138, 155, 165, 0.24)";
        ctx.lineWidth = 10;
        ctx.setLineDash([12, 10]);
        ctx.lineDashOffset = -this.time * (i % 2 === 0 ? 7 : -6);
        ctx.beginPath();
        ctx.ellipse(
          Math.round(pondCenter.x - camX),
          Math.round(pondCenter.y - camY),
          r,
          Math.round(r * GROUND_K),
          0,
          0,
          Math.PI * 2,
        );
        ctx.stroke();
        ctx.restore();
      }
    }

    // Scrolling fog_wisp sprites
    if (fogOpacity > 0.02) {
      for (const w of this.fogWisps) {
        const frame = assets.vfxFrames[`fog_wisp_${w.frame}`];
        if (!frame) continue;
        ctx.globalAlpha = w.alpha * fogOpacity;
        ctx.drawImage(
          assets.vfxCanvas,
          frame.x,
          frame.y,
          frame.w,
          frame.h,
          Math.round(w.x - camX - frame.ax),
          Math.round(w.y - camY - frame.ay),
          frame.w,
          frame.h,
        );
      }
      ctx.globalAlpha = 1;
    }

    // Fireflies (additive pixel glints)
    if (this.fireflies.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const ffFrameIdx = Math.floor(this.time * 4) % 4;
      const ffFrame = assets.vfxFrames[`firefly_${ffFrameIdx}`];
      for (const f of this.fireflies) {
        const pulse = 0.55 + 0.45 * Math.sin(f.phase * 2.1);
        ctx.globalAlpha = pulse;
        const sx = Math.round(f.x - camX);
        const sy = Math.round(f.y - camY);
        if (ffFrame) {
          ctx.drawImage(
            assets.vfxCanvas,
            ffFrame.x,
            ffFrame.y,
            ffFrame.w,
            ffFrame.h,
            sx - ffFrame.ax,
            sy - ffFrame.ay,
            ffFrame.w,
            ffFrame.h,
          );
        } else {
          ctx.fillStyle = "#f7e16b";
          ctx.fillRect(sx, sy, 2, 2);
        }
      }
      ctx.restore();
    }
  }
}
