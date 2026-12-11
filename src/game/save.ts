import { DEFAULT_PLAYER_NAME, SAVE_KEY, SAVE_VERSION, V1_SAVE_KEY } from "../tuning";
import {
  createDefaultSettings,
  createInitialBeds,
  createInitialProgress,
  createInitialState,
  syncChapterUnlocks,
} from "./state";
import type {
  AccompanyPeer,
  AccompanyTag,
  BedStage,
  ChapterId,
  ChapterStatus,
  Facing,
  GameState,
  MapId,
  PromptId,
  ReflectionAnswer,
  ValueId,
} from "./types";

const VALID_MAPS: readonly MapId[] = ["hub", "teatro", "zarzal", "huerto", "rio", "estanque"];
const VALID_FACINGS: readonly Facing[] = ["S", "E", "N", "W"];
const VALID_CHAPTERS: readonly ChapterId[] = [
  "c1",
  "c2",
  "c3",
  "c4",
  "c5",
  "finale",
  "epilogue",
];
const VALID_STATUSES: readonly ChapterStatus[] = ["locked", "open", "done"];
const VALID_VALUES: readonly ValueId[] = [
  "autoconocimiento",
  "responsabilidad",
  "autoestima",
  "amor",
  "talento",
  "felicidad",
  "bien_comun",
];
const VALID_PEERS: readonly AccompanyPeer[] = ["dani", "joel", "ainhoa", "maru", "vera"];
const VALID_TAGS: readonly AccompanyTag[] = [
  "escuchar",
  "preguntar",
  "aconsejar",
  "arreglar",
  "quitar_hierro",
];
const VALID_PROMPTS: readonly PromptId[] = [
  "r0_partida",
  "r1_cuando_nadie",
  "r2_enfado",
  "r3_valores",
  "r4_historia",
  "r5a_talento",
  "r5b_autocompasion",
  "r6a_nota",
  "r6b_un_paso",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readString(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : fallback;
}

function readNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function readStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function readNumberArray(value: unknown): number[] {
  return Array.isArray(value)
    ? value.filter((item): item is number => typeof item === "number" && Number.isFinite(item))
    : [];
}

function parseAnswer(raw: unknown): ReflectionAnswer | null {
  if (!isRecord(raw)) return null;
  const skipped = raw.skipped === true;
  const at = readString(raw.at, new Date().toISOString());
  const out: ReflectionAnswer = { skipped, at };
  if (typeof raw.text === "string" && raw.text.trim().length > 0) out.text = raw.text.trim();
  if (Array.isArray(raw.chips)) {
    const chips = readStringArray(raw.chips);
    if (chips.length > 0) out.chips = chips;
  }
  if (typeof raw.secondaryText === "string" && raw.secondaryText.trim().length > 0) {
    out.secondaryText = raw.secondaryText.trim();
  }
  if (Array.isArray(raw.secondaryChips)) {
    const sc = readStringArray(raw.secondaryChips);
    if (sc.length > 0) out.secondaryChips = sc;
  }
  if (typeof raw.tertiaryText === "string" && raw.tertiaryText.trim().length > 0) {
    out.tertiaryText = raw.tertiaryText.trim();
  }
  return out;
}

export function parseSave(raw: string): GameState | null {
  try {
    const data: unknown = JSON.parse(raw);
    if (!isRecord(data)) return null;
    if (data.version !== SAVE_VERSION) return null;

    const base = createInitialState(readString(data.name, DEFAULT_PLAYER_NAME));
    base.startedAt = readString(data.startedAt, base.startedAt);
    base.map = VALID_MAPS.includes(data.map as MapId) ? (data.map as MapId) : "hub";

    if (isRecord(data.pos)) {
      base.pos = {
        x: readNumber(data.pos.x, base.pos.x),
        y: readNumber(data.pos.y, base.pos.y),
        facing: VALID_FACINGS.includes(data.pos.facing as Facing)
          ? (data.pos.facing as Facing)
          : "N",
      };
    }

    if (isRecord(data.chapters)) {
      for (const ch of VALID_CHAPTERS) {
        const st = data.chapters[ch];
        if (VALID_STATUSES.includes(st as ChapterStatus)) {
          base.chapters[ch] = st as ChapterStatus;
        }
      }
    }

    if (isRecord(data.answers)) {
      for (const pid of VALID_PROMPTS) {
        const parsed = parseAnswer(data.answers[pid]);
        if (parsed) base.answers[pid] = parsed;
      }
    }

    if (isRecord(data.choices)) {
      const c = data.choices;
      if (typeof c.mask === "string") base.choices.mask = c.mask as GameState["choices"]["mask"];
      if (typeof c.maskLabel === "string") base.choices.maskLabel = c.maskLabel;
      if (typeof c.maskPedestalIndex === "number") {
        base.choices.maskPedestalIndex = c.maskPedestalIndex;
      }
      if (typeof c.joelEmotion === "string") base.choices.joelEmotion = c.joelEmotion;
      if (Array.isArray(c.values) && c.values.length === 3) {
        const vals = readStringArray(c.values);
        if (vals.length === 3) base.choices.values = [vals[0], vals[1], vals[2]];
      }
      if (Array.isArray(c.valueSproutIndices) && c.valueSproutIndices.length === 3) {
        const idxs = readNumberArray(c.valueSproutIndices);
        if (idxs.length === 3) base.choices.valueSproutIndices = [idxs[0], idxs[1], idxs[2]];
      }
      if (typeof c.valueChosenForR3 === "string") base.choices.valueChosenForR3 = c.valueChosenForR3;
      if (c.maruSeed === "now" || c.maruSeed === "later") base.choices.maruSeed = c.maruSeed;
      if (
        c.sharedPrompt === "none" ||
        VALID_PROMPTS.includes(c.sharedPrompt as PromptId)
      ) {
        base.choices.sharedPrompt = c.sharedPrompt as PromptId | "none";
      }
    }

    if (isRecord(data.accompany)) {
      for (const peer of VALID_PEERS) {
        const tag = data.accompany[peer];
        if (VALID_TAGS.includes(tag as AccompanyTag)) {
          base.accompany[peer] = tag as AccompanyTag;
        }
      }
    }

    if (isRecord(data.found)) {
      base.found.recuerdos = [...new Set(readStringArray(data.found.recuerdos))];
      base.found.notas = [...new Set(readNumberArray(data.found.notas))].filter(
        (n) => n >= 1 && n <= 7,
      );
    }

    if (isRecord(data.beds)) {
      const beds = createInitialBeds();
      for (const vid of VALID_VALUES) {
        const stage = data.beds[vid];
        if (stage === 0 || stage === 1 || stage === 2) beds[vid] = stage as BedStage;
      }
      base.beds = beds;
    }

    if (isRecord(data.progress)) {
      const p = createInitialProgress();
      const rawP = data.progress;
      for (const key of Object.keys(p) as Array<keyof typeof p>) {
        const def = p[key];
        const val = rawP[key];
        if (typeof def === "boolean" && typeof val === "boolean") {
          (p as unknown as Record<string, unknown>)[key] = val;
        } else if (typeof def === "number" && typeof val === "number" && Number.isFinite(val)) {
          (p as unknown as Record<string, unknown>)[key] = val;
        } else if (Array.isArray(def) && Array.isArray(val)) {
          if (key === "knotsSolved" || key === "rioShardsCollected" || key === "rioStonesFlipped") {
            (p as unknown as Record<string, unknown>)[key] = [...new Set(readNumberArray(val))];
          } else {
            (p as unknown as Record<string, unknown>)[key] = [...new Set(readStringArray(val))];
          }
        }
      }
      base.progress = p;
    }

    base.visitedMaps = readStringArray(data.visitedMaps).filter((m): m is MapId =>
      VALID_MAPS.includes(m as MapId),
    );

    if (isRecord(data.settings)) {
      const s = createDefaultSettings();
      const rs = data.settings;
      s.masterVolume = Math.max(0, Math.min(1, readNumber(rs.masterVolume, s.masterVolume)));
      s.musicVolume = Math.max(0, Math.min(1, readNumber(rs.musicVolume, s.musicVolume)));
      s.sfxVolume = Math.max(0, Math.min(1, readNumber(rs.sfxVolume, s.sfxVolume)));
      s.muted = rs.muted === true;
      if (rs.textSpeed === "slow" || rs.textSpeed === "normal" || rs.textSpeed === "instant") {
        s.textSpeed = rs.textSpeed;
      }
      if (rs.fontMode === "pixel" || rs.fontMode === "readable") s.fontMode = rs.fontMode;
      s.largeText = rs.largeText === true;
      if (typeof rs.reducedMotion === "boolean") s.reducedMotion = rs.reducedMotion;
      if (rs.touchControls === "auto" || rs.touchControls === "always" || rs.touchControls === "off") {
        s.touchControls = rs.touchControls;
      }
      base.settings = s;
    }

    syncChapterUnlocks(base);
    return base;
  } catch {
    return null;
  }
}

export interface MigrationResult {
  state: GameState | null;
  migratedFromV1: boolean;
}

export function migrateV1Save(storage: Storage, v1Key = V1_SAVE_KEY): GameState | null {
  const raw = storage.getItem(v1Key);
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return null;
    const rawName = typeof parsed.playerName === "string" ? parsed.playerName.trim() : "";
    const migratedName =
      rawName.length > 0 && rawName !== "Caminante" ? rawName : DEFAULT_PLAYER_NAME;
    const next = createInitialState(migratedName);
    if (parsed.muted === true) {
      next.settings.muted = true;
    }
    storage.removeItem(v1Key);
    return next;
  } catch {
    storage.removeItem(v1Key);
    return null;
  }
}

