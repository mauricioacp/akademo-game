export type VineTileKind = "empty" | "straight" | "corner" | "tee" | "cross" | "end";

// Bitmask of open sides: N=1, E=2, S=4, W=8
const BASE_MASK: Record<VineTileKind, number> = {
  empty: 0,
  straight: 2 | 8, // E + W
  corner: 1 | 2, // N + E
  tee: 1 | 2 | 8, // N + E + W
  cross: 1 | 2 | 4 | 8,
  end: 2, // E
};

export interface KnotCell {
  kind: VineTileKind;
  rot: 0 | 1 | 2 | 3; // clockwise 90 deg steps
  solvedRot: 0 | 1 | 2 | 3;
  node?: "a" | "b" | "c";
  locked?: boolean;
}

export interface KnotDef {
  id: number;
  title: string;
  entryRow: number;
  exitRow: number;
  nodeLabels: { a: string; b: string; c: string };
  cells: KnotCell[]; // 4x4 = 16 cells, row-major (r*4 + c)
}

export interface KnotEvalResult {
  connected: Set<number>;
  visitedNodes: { a: boolean; b: boolean; c: boolean };
  reachesRoot: boolean;
  solved: boolean;
}

export function rotateMask(mask: number, steps: number): number {
  let m = mask;
  const n = ((steps % 4) + 4) % 4;
  for (let i = 0; i < n; i++) {
    let next = 0;
    if (m & 1) next |= 2; // N -> E
    if (m & 2) next |= 4; // E -> S
    if (m & 4) next |= 8; // S -> W
    if (m & 8) next |= 1; // W -> N
    m = next;
  }
  return m;
}

export function cellMask(cell: KnotCell): number {
  return rotateMask(BASE_MASK[cell.kind], cell.rot);
}

export function evaluateKnot(knot: KnotDef): KnotEvalResult {
  const connected = new Set<number>();
  const entryIdx = knot.entryRow * 4 + 0;
  const exitIdx = knot.exitRow * 4 + 3;
  const entryCell = knot.cells[entryIdx];

  // Seed enters from West side of (entryRow, 0)
  if (!entryCell || (cellMask(entryCell) & 8) === 0) {
    return {
      connected,
      visitedNodes: { a: false, b: false, c: false },
      reachesRoot: false,
      solved: false,
    };
  }

  const queue: number[] = [entryIdx];
  connected.add(entryIdx);

  const dirs: Array<{ dc: number; dr: number; bit: number; opp: number }> = [
    { dc: 0, dr: -1, bit: 1, opp: 4 },
    { dc: 1, dr: 0, bit: 2, opp: 8 },
    { dc: 0, dr: 1, bit: 4, opp: 1 },
    { dc: -1, dr: 0, bit: 8, opp: 2 },
  ];

  while (queue.length > 0) {
    const idx = queue.shift()!;
    const r = Math.floor(idx / 4);
    const c = idx % 4;
    const mask = cellMask(knot.cells[idx]!);
    for (const d of dirs) {
      if ((mask & d.bit) === 0) continue;
      const nc = c + d.dc;
      const nr = r + d.dr;
      if (nc < 0 || nc >= 4 || nr < 0 || nr >= 4) continue;
      const nidx = nr * 4 + nc;
      if (connected.has(nidx)) continue;
      const neighbor = knot.cells[nidx]!;
      if ((cellMask(neighbor) & d.opp) !== 0) {
        connected.add(nidx);
        queue.push(nidx);
      }
    }
  }

  const visitedNodes = { a: false, b: false, c: false };
  for (const idx of connected) {
    const n = knot.cells[idx]?.node;
    if (n) visitedNodes[n] = true;
  }

  const exitCell = knot.cells[exitIdx];
  const reachesRoot = Boolean(
    exitCell && connected.has(exitIdx) && (cellMask(exitCell) & 2) !== 0,
  );
  const solved = reachesRoot && visitedNodes.a && visitedNodes.b && visitedNodes.c;

  return { connected, visitedNodes, reachesRoot, solved };
}

export function rotateKnotCell(knot: KnotDef, index: number): KnotDef {
  const cell = knot.cells[index];
  if (!cell || cell.kind === "empty" || cell.locked) return knot;
  const nextCells = knot.cells.map((item, i) =>
    i === index ? { ...item, rot: (((item.rot + 1) % 4) as 0 | 1 | 2 | 3) } : item,
  );
  return { ...knot, cells: nextCells };
}

export function solveKnot(knot: KnotDef): KnotDef {
  return {
    ...knot,
    cells: knot.cells.map((c) => ({ ...c, rot: c.solvedRot })),
  };
}

function makeCell(
  kind: VineTileKind,
  solvedRot: 0 | 1 | 2 | 3,
  startRot: 0 | 1 | 2 | 3,
  node?: "a" | "b" | "c",
): KnotCell {
  return { kind, rot: startRot, solvedRot, node };
}

