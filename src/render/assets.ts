import type { AtlasFrame, MapId, MapJson, PropMeta } from "../game/types";
import {
  applyCharacterArtFixes,
  applyFlorDeSombraVioletSwap,
  applySombraPortraitEdgeLight,
  cloneImageToCanvas,
  createWitheredCanvas,
  extractWaterMask,
} from "./artFixes";

export interface LoadedMapAsset {
  id: MapId;
  meta: MapJson;
  ground: HTMLCanvasElement;
  groundWithered: HTMLCanvasElement;
  walkData: Uint8Array;
  walkW: number;
  walkH: number;
  waterMask: { w: number; h: number; mask: Uint8Array } | null;
}

export interface VfxEffectDef {
  frames: string[];
  fps: number;
  loop: boolean;
  blend: "normal" | "add";
  plane: "ground" | "upright";
}

export interface UiNineSlice {
  l: number;
  t: number;
  r: number;
  b: number;
}

export interface GameAssets {
  charsCanvas: HTMLCanvasElement;
  charsFrames: Record<string, AtlasFrame>;
  portraitsCanvas: HTMLCanvasElement;
  portraitsFrames: Record<string, AtlasFrame>;
  propsCanvas: HTMLCanvasElement;
  propsWitheredCanvas: HTMLCanvasElement;
  propsFrames: Record<string, AtlasFrame>;
  propsMeta: Record<string, PropMeta>;
  uiCanvas: HTMLCanvasElement;
  uiFrames: Record<string, AtlasFrame>;
  uiNineSlice: Record<string, UiNineSlice>;
  vfxCanvas: HTMLCanvasElement;
  vfxFrames: Record<string, AtlasFrame>;
  vfxDefs: Record<string, VfxEffectDef>;
  titleImage: HTMLImageElement;
  maps: Record<MapId, LoadedMapAsset>;
  palette: string[];
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "sync";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`No se pudo cargar imagen: ${src}`));
    img.src = src;
  });
}

async function loadJson<T>(src: string): Promise<T> {
  const res = await fetch(src);
  if (!res.ok) throw new Error(`No se pudo cargar JSON: ${src} (${res.status})`);
  return (await res.json()) as T;
}

function extractWalkData(img: HTMLImageElement): { data: Uint8Array; w: number; h: number } {
  const c = cloneImageToCanvas(img);
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  const rgba = ctx.getImageData(0, 0, c.width, c.height).data;
  const out = new Uint8Array(c.width * c.height);
  for (let i = 0; i < out.length; i++) {
    out[i] = rgba[i * 4]! > 127 ? 1 : 0;
  }
  return { data: out, w: c.width, h: c.height };
}

const MAP_IDS: readonly MapId[] = ["hub", "teatro", "zarzal", "huerto", "rio", "estanque"];

async function loadMapAsset(id: MapId): Promise<LoadedMapAsset> {
  const base = `assets/maps/${id}`;
  const [meta, groundImg, walkImg, planImg] = await Promise.all([
    loadJson<MapJson>(`${base}/map.json`),
    loadImage(`${base}/ground.png`),
    loadImage(`${base}/walk.png`),
    loadImage(`${base}/plan_debug.png`),
  ]);

  const ground = cloneImageToCanvas(groundImg);
  const groundWithered = createWitheredCanvas(ground, 0.35, 0.9);
  const walk = extractWalkData(walkImg);
  const waterMask = extractWaterMask(planImg, id);

  return {
    id,
    meta,
    ground,
    groundWithered,
    walkData: walk.data,
    walkW: walk.w,
    walkH: walk.h,
    waterMask,
  };
}

export async function loadAllAssets(onProgress?: (ratio: number) => void): Promise<GameAssets> {
  onProgress?.(0.05);

  const [
    charsImg,
    charsAtlas,
    portraitsImg,
    portraitsAtlas,
    propsImg,
    propsAtlas,
    propsJson,
    uiImg,
    uiAtlas,
    uiMeta,
    vfxImg,
    vfxAtlas,
    vfxJson,
    titleImage,
    paletteJson,
  ] = await Promise.all([
    loadImage("assets/chars/chars.png"),
    loadJson<{ frames: Record<string, AtlasFrame> }>("assets/chars/chars.json"),
    loadImage("assets/portraits/portraits.png"),
    loadJson<{ frames: Record<string, AtlasFrame> }>("assets/portraits/portraits.json"),
    loadImage("assets/props/props.png"),
    loadJson<{ frames: Record<string, AtlasFrame> }>("assets/props/atlas.json"),
    loadJson<{ props: Record<string, PropMeta> }>("assets/props/props.json"),
    loadImage("assets/ui/ui.png"),
    loadJson<{ frames: Record<string, AtlasFrame> }>("assets/ui/ui.json"),
    loadJson<{ nineSlice: Record<string, UiNineSlice> }>("assets/ui/ui_meta.json"),
    loadImage("assets/vfx/vfx.png"),
    loadJson<{ frames: Record<string, AtlasFrame> }>("assets/vfx/vfx_atlas.json"),
    loadJson<{ effects: Record<string, VfxEffectDef> }>("assets/vfx/vfx.json"),
    loadImage("assets/title/title_480x270.png"),
    loadJson<{ colors: string[] }>("assets/style/palette.json"),
  ]);

  onProgress?.(0.5);

  const charsCanvas = cloneImageToCanvas(charsImg);
  applyCharacterArtFixes(charsCanvas, charsAtlas.frames);

  const portraitsCanvas = cloneImageToCanvas(portraitsImg);
  applySombraPortraitEdgeLight(portraitsCanvas, portraitsAtlas.frames);

  const propsCanvas = cloneImageToCanvas(propsImg);
  applyFlorDeSombraVioletSwap(propsCanvas, propsAtlas.frames);
  const propsWitheredCanvas = createWitheredCanvas(propsCanvas, 0.35, 0.9);

  const uiCanvas = cloneImageToCanvas(uiImg);
  const vfxCanvas = cloneImageToCanvas(vfxImg);

  const loadedMaps = await Promise.all(MAP_IDS.map((id) => loadMapAsset(id)));
  const maps = Object.fromEntries(loadedMaps.map((m) => [m.id, m])) as Record<
    MapId,
    LoadedMapAsset
  >;

  onProgress?.(1);

  return {
    charsCanvas,
    charsFrames: charsAtlas.frames,
    portraitsCanvas,
    portraitsFrames: portraitsAtlas.frames,
    propsCanvas,
    propsWitheredCanvas,
    propsFrames: propsAtlas.frames,
    propsMeta: propsJson.props,
    uiCanvas,
    uiFrames: uiAtlas.frames,
    uiNineSlice: uiMeta.nineSlice,
    vfxCanvas,
    vfxFrames: vfxAtlas.frames,
    vfxDefs: vfxJson.effects,
    titleImage,
    maps,
    palette: paletteJson.colors,
  };
}
