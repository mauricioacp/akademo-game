import { VERA_FOLLOW_DIST, WALK_SPEED } from "../tuning";
import type { Facing } from "../game/types";

interface TrailPoint {
  x: number;
  y: number;
  facing: Facing;
}

export function vectorToFacing(dx: number, dy: number, fallback: Facing): Facing {
  if (Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05) return fallback;
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? "E" : "W";
  return dy > 0 ? "S" : "N";
}

export class VeraFollower {
  public x = 440;
  public y = 442;
  public facing: Facing = "N";
  public moving = false;
  public walkPhase = 0;
  public breathing = false;
  public sitting = false;
  private trail: TrailPoint[] = [];
  private idleSeconds = 0;

  reset(playerX: number, playerY: number, facing: Facing): void {
    const offset =
      facing === "N"
        ? { x: -16, y: 18 }
        : facing === "S"
          ? { x: 16, y: -18 }
          : facing === "E"
            ? { x: -20, y: 6 }
            : { x: 20, y: 6 };
    this.x = playerX + offset.x;
    this.y = playerY + offset.y;
    this.facing = facing;
    this.moving = false;
    this.sitting = false;
    this.trail = [{ x: playerX, y: playerY, facing }];
    this.idleSeconds = 0;
  }

  update(
    dt: number,
    playerX: number,
    playerY: number,
    playerMoving: boolean,
    playerBreathing: boolean,
    nearbyBench?: { x: number; y: number } | null,
  ): void {
    this.breathing = playerBreathing;
    if (playerBreathing) {
      this.moving = false;
      this.sitting = false;
      this.facing = vectorToFacing(playerX - this.x, playerY - this.y, this.facing);
      return;
    }

    const last = this.trail[this.trail.length - 1];
    if (!last || Math.hypot(playerX - last.x, playerY - last.y) >= 4) {
      this.trail.push({ x: playerX, y: playerY, facing: this.facing });
      if (this.trail.length > 60) this.trail.shift();
    }

    if (playerMoving) {
      this.idleSeconds = 0;
      this.sitting = false;
    } else {
      this.idleSeconds += dt;
    }

    // If player idles near a hub bench, Vera gently sits on it
    if (nearbyBench && this.idleSeconds > 5 && Math.hypot(nearbyBench.x - this.x, nearbyBench.y - this.y) < 58) {
      const dx = nearbyBench.x - this.x;
      const dy = nearbyBench.y - 2 - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 2) {
        const step = Math.min(dist, WALK_SPEED * 0.65 * dt);
        this.x += (dx / dist) * step;
        this.y += (dy / dist) * step;
        this.facing = vectorToFacing(dx, dy, this.facing);
        this.moving = true;
        this.walkPhase += dt * 8;
        this.sitting = false;
      } else {
        this.moving = false;
        this.sitting = true;
        this.facing = "S";
      }
      return;
    }

    const distToPlayer = Math.hypot(playerX - this.x, playerY - this.y);
    if (distToPlayer > VERA_FOLLOW_DIST + 4) {
      // Pick the point on the trail roughly VERA_FOLLOW_DIST behind the player
      let target = this.trail[0] ?? { x: playerX, y: playerY };
      let acc = 0;
      for (let i = this.trail.length - 1; i > 0; i--) {
        const a = this.trail[i]!;
        const b = this.trail[i - 1]!;
        acc += Math.hypot(a.x - b.x, a.y - b.y);
        if (acc >= VERA_FOLLOW_DIST) {
          target = b;
          break;
        }
      }
      const dx = target.x - this.x;
      const dy = target.y - this.y;
      const d = Math.hypot(dx, dy);
      if (d > 1.5) {
        const speed = Math.min(WALK_SPEED * 1.15, Math.max(44, (distToPlayer - VERA_FOLLOW_DIST) * 3.8));
        const step = Math.min(d, speed * dt);
        this.x += (dx / d) * step;
        this.y += (dy / d) * step;
        this.facing = vectorToFacing(dx, dy, this.facing);
        this.moving = true;
        this.walkPhase += dt * 10;
      } else {
        this.moving = false;
      }
    } else {
      this.moving = false;
      if (!playerMoving && distToPlayer > 6) {
        this.facing = vectorToFacing(playerX - this.x, playerY - this.y, this.facing);
      }
    }
  }
}
