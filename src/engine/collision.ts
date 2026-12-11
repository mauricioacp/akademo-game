import { PLAYER_COLLIDER_RX, PLAYER_COLLIDER_RY } from "../tuning";
import type { DynamicWalkCircle } from "../puzzles/rioStones";
import type { WalkRect } from "../puzzles/shadowBridge";

export interface EllipseCollider {
  x: number;
  y: number;
  rx: number;
  ry: number;
}

export interface RectBlocker {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CollisionWorld {
  walkData: Uint8Array;
  w: number;
  h: number;
  propColliders: EllipseCollider[];
  blockers: RectBlocker[];
  extraWalkCircles: DynamicWalkCircle[];
  extraWalkRects: WalkRect[];
}

function isInsideExtraWalk(x: number, y: number, world: CollisionWorld): boolean {
  for (const r of world.extraWalkRects) {
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return true;
  }
  for (const c of world.extraWalkCircles) {
    const dx = x - c.x;
    const dy = y - c.y;
    if (dx * dx + dy * dy <= c.r * c.r) return true;
  }
  return false;
}

export function isPointWalkable(x: number, y: number, world: CollisionWorld): boolean {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 4 || ix >= world.w - 4 || iy < 4 || iy >= world.h - 4) return false;

  for (const b of world.blockers) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return false;
  }

  for (const col of world.propColliders) {
    const rx = col.rx + PLAYER_COLLIDER_RX * 0.65;
    const ry = col.ry + PLAYER_COLLIDER_RY * 0.65;
    const dx = (x - col.x) / rx;
    const dy = (y - col.y) / ry;
    if (dx * dx + dy * dy < 1) return false;
  }

  if (isInsideExtraWalk(x, y, world)) return true;

  // Sample 5 points on the player's foot footprint so we don't clip into black walls
  const offsets: ReadonlyArray<[number, number]> = [
    [0, 0],
    [-4, 0],
    [4, 0],
    [0, -2],
    [0, 2],
  ];
  for (const [ox, oy] of offsets) {
    const sx = Math.max(0, Math.min(world.w - 1, Math.round(x + ox)));
    const sy = Math.max(0, Math.min(world.h - 1, Math.round(y + oy)));
    if (isInsideExtraWalk(sx, sy, world)) continue;
    if (world.walkData[sy * world.w + sx] === 0) return false;
  }
  return true;
}

export function resolveSlideMove(
  x: number,
  y: number,
  dx: number,
  dy: number,
  world: CollisionWorld,
): { x: number; y: number } {
  let nx = x;
  let ny = y;

  if (dx !== 0) {
    const tryX = x + dx;
    if (isPointWalkable(tryX, y, world)) {
      nx = tryX;
    } else if (Math.abs(dy) < 0.01) {
      // Gentle corner nudge when pushing perpendicular into a rounded edge
      if (isPointWalkable(tryX, y - 1.5, world)) {
        nx = tryX;
        ny = y - 1.5;
      } else if (isPointWalkable(tryX, y + 1.5, world)) {
        nx = tryX;
        ny = y + 1.5;
      }
    }
  }

  if (dy !== 0) {
    const tryY = ny + dy;
    if (isPointWalkable(nx, tryY, world)) {
      ny = tryY;
    } else if (Math.abs(dx) < 0.01) {
      if (isPointWalkable(nx - 1.5, tryY, world)) {
        nx -= 1.5;
        ny = tryY;
      } else if (isPointWalkable(nx + 1.5, tryY, world)) {
        nx += 1.5;
        ny = tryY;
      }
    }
  }

  return { x: nx, y: ny };
}