export function createKnot(
  knotIndex: 0 | 1 | 2,
  labels?: { a: string; b: string; c: string },
): KnotDef {
  if (knotIndex === 0) {
    // Knot 1 (Joel): S-curve across rows 1 -> 2 -> 1 -> 0 -> 1
    // Path: (0,1)[W+E straight r0, a] -> (1,1)[W+S corner r2] -> (1,2)[N+E corner r0, b]
    // -> (2,2)[W+N corner r3] -> (2,1)[S+E corner r1, c] -> (3,1)[W+E straight r0]
    // Let's double check corner masks:
    // base corner = N(1)+E(2). rot0=N+E, rot1=E+S, rot2=S+W, rot3=W+N
    return {
      id: 0,
      title: "Primer nudo · Lo que pasó",
      entryRow: 1,
      exitRow: 1,
      nodeLabels: labels ?? {
        a: "Guardé un sitio con mi chaqueta. Nadie vino.",
        b: "¿Y debajo del cabreo?",
        c: "Esperando una señal…",
      },
      cells: [
        // Row 0
        makeCell("corner", 1, 2),
        makeCell("straight", 0, 1),
        makeCell("corner", 2, 0),
        makeCell("empty", 0, 0),
        // Row 1: (0,1)=W+E, (1,1)=W+S(rot2), (2,1)=S+E(rot1), (3,1)=W+E
        makeCell("straight", 0, 1, "a"),
        makeCell("corner", 2, 0),
        makeCell("corner", 1, 3, "c"),
        makeCell("straight", 0, 1),
        // Row 2: (0,2)=empty, (1,2)=N+E(rot0), (2,2)=W+N(rot3), (3,2)=empty
        makeCell("empty", 0, 0),
        makeCell("corner", 0, 2, "b"),
        makeCell("corner", 3, 1),
        makeCell("empty", 0, 0),
        // Row 3
        makeCell("empty", 0, 0),
        makeCell("corner", 0, 1),
        makeCell("straight", 0, 1),
        makeCell("corner", 3, 0),
      ],
    };
  }

  if (knotIndex === 1) {
    // Knot 2 (Joel): enters row 0, drops down to row 2, climbs back to row 2 exit
    // Path: (0,0)[W+S rot2, a] -> (0,1)[N+S straight rot1] -> (0,2)[N+E rot0]
    // -> (1,2)[W+E straight rot0, b] -> (2,2)[W+N rot3] -> (2,1)[S+E rot1]
    // -> (3,1)[W+S rot2, c] -> (3,2)[N+E rot0 -> exits E!]
    return {
      id: 1,
      title: "Segundo nudo · Lo que necesitaba",
      entryRow: 0,
      exitRow: 2,
      nodeLabels: labels ?? {
        a: "Guardé un sitio con mi chaqueta. Nadie vino.",
        b: "Lo que había debajo del cabreo",
        c: "Que alguien viniera por mí. Aunque fuera tarde.",
      },
      cells: [
        // Row 0
        makeCell("corner", 2, 1, "a"),
        makeCell("straight", 0, 1),
        makeCell("corner", 2, 3),
        makeCell("empty", 0, 0),
        // Row 1
        makeCell("straight", 1, 0),
        makeCell("empty", 0, 0),
        makeCell("corner", 1, 0),
        makeCell("corner", 2, 0, "c"),
        // Row 2
        makeCell("corner", 0, 2),
        makeCell("straight", 0, 1, "b"),
        makeCell("corner", 3, 1),
        makeCell("corner", 0, 3),
        // Row 3
        makeCell("empty", 0, 0),
        makeCell("corner", 0, 3),
        makeCell("straight", 0, 1),
        makeCell("empty", 0, 0),
      ],
    };
  }

  // Knot 3 (Player's own knot from Reflection 2): enters row 2, weaves up to row 0 and down to row 1 exit
  // Path: (0,2)[W+N rot3, a] -> (0,1)[S+E rot1] -> (1,1)[W+N rot3] -> (1,0)[S+E rot1, b]
  // -> (2,0)[W+S rot2] -> (2,1)[N+S straight rot1] -> (2,2)[N+E rot0, c] -> (3,2)[W+N rot3] -> (3,1)[S+E rot1 -> exits E!]
  return {
    id: 2,
    title: "Tercer nudo · Tu propio nudo",
    entryRow: 2,
    exitRow: 1,
    nodeLabels: labels ?? {
      a: "Lo que pasó",
      b: "Lo que sentí",
      c: "Lo que necesitaba",
    },
    cells: [
      // Row 0
      makeCell("empty", 0, 0),
      makeCell("corner", 1, 3, "b"),
      makeCell("corner", 2, 0),
      makeCell("empty", 0, 0),
      // Row 1
      makeCell("corner", 1, 0),
      makeCell("corner", 3, 2),
      makeCell("straight", 1, 0),
      makeCell("corner", 1, 3),
      // Row 2
      makeCell("corner", 3, 1, "a"),
      makeCell("empty", 0, 0),
      makeCell("corner", 0, 2, "c"),
      makeCell("corner", 3, 0),
      // Row 3
      makeCell("empty", 0, 0),
      makeCell("corner", 0, 2),
      makeCell("straight", 0, 1),
      makeCell("empty", 0, 0),
    ],
  };
}
