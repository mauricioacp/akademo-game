export interface EstanqueSocket {
  i: number;
  x: number;
  y: number;
  casts: boolean;
}

export const ESTANQUE_BRIDGE = {
  x: 240,
  y0: 385,
  y1: 85,
  gapCenterY: 200,
  gapHeight: 64,
  width: 32,
} as const;

export const ESTANQUE_SOCKETS: readonly EstanqueSocket[] = [
  { i: 0, x: 150, y: 400, casts: false },
  { i: 1, x: 240, y: 400, casts: false },
  { i: 2, x: 330, y: 400, casts: true },
];

export interface ShadowBridgeProjection {
  socketIndex: number;
  bridgesGap: boolean;
  quad: Array<{ x: number; y: number }>;
  hint: string | null;
}

export interface WalkRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function evaluateShadowBridge(socketIndex: number | null): ShadowBridgeProjection | null {
  if (socketIndex === null) return null;
  const socket = ESTANQUE_SOCKETS[socketIndex];
  if (!socket) return null;

  // Player stands near the south bridgehead (240, 240) or south edge;
  // East socket (330, 400) casts shadow diagonally across the gap at x=240, y=166..234.
  if (socket.casts) {
    return {
      socketIndex,
      bridgesGap: true,
      quad: [
        { x: 224, y: 236 },
        { x: 256, y: 236 },
        { x: 254, y: 164 },
        { x: 226, y: 164 },
      ],
      hint: null,
    };
  }

  if (socketIndex === 0) {
    // West socket casts shadow into water toward the north-east
    return {
      socketIndex,
      bridgesGap: false,
      quad: [
        { x: 232, y: 238 },
        { x: 252, y: 232 },
        { x: 318, y: 174 },
        { x: 294, y: 168 },
      ],
      hint: "Por ahí no. Ponme donde haga falta.",
    };
  }

  // Centre socket casts shadow straight short/wide behind the bridgehead without reaching north edge
  return {
    socketIndex,
    bridgesGap: false,
    quad: [
      { x: 230, y: 238 },
      { x: 250, y: 238 },
      { x: 246, y: 204 },
      { x: 234, y: 204 },
    ],
    hint: "Por ahí no. Ponme donde haga falta.",
  };
}

export function getEstanqueBridgeWalkRects(shadowBridged: boolean): WalkRect[] {
  const halfW = 14;
  const gapTop = ESTANQUE_BRIDGE.gapCenterY - ESTANQUE_BRIDGE.gapHeight / 2; // 168
  const gapBottom = ESTANQUE_BRIDGE.gapCenterY + ESTANQUE_BRIDGE.gapHeight / 2; // 232

  const rects: WalkRect[] = [
    // South half of bridge (connects south bank y=396 to gapBottom=232)
    {
      x: ESTANQUE_BRIDGE.x - halfW,
      y: gapBottom,
      w: halfW * 2,
      h: 400 - gapBottom,
    },
    // North half of bridge (connects gapTop=168 to north clearing y=80)
    {
      x: ESTANQUE_BRIDGE.x - halfW,
      y: 78,
      w: halfW * 2,
      h: gapTop - 78,
    },
  ];

  if (shadowBridged) {
    rects.push({
      x: ESTANQUE_BRIDGE.x - halfW,
      y: gapTop - 6,
      w: halfW * 2,
      h: ESTANQUE_BRIDGE.gapHeight + 12,
    });
  }

  return rects;
}
