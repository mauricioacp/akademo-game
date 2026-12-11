import { DEFAULT_PLAYER_NAME, SAVE_VERSION } from "../tuning";
import type {
  BedStage,
  ChapterId,
  FlowerId,
  GameSettings,
  GameState,
  MapId,
  TimeOfDay,
  ValueId,
  ZoneProgress,
} from "./types";

export interface ValueDefinition {
  id: ValueId;
  label: string;
  flowerId: FlowerId;
  flowerName: string;
  bedIndex: number;
  chapter: ChapterId;
  accentColor: string;
}

export const VALUE_DEFS: readonly ValueDefinition[] = [
  {
    id: "autoconocimiento",
    label: "Autoconocimiento",
    flowerId: "lirio",
    flowerName: "Lirio de espejo",
    bedIndex: 0,
    chapter: "c1",
    accentColor: "#9cc5d8",
  },
  {
    id: "responsabilidad",
    label: "Responsabilidad",
    flowerId: "cardo",
    flowerName: "Cardo dorado",
    bedIndex: 1,
    chapter: "c2",
    accentColor: "#e5a73a",
  },
  {
    id: "autoestima",
    label: "Autoestima",
    flowerId: "farolillo",
    flowerName: "Farolillo",
    bedIndex: 2,
    chapter: "c3",
    accentColor: "#dc932e",
  },
  {
    id: "amor",
    label: "Amor",
    flowerId: "guayacan",
    flowerName: "Guayacán",
    bedIndex: 3,
    chapter: "c4",
    accentColor: "#f7e16b",
  },
  {
    id: "talento",
    label: "Talento",
    flowerId: "sombra",
    flowerName: "Flor de sombra",
    bedIndex: 4,
    chapter: "c5",
    accentColor: "#a16fd1",
  },
  {
    id: "felicidad",
    label: "Felicidad",
    flowerId: "margarita",
    flowerName: "Margarita de alba",
    bedIndex: 5,
    chapter: "finale",
    accentColor: "#f1e1bc",
  },
  {
    id: "bien_comun",
    label: "Bien común",
    flowerId: "hiedra",
    flowerName: "Hiedra de ondas",
    bedIndex: 6,
    chapter: "finale",
    accentColor: "#8a923f",
  },
] as const;

export const VALUE_BY_ID: Record<ValueId, ValueDefinition> = Object.fromEntries(
  VALUE_DEFS.map((v) => [v.id, v]),
) as Record<ValueId, ValueDefinition>;

export function detectReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function createDefaultSettings(): GameSettings {
  return {
    masterVolume: 0.75,
    musicVolume: 0.65,
    sfxVolume: 0.8,
    muted: false,
    textSpeed: "normal",
    fontMode: "pixel",
    largeText: false,
    reducedMotion: detectReducedMotion(),
    touchControls: "auto",
  };
}

export function createInitialProgress(): ZoneProgress {
  return {
    prologueDone: false,
    tutorialBreatheDone: false,
    daniIntroDone: false,
    daniFoundSpots: [],
    daniAccompanied: false,
    maskPlaced: false,
    joelIntroDone: false,
    joelShouts: 0,
    knotsSolved: [],
    joelAccompanied: false,
    ainhoaIntroDone: false,
    valuesSorted: false,
    huertoLightsSolved: false,
    ainhoaAccompanied: false,
    maruIntroDone: false,
    rioShardsCollected: [],
    rioStonesFlipped: [],
    rioSixthEngraved: false,
    maruAccompanied: false,
    sombraIntroDone: false,
    sombraTopicsAsked: [],
    sombraR5aDone: false,
    shadowBridgeSolved: false,
    sombraMerged: false,
    finaleTalkedPeers: [],
    finaleSharedDone: false,
    finaleVeraDone: false,
    finaleStoneThrown: false,
    finaleR6Done: false,
    letterViewed: false,
    epilogueDone: false,
  };
}

export function createInitialBeds(): Record<ValueId, BedStage> {
  return {
    autoconocimiento: 0,
    responsabilidad: 0,
    autoestima: 0,
    amor: 0,
    talento: 0,
    felicidad: 0,
    bien_comun: 0,
  };
}

export function createInitialState(name = DEFAULT_PLAYER_NAME): GameState {
  const cleanName = name.trim().slice(0, 24) || DEFAULT_PLAYER_NAME;
  return {
    version: SAVE_VERSION,
    name: cleanName,
    startedAt: new Date().toISOString(),
    map: "hub",
    pos: { x: 440, y: 424, facing: "N" },
    chapters: {
      c1: "open",
      c2: "locked",
      c3: "locked",
      c4: "locked",
      c5: "locked",
      finale: "locked",
      epilogue: "locked",
    },
    answers: {},
    choices: {},
    accompany: {},
    found: {
      recuerdos: [],
      notas: [],
    },
    beds: createInitialBeds(),
    progress: createInitialProgress(),
    visitedMaps: [],
    settings: createDefaultSettings(),
  };
}

export function syncChapterUnlocks(state: GameState): void {
  if (state.chapters.c1 === "done") {
    if (state.chapters.c2 === "locked") state.chapters.c2 = "open";
    if (state.chapters.c3 === "locked") state.chapters.c3 = "open";
    if (state.chapters.c4 === "locked") state.chapters.c4 = "open";
  }
  const middleDone =
    state.chapters.c2 === "done" &&
    state.chapters.c3 === "done" &&
    state.chapters.c4 === "done";
  if (middleDone && state.chapters.c5 === "locked") {
    state.chapters.c5 = "open";
  }
  if (state.chapters.c5 === "done" && state.chapters.finale === "locked") {
    state.chapters.finale = "open";
  }
  if (state.chapters.finale === "done" && state.chapters.epilogue === "locked") {
    state.chapters.epilogue = "open";
  }
}

export function countMiddleChaptersDone(state: GameState): number {
  let n = 0;
  if (state.chapters.c2 === "done") n++;
  if (state.chapters.c3 === "done") n++;
  if (state.chapters.c4 === "done") n++;
  return n;
}

export function hubFogRingsRemaining(state: GameState): number {
  if (state.chapters.finale === "done" || state.progress.finaleStoneThrown) return 0;
  return Math.max(0, 3 - countMiddleChaptersDone(state));
}

export function isZoneSolved(state: GameState, map: MapId): boolean {
  switch (map) {
    case "teatro":
      return state.chapters.c1 === "done";
    case "zarzal":
      return state.chapters.c2 === "done";
    case "huerto":
      return state.chapters.c3 === "done";
    case "rio":
      return state.chapters.c4 === "done";
    case "estanque":
      return state.chapters.c5 === "done";
    case "hub":
      return state.chapters.c1 === "done";
  }
}

export function computeTimeOfDay(state: GameState): TimeOfDay {
  if (state.chapters.epilogue === "open" || state.chapters.epilogue === "done") {
    return "epilogue_dusk";
  }
  if (state.progress.finaleStoneThrown || state.chapters.finale === "done") {
    return "dawn";
  }
  if (state.chapters.c5 === "done" || state.chapters.finale === "open") {
    return "predawn";
  }
  if (state.map === "estanque" || state.chapters.c5 === "open") {
    return "darkest";
  }
  const mid = countMiddleChaptersDone(state);
  if (mid >= 3) return "night_3";
  if (mid === 2) return "night_2";
  if (mid === 1) return "night_1";
  if (state.progress.prologueDone) return "early_night";
  return "dusk";
}

export function hasAllNotas(state: GameState): boolean {
  return state.found.notas.length >= 7;
}
