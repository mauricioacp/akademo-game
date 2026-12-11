import type { AtlasFrame, MapId } from "../game/types";

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  return [
    Number.parseInt(clean.slice(0, 2), 16),
    Number.parseInt(clean.slice(2, 4), 16),
    Number.parseInt(clean.slice(4, 6), 16),
  ];
}

function imageToCanvas(img: HTMLImageElement): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = img.naturalWidth || img.width;
  c.height = img.naturalHeight || img.height;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0);
  return c;
}

export function cloneImageToCanvas(img: HTMLImageElement): HTMLCanvasElement {
  return imageToCanvas(img);
}

/**
 * Remap Flor de sombra petals from slate-blue to deep violet with warm gold centre.
 * Preserves green foliage pixels untouched and stays 100% hard-edged pixel art.
 */
export function applyFlorDeSombraVioletSwap(
  propsCanvas: HTMLCanvasElement,
  frames: Record<string, AtlasFrame>,
): void {
  const ctx = propsCanvas.getContext("2d", { willReadFrequently: true })!;
  const targetNames = [
    "sombra_bud",
    "sombra_bloom",
    "bloom_sombra_0",
    "bloom_sombra_1",
    "bloom_sombra_2",
    "bloom_sombra_3",
    "bloom_sombra_4",
    "bloom_sombra_5",
  ];

  const swapMap: Record<string, [number, number, number]> = {
    "#23303c": hexToRgb("#341b4e"), // deep violet shadow
    "#2d4657": hexToRgb("#532d7c"), // rich violet midtone
    "#3a5e6f": hexToRgb("#7846a8"), // vibrant violet petal
    "#416f7d": hexToRgb("#a16fd1"), // soft lavender petal highlight
    "#888b90": hexToRgb("#f7e16b"), // bright gold flower centre
    "#888d90": hexToRgb("#f7e16b"),
    "#8a8d92": hexToRgb("#e5a73a"),
    "#737468": hexToRgb("#e5a73a"),
    "#6a6b61": hexToRgb("#dc932e"),
    "#5f635b": hexToRgb("#472669"),
  };

  for (const name of targetNames) {
    const f = frames[name];
    if (!f) continue;
    const imgData = ctx.getImageData(f.x, f.y, f.w, f.h);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      const r = d[i]!;
      const g = d[i + 1]!;
      const b = d[i + 2]!;
      const key =
        "#" +
        r.toString(16).padStart(2, "0") +
        g.toString(16).padStart(2, "0") +
        b.toString(16).padStart(2, "0");
      const mapped = swapMap[key];
      if (mapped) {
        d[i] = mapped[0];
        d[i + 1] = mapped[1];
        d[i + 2] = mapped[2];
      } else if (b > r + 6 && b >= g - 4 && g < 130) {
        // Any remaining cool blue-slate petal pixel shifts cleanly into violet
        d[i] = Math.min(255, Math.round(b * 0.95));
        d[i + 1] = Math.round(g * 0.56);
        d[i + 2] = Math.min(255, Math.round(b * 1.25));
      }
    }
    ctx.putImageData(imgData, f.x, f.y);
  }
}

/**
 * Make Leo visibly shorter (~33 px) and Vera slightly taller (~41 px) with crisp
 * integer pixel row operations (zero blurring, feet kept anchored at y=61),
 * and add glowing amber eye accents to Sombra sprites.
 */
