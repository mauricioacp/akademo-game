import { BRAND_AMBER, BRAND_TEAL } from "../tuning";
import { buildLetter } from "./letter";
import { VALUE_DEFS } from "./state";
import type { AtlasFrame, GameState } from "./types";

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function formatIcsDateOnly(date: Date): string {
  return `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(date.getUTCDate())}`;
}

function formatIcsStamp(date: Date): string {
  return `${formatIcsDateOnly(date)}T${pad2(date.getUTCHours())}${pad2(date.getUTCMinutes())}${pad2(date.getUTCSeconds())}Z`;
}

function escapeIcsText(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
}

export function buildLetterIcs(state: GameState, now = new Date()): string {
  const target = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const nextDay = new Date(target.getTime() + 24 * 60 * 60 * 1000);
  const letter = buildLetter(state, now);
  const uid = `el-jardin-${now.getTime()}@laakademia.local`;
  const r6b = state.answers.r6b_un_paso;
  const stepNote =
    r6b && !r6b.skipped && r6b.text && r6b.secondaryText
      ? `Tu paso: cuando ${r6b.text}, voy a ${r6b.secondaryText}.`
      : "Un momento tranquilo para releer tu carta y mirar qué ha cambiado.";

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//El Jardin de Akademo//La Akademia//ES",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${formatIcsStamp(now)}`,
    `DTSTART;VALUE=DATE:${formatIcsDateOnly(target)}`,
    `DTEND;VALUE=DATE:${formatIcsDateOnly(nextDay)}`,
    "SUMMARY:Releer mi carta del Jardín de Akademo",
    `DESCRIPTION:${escapeIcsText(`${stepNote}\n\n${letter.plainText}`)}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

export interface LetterArtSources {
  uiCanvas: HTMLCanvasElement;
  uiFrames: Record<string, AtlasFrame>;
  propsCanvas: HTMLCanvasElement;
  propsFrames: Record<string, AtlasFrame>;
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const trial = current ? `${current} ${word}` : word;
    if (ctx.measureText(trial).width <= maxWidth) {
      current = trial;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function renderLetterExportCanvas(
  state: GameState,
  art?: LetterArtSources,
  now = new Date(),
): HTMLCanvasElement {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;

  const letter = buildLetter(state, now);

  // Outer night-garden background
  ctx.fillStyle = "#152828";
  ctx.fillRect(0, 0, W, H);

  // Subtle pixel frame
  const pad = 42;
  ctx.fillStyle = letter.hasGoldBorder ? BRAND_AMBER : "#4b382c";
  ctx.fillRect(pad - 8, pad - 8, W - (pad - 8) * 2, H - (pad - 8) * 2);
  ctx.fillStyle = letter.hasGoldBorder ? "#f7e16b" : "#888266";
  ctx.fillRect(pad - 3, pad - 3, W - (pad - 3) * 2, H - (pad - 3) * 2);

  // Warm parchment paper
  ctx.fillStyle = "#f4ebd3";
  ctx.fillRect(pad, pad, W - pad * 2, H - pad * 2);

  // Subtle horizontal ruled paper texture
  ctx.fillStyle = "rgba(136, 130, 102, 0.14)";
  for (let y = pad + 170; y < H - pad - 180; y += 36) {
    ctx.fillRect(pad + 56, y, W - (pad + 56) * 2, 1);
  }

  // Draw 4 mirrored pixel letter_corner ornaments if art is provided
  if (art && art.uiFrames.letter_corner) {
    const f = art.uiFrames.letter_corner;
    const size = 96;
    const drawCorner = (x: number, y: number, fx: number, fy: number) => {
      ctx.save();
      ctx.translate(x + (fx < 0 ? size : 0), y + (fy < 0 ? size : 0));
      ctx.scale(fx, fy);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(art.uiCanvas, f.x, f.y, f.w, f.h, 0, 0, size, size);
      ctx.restore();
    };
    drawCorner(pad + 14, pad + 14, 1, 1);
    drawCorner(W - pad - 14 - size, pad + 14, -1, 1);
    drawCorner(pad + 14, H - pad - 14 - size, 1, -1);
    drawCorner(W - pad - 14 - size, H - pad - 14 - size, -1, -1);
  }

  // Header
  ctx.fillStyle = BRAND_TEAL;
  ctx.font = '600 22px "Figtree", system-ui, sans-serif';
  ctx.textAlign = "center";
  ctx.fillText("EL JARDÍN DE AKADEMO", W / 2, pad + 78);

  ctx.fillStyle = "#262320";
  ctx.font = '700 40px "Figtree", system-ui, sans-serif';
  ctx.fillText("Un nuevo punto de partida", W / 2, pad + 128);

  // Divider accent
  ctx.fillStyle = BRAND_AMBER;
  ctx.fillRect(W / 2 - 90, pad + 146, 180, 4);

  // Body paragraphs
  ctx.textAlign = "left";
  const textX = pad + 78;
  const maxW = W - (pad + 78) * 2;
  let y = pad + 204;

  const fontSize = letter.paragraphs.length > 7 ? 23 : 25;
  const lineH = Math.round(fontSize * 1.44);

  if (!letter.allSkipped) {
    ctx.fillStyle = "#1a1916";
    ctx.font = `700 ${fontSize + 2}px "Figtree", system-ui, sans-serif`;
    ctx.fillText(letter.greeting, textX, y);
    y += lineH + 8;
  }

  ctx.font = `400 ${fontSize}px "Figtree", system-ui, sans-serif`;
  ctx.fillStyle = "#262320";
  for (const para of letter.paragraphs) {
    const lines = wrapLines(ctx, para, maxW);
    for (const line of lines) {
      ctx.fillText(line, textX, y);
      y += lineH;
    }
    y += 10;
  }

  // Closing
  y = Math.max(y + 6, H - pad - 340);
  ctx.fillStyle = BRAND_TEAL;
  ctx.font = `600 ${fontSize - 1}px "Figtree", system-ui, sans-serif`;
  for (const cline of letter.closing.split("\n")) {
    ctx.fillText(cline, textX, y);
    y += lineH - 2;
  }
  y += 6;
  ctx.fillStyle = "#56422f";
  ctx.font = `500 20px "Figtree", system-ui, sans-serif`;
  ctx.fillText(letter.signature, textX, y);

  // 3 chosen values pills
  const pillY = H - pad - 188;
  if (letter.values) {
    ctx.font = '600 18px "Figtree", system-ui, sans-serif';
    ctx.textAlign = "center";
    const spacing = 220;
    const startX = W / 2 - spacing;
    letter.values.forEach((val, idx) => {
      const cx = startX + idx * spacing;
      ctx.fillStyle = "#e6d8b5";
      ctx.fillRect(cx - 94, pillY - 22, 188, 34);
      ctx.strokeStyle = BRAND_AMBER;
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - 94, pillY - 22, 188, 34);
      ctx.fillStyle = "#262320";
      ctx.fillText(val, cx, pillY);
    });
  }

  // Row of 7 bloomed garden beds + Vera's lantern at bottom
  const flowerY = H - pad - 76;
  if (art) {
    const stepX = 104;
    const baseX = W / 2 - stepX * 3;
    VALUE_DEFS.forEach((v, idx) => {
      const stage = state.beds[v.id];
      const frameKey =
        stage >= 2
          ? `${v.flowerId}_bloom`
          : stage === 1
            ? `${v.flowerId}_bud`
            : `${v.flowerId}_sprout`;
      const f = art.propsFrames[frameKey] ?? art.propsFrames.sprout_dormant;
      if (f) {
        const scale = 3;
        const dw = f.w * scale;
        const dh = f.h * scale;
        const cx = Math.round(baseX + idx * stepX);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(
          art.propsCanvas,
          f.x,
          f.y,
          f.w,
          f.h,
          Math.round(cx - dw / 2),
          Math.round(flowerY - dh),
          dw,
          dh,
        );
      }
      ctx.fillStyle = "#4b382c";
      ctx.font = '500 13px "Figtree", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.fillText(v.label, baseX + idx * stepX, flowerY + 20);
    });

    const lantern = art.propsFrames.lantern;
    if (lantern) {
      const scale = 3;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        art.propsCanvas,
        lantern.x,
        lantern.y,
        lantern.w,
        lantern.h,
        W - pad - 76,
        H - pad - 120,
        lantern.w * scale,
        lantern.h * scale,
      );
    }
  }

  return canvas;
}

export function triggerFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadLetterPng(state: GameState, art?: LetterArtSources): Promise<string> {
  const canvas = renderLetterExportCanvas(state, art);
  const dataUrl = canvas.toDataURL("image/png");
  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      if (blob) {
        triggerFileDownload(blob, "un-nuevo-punto-de-partida.png");
      }
      resolve(dataUrl);
    }, "image/png");
  });
}

export function downloadLetterTxt(state: GameState): void {
  const letter = buildLetter(state);
  const blob = new Blob([letter.plainText], { type: "text/plain;charset=utf-8" });
  triggerFileDownload(blob, "un-nuevo-punto-de-partida.txt");
}

export function downloadLetterIcs(state: GameState): void {
  const ics = buildLetterIcs(state);
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  triggerFileDownload(blob, "releer-mi-carta-jardin-de-akademo.ics");
}
