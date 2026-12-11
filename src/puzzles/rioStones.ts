export interface RioStoneCoord {
  i: number;
  x: number;
  y: number;
}

export const RIO_STONES: readonly RioStoneCoord[] = [
  { i: 0, x: 470, y: 160 },
  { i: 1, x: 452, y: 150 },
  { i: 2, x: 434, y: 140 },
  { i: 3, x: 416, y: 130 },
  { i: 4, x: 398, y: 120 },
  { i: 5, x: 380, y: 110 },
];

export const RIO_SHARDS: readonly RioStoneCoord[] = [
  { i: 0, x: 560, y: 150 },
  { i: 1, x: 620, y: 128 },
  { i: 2, x: 680, y: 106 },
  { i: 3, x: 740, y: 85 },
  { i: 4, x: 800, y: 63 },
];

export interface DynamicWalkCircle {
  x: number;
  y: number;
  r: number;
}

export function getRioWalkableCircles(
  flippedStones: readonly number[],
  sixthEngraved: boolean,
): DynamicWalkCircle[] {
  const circles: DynamicWalkCircle[] = [];
  for (const idx of flippedStones) {
    const stone = RIO_STONES[idx];
    if (stone) {
      circles.push({ x: stone.x, y: stone.y, r: 18 });
    }
  }
  if (sixthEngraved) {
    const s5 = RIO_STONES[5]!;
    circles.push({ x: s5.x, y: s5.y, r: 22 });
    // Connect smoothly to north bank & south bank
    circles.push({ x: 368, y: 102, r: 20 });
    circles.push({ x: 482, y: 168, r: 20 });
  }
  return circles;
}

export function nextAvailableStoneIndex(flippedStones: readonly number[]): number | null {
  for (let i = 0; i < 5; i++) {
    if (!flippedStones.includes(i)) return i;
  }
  return null;
}