export function serializeSave(state: GameState): string {
  return JSON.stringify(state);
}

export function writeSave(state: GameState, storage: Storage, key = SAVE_KEY): void {
  try {
    storage.setItem(key, serializeSave(state));
  } catch {
    // Ignore storage quota / private-mode write errors
  }
}

export function readSaveWithMigration(
  storage: Storage,
  key = SAVE_KEY,
  v1Key = V1_SAVE_KEY,
): MigrationResult {
  const raw = storage.getItem(key);
  if (raw) {
    const parsed = parseSave(raw);
    if (parsed) return { state: parsed, migratedFromV1: false };
  }
  const migrated = migrateV1Save(storage, v1Key);
  if (migrated) {
    writeSave(migrated, storage, key);
    return { state: migrated, migratedFromV1: true };
  }
  return { state: null, migratedFromV1: false };
}

export function readSave(storage: Storage, key = SAVE_KEY): GameState | null {
  return readSaveWithMigration(storage, key).state;
}

export function clearSave(storage: Storage, key = SAVE_KEY, v1Key = V1_SAVE_KEY): void {
  storage.removeItem(key);
  storage.removeItem(v1Key);
}

export class MemoryStorage implements Storage {
  private data = new Map<string, string>();
  get length(): number {
    return this.data.size;
  }
  clear(): void {
    this.data.clear();
  }
  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }
  key(index: number): string | null {
    return [...this.data.keys()][index] ?? null;
  }
  removeItem(key: string): void {
    this.data.delete(key);
  }
  setItem(key: string, value: string): void {
    this.data.set(key, String(value));
  }
}