export function applyCharacterArtFixes(
  charsCanvas: HTMLCanvasElement,
  frames: Record<string, AtlasFrame>,
): void {
  const ctx = charsCanvas.getContext("2d", { willReadFrequently: true })!;

  // 1. Leo: cleanly remove 7 torso/leg rows (~32 px tall, keeping feet at y=61 and head/glasses intact)
  const leoDropRows = new Set([41, 44, 47, 50, 53, 56, 58]);
  for (const [name, f] of Object.entries(frames)) {
    if (!name.startsWith("leo_")) continue;
    const src = ctx.getImageData(f.x, f.y, f.w, f.h);
    const dst = ctx.createImageData(f.w, f.h);
    let dstRow = f.h - 1;
    for (let y = f.h - 1; y >= 0; y--) {
      if (leoDropRows.has(y)) continue;
      if (dstRow < 0) break;
      for (let x = 0; x < f.w; x++) {
        const si = (y * f.w + x) * 4;
        const di = (dstRow * f.w + x) * 4;
        dst.data[di] = src.data[si]!;
        dst.data[di + 1] = src.data[si + 1]!;
        dst.data[di + 2] = src.data[si + 2]!;
        dst.data[di + 3] = src.data[si + 3]!;
      }
      dstRow--;
    }
    ctx.putImageData(dst, f.x, f.y);
  }

  // 2. Vera: insert 5 duplicated crisp rows in her long teal coat/legs (~42 px tall, visibly taller than player)
  const veraDupRows = new Set([44, 48, 51, 55, 58]);
  for (const [name, f] of Object.entries(frames)) {
    if (!name.startsWith("vera_")) continue;
    const src = ctx.getImageData(f.x, f.y, f.w, f.h);
    const dst = ctx.createImageData(f.w, f.h);
    let dstRow = f.h - 1;
    for (let y = f.h - 1; y >= 0 && dstRow >= 0; y--) {
      const copies = veraDupRows.has(y) ? 2 : 1;
      for (let c = 0; c < copies && dstRow >= 0; c++) {
        for (let x = 0; x < f.w; x++) {
          const si = (y * f.w + x) * 4;
          const di = (dstRow * f.w + x) * 4;
          dst.data[di] = src.data[si]!;
          dst.data[di + 1] = src.data[si + 1]!;
          dst.data[di + 2] = src.data[si + 2]!;
          dst.data[di + 3] = src.data[si + 3]!;
        }
        dstRow--;
      }
    }
    ctx.putImageData(dst, f.x, f.y);
  }

  // 3. Sombra: add crisp amber eye pixels on S/E/W facings so the silhouette feels alive
  const amber = hexToRgb("#f7e16b");
  for (const [name, f] of Object.entries(frames)) {
    if (!name.startsWith("sombra_") || name.includes("_N")) continue;
    const imgData = ctx.getImageData(f.x, f.y, f.w, f.h);
    const d = imgData.data;
    // Find topmost non-transparent row to locate face cleanly regardless of walk bob
    let topY = f.h;
    for (let y = 0; y < f.h && topY === f.h; y++) {
      for (let x = 0; x < f.w; x++) {
        if (d[(y * f.w + x) * 4 + 3]! > 0) {
          topY = y;
          break;
        }
      }
    }
    const eyeY = Math.min(f.h - 1, topY + 9);
    const setPx = (x: number, y: number) => {
      if (x < 0 || x >= f.w || y < 0 || y >= f.h) return;
      const i = (y * f.w + x) * 4;
      if (d[i + 3]! > 0) {
        d[i] = amber[0];
        d[i + 1] = amber[1];
        d[i + 2] = amber[2];
      }
    };
    if (name.includes("_S")) {
      setPx(22, eyeY);
      setPx(25, eyeY);
    } else if (name.includes("_E")) {
      setPx(26, eyeY);
    } else if (name.includes("_W")) {
      setPx(21, eyeY);
    }
    ctx.putImageData(imgData, f.x, f.y);
  }
}

/**
 * Give Sombra portraits crisp 1-px cool-teal edge-light + warm amber eye glints in code.
 */
