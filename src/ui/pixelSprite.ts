import type { AtlasFrame, CharacterId, PortraitExpr } from "../game/types";
import type { GameAssets, UiNineSlice } from "../render/assets";

export function drawAtlasFrameToCanvas(
  canvas: HTMLCanvasElement,
  source: HTMLCanvasElement,
  frame: AtlasFrame,
  scale = 2,
): void {
  canvas.width = frame.w * scale;
  canvas.height = frame.h * scale;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(source, frame.x, frame.y, frame.w, frame.h, 0, 0, canvas.width, canvas.height);
}

export function renderPortraitCanvas(
  canvas: HTMLCanvasElement,
  assets: GameAssets,
  char: CharacterId,
  expr: PortraitExpr,
  scale = 2,
): void {
  const frameFrame = assets.uiFrames.portrait_frame;
  const faceFrame =
    assets.portraitsFrames[`${char}_${expr}_face`] ?? assets.portraitsFrames[`${char}_0_face`];
  const w = (frameFrame?.w ?? 72) * scale;
  const h = (frameFrame?.h ?? 72) * scale;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, w, h);

  if (frameFrame) {
    ctx.drawImage(
      assets.uiCanvas,
      frameFrame.x,
      frameFrame.y,
      frameFrame.w,
      frameFrame.h,
      0,
      0,
      w,
      h,
    );
  }
  if (faceFrame) {
    // Portrait frame has opaque dark centre; draw 64x64 face centered on top (4px inset)
    const pad = 4 * scale;
    ctx.drawImage(
      assets.portraitsCanvas,
      faceFrame.x,
      faceFrame.y,
      faceFrame.w,
      faceFrame.h,
      pad,
      pad,
      faceFrame.w * scale,
      faceFrame.h * scale,
    );
  }
}

export function drawNineSlice(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  frame: AtlasFrame,
  slice: UiNineSlice,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  pxScale = 1,
): void {
  ctx.imageSmoothingEnabled = false;
  const { l, t, r, b } = slice;
  const cw = frame.w - l - r;
  const ch = frame.h - t - b;
  const dl = l * pxScale;
  const dt = t * pxScale;
  const dr = r * pxScale;
  const db = b * pxScale;
  const dcw = Math.max(0, dw - dl - dr);
  const dch = Math.max(0, dh - dt - db);

  // Corners
  ctx.drawImage(source, frame.x, frame.y, l, t, dx, dy, dl, dt);
  ctx.drawImage(source, frame.x + frame.w - r, frame.y, r, t, dx + dw - dr, dy, dr, dt);
  ctx.drawImage(source, frame.x, frame.y + frame.h - b, l, b, dx, dy + dh - db, dl, db);
  ctx.drawImage(
    source,
    frame.x + frame.w - r,
    frame.y + frame.h - b,
    r,
    b,
    dx + dw - dr,
    dy + dh - db,
    dr,
    db,
  );
  // Edges
  if (dcw > 0) {
    ctx.drawImage(source, frame.x + l, frame.y, cw, t, dx + dl, dy, dcw, dt);
    ctx.drawImage(source, frame.x + l, frame.y + frame.h - b, cw, b, dx + dl, dy + dh - db, dcw, db);
  }
  if (dch > 0) {
    ctx.drawImage(source, frame.x, frame.y + t, l, ch, dx, dy + dt, dl, dch);
    ctx.drawImage(
      source,
      frame.x + frame.w - r,
      frame.y + t,
      r,
      ch,
      dx + dw - dr,
      dy + dt,
      dr,
      dch,
    );
  }
  // Center
  if (dcw > 0 && dch > 0) {
    ctx.drawImage(source, frame.x + l, frame.y + t, cw, ch, dx + dl, dy + dt, dcw, dch);
  }
}
