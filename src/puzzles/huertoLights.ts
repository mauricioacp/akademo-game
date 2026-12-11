export type BeamDir = "N" | "E" | "S" | "W";
export type MirrorState = 0 | 1; // 0 = "/" (mirror_a), 1 = "\" (mirror_b)

export interface GridCoord {
  c: number;
  r: number;
}

export interface HuertoSocketDef extends GridCoord {
  id: number;
  dir: BeamDir;
}

export interface HuertoBeamSegment {
  from: GridCoord;
  to: GridCoord;
  socketId: number;
}

export interface HuertoGridConfig {
  x: number;
  y: number;
  cols: number;
  rows: number;
  cellW: number;
  cellH: number;
}

export const HUERTO_GRID: HuertoGridConfig = {
  x: 80,
  y: 190,
  cols: 10,
  rows: 6,
  cellW: 32,
  cellH: 18,
};

// Vertical irrigation channels sit between col 1 <-> 2 (x=140) and col 7 <-> 8 (x=340)
export const HUERTO_VERTICAL_CHANNELS: readonly number[] = [1, 7];

export const HUERTO_MIRRORS: readonly GridCoord[] = [
  { c: 3, r: 1 },
  { c: 6, r: 1 },
  { c: 3, r: 4 },
  { c: 6, r: 4 },
];

export const HUERTO_SPROUTS: readonly GridCoord[] = [
  { c: 3, r: 0 }, // 0
  { c: 2, r: 1 }, // 1
  { c: 6, r: 0 }, // 2
  { c: 7, r: 1 }, // 3
  { c: 2, r: 4 }, // 4
  { c: 3, r: 5 }, // 5
  { c: 7, r: 4 }, // 6
  { c: 6, r: 5 }, // 7
];

export const HUERTO_SOCKETS: readonly HuertoSocketDef[] = [
  { id: 0, c: 4, r: 1, dir: "W" },
  { id: 1, c: 5, r: 1, dir: "E" },
  { id: 2, c: 4, r: 4, dir: "W" },
  { id: 3, c: 5, r: 4, dir: "E" },
  { id: 4, c: 3, r: 2, dir: "N" },
  { id: 5, c: 3, r: 3, dir: "S" },
  { id: 6, c: 6, r: 2, dir: "N" },
  { id: 7, c: 6, r: 3, dir: "S" },
];

export const HUERTO_MAX_LANTERNS = 3;

const DIR_DELTA: Record<BeamDir, [number, number]> = {
  N: [0, -1],
  E: [1, 0],
  S: [0, 1],
  W: [-1, 0],
};

function reflectDir(dir: BeamDir, state: MirrorState): BeamDir {
  // state 0 = "/": E->N, N->E, W->S, S->W
  // state 1 = "\": E->S, S->E, W->N, N->W
  if (state === 0) {
    switch (dir) {
      case "E":
        return "N";
      case "N":
        return "E";
      case "W":
        return "S";
      case "S":
        return "W";
    }
  }
  switch (dir) {
    case "E":
      return "S";
    case "S":
      return "E";
    case "W":
      return "N";
    case "N":
      return "W";
  }
}

export function gridCellCenter(coord: GridCoord, grid = HUERTO_GRID): { x: number; y: number } {
  return {
    x: Math.round(grid.x + (coord.c + 0.5) * grid.cellW),
    y: Math.round(grid.y + (coord.r + 0.5) * grid.cellH),
  };
}

export interface HuertoTraceResult {
  litSprouts: Set<number>;
  segments: HuertoBeamSegment[];
}

export function traceHuertoBeams(
  activeSockets: readonly number[],
  mirrorStates: readonly MirrorState[],
): HuertoTraceResult {
  const sproutLookup = new Map<string, number>(
    HUERTO_SPROUTS.map((s, idx) => [`${s.c},${s.r}`, idx]),
  );
  const mirrorLookup = new Map<string, number>(
    HUERTO_MIRRORS.map((m, idx) => [`${m.c},${m.r}`, idx]),
  );
  const channelSet = new Set(HUERTO_VERTICAL_CHANNELS);

  const litSprouts = new Set<number>();
  const segments: HuertoBeamSegment[] = [];

  for (const socketId of activeSockets) {
    const socket = HUERTO_SOCKETS[socketId];
    if (!socket) continue;
    let c = socket.c;
    let r = socket.r;
    let dir: BeamDir = socket.dir;
    const visited = new Set<string>();

    for (let step = 0; step < 32; step++) {
      const [dc, dr] = DIR_DELTA[dir];
      const nc = c + dc;
      const nr = r + dr;
      if (nc < 0 || nc >= HUERTO_GRID.cols || nr < 0 || nr >= HUERTO_GRID.rows) break;
      if (dc === 1 && channelSet.has(c)) break;
      if (dc === -1 && channelSet.has(nc)) break;

      segments.push({ from: { c, r }, to: { c: nc, r: nr }, socketId });
      c = nc;
      r = nr;

      const stateKey = `${c},${r},${dir}`;
      if (visited.has(stateKey)) break;
      visited.add(stateKey);

      const sproutIdx = sproutLookup.get(`${c},${r}`);
      if (sproutIdx !== undefined) {
        litSprouts.add(sproutIdx);
        break;
      }

      const mirrorIdx = mirrorLookup.get(`${c},${r}`);
      if (mirrorIdx !== undefined) {
        dir = reflectDir(dir, mirrorStates[mirrorIdx] ?? 0);
      }
    }
  }

  return { litSprouts, segments };
}

export interface HuertoSolution {
  sockets: [number, number, number];
  mirrors: [MirrorState, MirrorState, MirrorState, MirrorState];
}

export function solveHuertoTarget(
  targetSprouts: readonly [number, number, number],
): HuertoSolution | null {
  const targetSorted = [...targetSprouts].sort((a, b) => a - b);
  const n = HUERTO_SOCKETS.length;
  for (let a = 0; a < n; a++) {
    for (let b = a + 1; b < n; b++) {
      for (let c = b + 1; c < n; c++) {
        const sockets: [number, number, number] = [a, b, c];
        for (let m = 0; m < 16; m++) {
          const mirrors: [MirrorState, MirrorState, MirrorState, MirrorState] = [
            ((m >> 0) & 1) as MirrorState,
            ((m >> 1) & 1) as MirrorState,
            ((m >> 2) & 1) as MirrorState,
            ((m >> 3) & 1) as MirrorState,
          ];
          const { litSprouts } = traceHuertoBeams(sockets, mirrors);
          if (
            litSprouts.size === 3 &&
            litSprouts.has(targetSorted[0]!) &&
            litSprouts.has(targetSorted[1]!) &&
            litSprouts.has(targetSorted[2]!)
          ) {
            return { sockets, mirrors };
          }
        }
      }
    }
  }
  return null;
}

export function isHuertoTargetLit(
  litSprouts: Set<number>,
  targetSprouts: readonly [number, number, number],
): boolean {
  return (
    litSprouts.has(targetSprouts[0]) &&
    litSprouts.has(targetSprouts[1]) &&
    litSprouts.has(targetSprouts[2])
  );
}
