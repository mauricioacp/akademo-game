import { describe, expect, it } from "vitest";
import {
  HUERTO_SOCKETS,
  HUERTO_SPROUTS,
  solveHuertoTarget,
  traceHuertoBeams,
  type MirrorState,
} from "./huertoLights";
import { createKnot, evaluateKnot, rotateKnotCell, solveKnot } from "./knots";
import { getRioWalkableCircles } from "./rioStones";
import { evaluateShadowBridge, getEstanqueBridgeWalkRects } from "./shadowBridge";

describe("Huerto optical puzzle invariants", () => {
  it("solves EVERY 3-of-8 sprout combination (all 56 triples) with 3 lanterns", () => {
    let checked = 0;
    for (let a = 0; a < HUERTO_SPROUTS.length; a++) {
      for (let b = a + 1; b < HUERTO_SPROUTS.length; b++) {
        for (let c = b + 1; c < HUERTO_SPROUTS.length; c++) {
          const sol = solveHuertoTarget([a, b, c]);
          expect(sol, `Triple [${a},${b},${c}] must be solvable`).not.toBeNull();
          const { litSprouts } = traceHuertoBeams(sol!.sockets, sol!.mirrors);
          expect([...litSprouts].sort((x, y) => x - y)).toEqual([a, b, c]);
          checked++;
        }
      }
    }
    expect(checked).toBe(56);
  });

  it("NEVER lights 4 or more sprouts across ALL 3-lantern socket and mirror states", () => {
    const n = HUERTO_SOCKETS.length;
    let maxLit = 0;
    let statesTested = 0;
    for (let a = 0; a < n; a++) {
      for (let b = a + 1; b < n; b++) {
        for (let c = b + 1; c < n; c++) {
          for (let m = 0; m < 16; m++) {
            const mirrors: [MirrorState, MirrorState, MirrorState, MirrorState] = [
              ((m >> 0) & 1) as MirrorState,
              ((m >> 1) & 1) as MirrorState,
              ((m >> 2) & 1) as MirrorState,
              ((m >> 3) & 1) as MirrorState,
            ];
            const { litSprouts } = traceHuertoBeams([a, b, c], mirrors);
            if (litSprouts.size > maxLit) maxLit = litSprouts.size;
            statesTested++;
          }
        }
      }
    }
    expect(statesTested).toBe(56 * 16);
    expect(maxLit).toBe(3);
  });
});

describe("Zarzal 4x4 knot puzzles", () => {
  it("all 3 knots start scrambled/unsolved and solve cleanly through all 3 NVC nodes", () => {
    for (const id of [0, 1, 2] as const) {
      const knot = createKnot(id);
      const initial = evaluateKnot(knot);
      expect(initial.solved).toBe(false);

      const rotated = rotateKnotCell(knot, knot.entryRow * 4);
      expect(rotated.cells[knot.entryRow * 4]!.rot).not.toBe(knot.cells[knot.entryRow * 4]!.rot);

      const solved = solveKnot(knot);
      const after = evaluateKnot(solved);
      expect(after.solved).toBe(true);
      expect(after.visitedNodes).toEqual({ a: true, b: true, c: true });
      expect(after.reachesRoot).toBe(true);
    }
  });
});

describe("Estanque shadow bridge puzzle", () => {
  it("only bridges the gap when the lantern is placed on the east socket (index 2)", () => {
    const west = evaluateShadowBridge(0);
    const center = evaluateShadowBridge(1);
    const east = evaluateShadowBridge(2);

    expect(west?.bridgesGap).toBe(false);
    expect(west?.hint).toBe("Por ahí no. Ponme donde haga falta.");
    expect(center?.bridgesGap).toBe(false);
    expect(east?.bridgesGap).toBe(true);
    expect(east?.hint).toBeNull();

    const blockedRects = getEstanqueBridgeWalkRects(false);
    const bridgedRects = getEstanqueBridgeWalkRects(true);
    const coversGap = (rects: typeof blockedRects) =>
      rects.some((r) => 240 >= r.x && 240 <= r.x + r.w && 200 >= r.y && 200 <= r.y + r.h);

    expect(coversGap(blockedRects)).toBe(false);
    expect(coversGap(bridgedRects)).toBe(true);
  });
});

describe("Río stepping stones progression", () => {
  it("builds progressive walkable circles as stones flip and 6th stone is engraved", () => {
    expect(getRioWalkableCircles([], false)).toHaveLength(0);
    expect(getRioWalkableCircles([0, 1, 2], false)).toHaveLength(3);
    expect(getRioWalkableCircles([0, 1, 2, 3, 4], true).length).toBeGreaterThanOrEqual(8);
  });
});