export function applySombraPortraitEdgeLight(
  portraitsCanvas: HTMLCanvasElement,
  frames: Record<string, AtlasFrame>,
): void {
  const ctx = portraitsCanvas.getContext("2d", { willReadFrequently: true })!;
  const rimCool = hexToRgb("#6bb4c7");
  const rimSoft = hexToRgb("#416f7d");
  const amberEye = hexToRgb("#f7e16b");

  for (const [name, f] of Object.entries(frames)) {
    if (!name.startsWith("sombra_")) continue;
    const imgData = ctx.getImageData(f.x, f.y, f.w, f.h);
    const d = imgData.data;

    // Sample corner background color
    const bgR = d[0]!;
    const bgG = d[1]!;
    const bgB = d[2]!;
    const isBg = (idx: number) =>
      Math.abs(d[idx]! - bgR) + Math.abs(d[idx + 1]! - bgG) + Math.abs(d[idx + 2]! - bgB) <= 18;

    const mask = new Uint8Array(f.w * f.h);
    for (let y = 0; y < f.h; y++) {
      for (let x = 0; x < f.w; x++) {
        mask[y * f.w + x] = isBg((y * f.w + x) * 4) ? 0 : 1;
      }
    }

    // Apply crisp upper-left cool-teal rim-light along silhouette boundary
    for (let y = 1; y < f.h - 1; y++) {
      for (let x = 1; x < f.w - 1; x++) {
        const p = y * f.w + x;
        if (mask[p] !== 1) continue;
        const leftEmpty = mask[p - 1] === 0;
        const topEmpty = mask[p - f.w] === 0;
        const rightEmpty = mask[p + 1] === 0;
        if (leftEmpty || topEmpty) {
          const i = p * 4;
          d[i] = rimCool[0];
          d[i + 1] = rimCool[1];
          d[i + 2] = rimCool[2];
        } else if (rightEmpty && y < f.h * 0.72) {
          const i = p * 4;
          d[i] = rimSoft[0];
          d[i + 1] = rimSoft[1];
          d[i + 2] = rimSoft[2];
        }
      }
    }

    // Subtle amber highlight in the darkest eye-band pixels for face crops (64x64)
    if (f.w === 64 && f.h === 64) {
      for (let y = 26; y <= 34; y++) {
        for (let x = 22; x <= 46; x++) {
          const pxIdx: number = y * 64 + x;
          if (mask[pxIdx] !== 1) continue;
          const i = pxIdx * 4;
          const lum = d[i]! + d[i + 1]! + d[i + 2]!;
          // Tiny sparkle only on deep pupil pixels surrounded by skin/face pixels
          if (lum < 85 && (x === 28 || x === 40) && y === 30) {
            d[i] = amberEye[0];
            d[i + 1] = amberEye[1];
            d[i + 2] = amberEye[2];
          }
        }
      }
    }

    ctx.putImageData(imgData, f.x, f.y);
  }
}

/**
 * Create a desaturated / slightly darkened version of a ground or sprite canvas
 * for the unsolved-zone grading (saturation 0.35, value -10%).
 */
export function createWitheredCanvas(
  source: HTMLCanvasElement,
  saturation = 0.35,
  valueScale = 0.9,
): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = source.width;
  c.height = source.height;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(source, 0, 0);
  const imgData = ctx.getImageData(0, 0, c.width, c.height);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const r = d[i]!;
    const g = d[i + 1]!;
    const b = d[i + 2]!;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    d[i] = Math.round((lum + (r - lum) * saturation) * valueScale * 0.94);
    d[i + 1] = Math.round((lum + (g - lum) * saturation) * valueScale * 0.99);
    d[i + 2] = Math.min(255, Math.round((lum + (b - lum) * saturation) * valueScale * 1.07));
  }
  ctx.putImageData(imgData, 0, 0);
  return c;
}

/**
 * Extract 1-bit water pixel mask from plan_debug.png so water shimmer/flow stays inside water.
 */
export function extractWaterMask(
  planImg: HTMLImageElement,
  mapId: MapId,
): { w: number; h: number; mask: Uint8Array } | null {
  if (mapId !== "rio" && mapId !== "hub" && mapId !== "estanque") return null;
  const c = imageToCanvas(planImg);
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  const data = ctx.getImageData(0, 0, c.width, c.height).data;
  const mask = new Uint8Array(c.width * c.height);
  let count = 0;

  for (let i = 0; i < mask.length; i++) {
    const r = data[i * 4]!;
    const g = data[i * 4 + 1]!;
    const b = data[i * 4 + 2]!;
    if (mapId === "rio") {
      // Bright turquoise river band in rio/plan_debug.png
      if (b > 140 && g > 140 && r < 120) {
        mask[i] = 1;
        count++;
      }
    } else if (mapId === "hub") {
      // Deep blue pond in hub/plan_debug.png
      if (b > r + 40 && b > 80 && g < 130) {
        mask[i] = 1;
        count++;
      }
    } else if (mapId === "estanque") {
      // Near-black teal pond in estanque/plan_debug.png (inside the circle)
      const x = i % c.width;
      const y = Math.floor(i / c.width);
      const dx = (x - 240) / 192;
      const dy = (y - 238) / 145;
      if (dx * dx + dy * dy <= 1 && r < 40 && g < 55 && b < 65) {
        mask[i] = 1;
        count++;
      }
    }
  }

  return count > 0 ? { w: c.width, h: c.height, mask } : null;
}
