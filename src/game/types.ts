export type MapId = "hub" | "teatro" | "zarzal" | "huerto" | "rio" | "estanque";

export type ChapterId = "c1" | "c2" | "c3" | "c4" | "c5" | "finale" | "epilogue";

export type ChapterStatus = "locked" | "open" | "done";

export type ValueId =
  | "autoconocimiento"
  | "responsabilidad"
  | "autoestima"
  | "amor"
  | "talento"
  | "felicidad"
  | "bien_comun";

export type FlowerId =
  | "lirio"
  | "cardo"
  | "farolillo"
  | "guayacan"
  | "sombra"
  | "margarita"
  | "hiedra";

export type BedStage = 0 | 1 | 2;

export type Facing = "S" | "E" | "N" | "W";

export type CharacterId =
  | "player"
  | "vera"
  | "dani"
  | "joel"
  | "ainhoa"
  | "maru"
  | "leo"
  | "sombra";

export type PortraitExpr = 0 | 1 | 2 | 3;

export type AccompanyPeer = "dani" | "joel" | "ainhoa" | "maru" | "vera";

export type AccompanyTag =
  | "escuchar"
  | "preguntar"
  | "aconsejar"
  | "arreglar"
  | "quitar_hierro";

export type PromptId =
  | "r0_partida"
  | "r1_cuando_nadie"
  | "r2_enfado"
  | "r3_valores"
  | "r4_historia"
  | "r5a_talento"
  | "r5b_autocompasion"
  | "r6a_nota"
  | "r6b_un_paso";

export type MaskId =
  | "siempre_puede"
  | "no_molesta"
  | "lo_tiene_claro"
  | "hace_reir"
  | "no_necesita"
  | "otra";

export type TimeOfDay =
  | "dusk"
  | "early_night"
  | "night_1"
  | "night_2"
  | "night_3"
  | "darkest"
  | "predawn"
  | "dawn"
  | "epilogue_dusk";

export interface ReflectionAnswer {
  text?: string;
  chips?: string[];
  secondaryText?: string;
  secondaryChips?: string[];
  tertiaryText?: string;
  skipped: boolean;
  at: string;
}

export interface PlayerChoices {
  mask?: MaskId;
  maskLabel?: string;
  maskPedestalIndex?: number;
  joelEmotion?: string;
  values?: [string, string, string];
  valueSproutIndices?: [number, number, number];
  valueChosenForR3?: string;
  maruSeed?: "now" | "later";
  sharedPrompt?: PromptId | "none";
}

export interface ZoneProgress {
  prologueDone: boolean;
  tutorialBreatheDone: boolean;
  daniIntroDone: boolean;
  daniFoundSpots: string[];
  daniAccompanied: boolean;
  maskPlaced: boolean;
  joelIntroDone: boolean;
  joelShouts: number;
  knotsSolved: number[];
  joelAccompanied: boolean;
  ainhoaIntroDone: boolean;
  valuesSorted: boolean;
  huertoLightsSolved: boolean;
  ainhoaAccompanied: boolean;
  maruIntroDone: boolean;
  rioShardsCollected: number[];
  rioStonesFlipped: number[];
  rioSixthEngraved: boolean;
  maruAccompanied: boolean;
  sombraIntroDone: boolean;
  sombraTopicsAsked: string[];
  sombraR5aDone: boolean;
  shadowBridgeSolved: boolean;
  sombraMerged: boolean;
  finaleTalkedPeers: string[];
  finaleSharedDone: boolean;
  finaleVeraDone: boolean;
  finaleStoneThrown: boolean;
  finaleR6Done: boolean;
  letterViewed: boolean;
  epilogueDone: boolean;
}

export interface GameSettings {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
  textSpeed: "slow" | "normal" | "instant";
  fontMode: "pixel" | "readable";
  largeText: boolean;
  reducedMotion: boolean;
  touchControls: "auto" | "always" | "off";
}

export interface GameState {
  version: number;
  name: string;
  startedAt: string;
  map: MapId;
  pos: { x: number; y: number; facing: Facing };
  chapters: Record<ChapterId, ChapterStatus>;
  answers: Partial<Record<PromptId, ReflectionAnswer>>;
  choices: PlayerChoices;
  accompany: Partial<Record<AccompanyPeer, AccompanyTag>>;
  found: {
    recuerdos: string[];
    notas: number[];
  };
  beds: Record<ValueId, BedStage>;
  progress: ZoneProgress;
  visitedMaps: MapId[];
  settings: GameSettings;
}

export interface AtlasFrame {
  x: number;
  y: number;
  w: number;
  h: number;
  ax: number;
  ay: number;
}

export interface PropMeta {
  frame?: string;
  frames?: string[];
  fps?: number;
  loop?: boolean;
  sort: "billboard" | "flat";
  collider: { type: "ellipse"; rx: number; ry: number } | null;
  shadow: "blob" | "none";
  light: { color: string; radius: number; z: number; pulse: number } | null;
  sway: number;
  tags: string[];
}

export interface MapExit {
  to: MapId | "verja";
  rect: [number, number, number, number];
}

export interface MapJson {
  world: { w: number; h: number; K: number };
  features: {
    exits?: MapExit[];
    pond?: Array<{ cx: number; cy: number; rx: number; ry: number }>;
    beds?: Array<{ i: number; x: number; y: number; w: number; h: number }>;
    spawns?: Array<{ id: string; x: number; y: number }>;
    stage?: Array<{ rect: [number, number, number, number] }>;
    pedestals?: Array<{ i: number; x: number; y: number }>;
    hiding?: Array<{ id: string; x: number; y: number }>;
    heart?: Array<{ x: number; y: number }>;
    knots?: Array<{ i: number; x: number; y: number }>;
    grid?: Array<{
      x: number;
      y: number;
      w: number;
      h: number;
      cols: number;
      rows: number;
      cell: [number, number];
    }>;
    lamps?: Array<{ i: number; x: number; y: number }>;
    stones?: Array<{ i: number; x: number; y: number }>;
    shards?: Array<{ i: number; x: number; y: number }>;
    far_gate?: Array<{ x: number; y: number }>;
    bridge?: Array<
      | { x: number; y: number }
      | { x0: number; y0: number; x1: number; y1: number; gap: [number, number, number] }
    >;
    sockets?: Array<{ i: number; x: number; y: number; casts: boolean }>;
    sombra?: Array<{ x: number; y: number }>;
  };
  ambient: { color: string; intensity: number };
}

export interface DialogueLine {
  speaker: CharacterId | "narrator";
  name?: string;
  expr?: PortraitExpr;
  text: string;
  pauseMs?: number;
  zoom?: boolean;
  shake?: boolean;
  onShow?: () => void;
}

export interface DialogueChoice {
  label: string;
  tag?: AccompanyTag;
  value?: string;
  action?: () => void;
  next?: DialogueStep[];
  buildNext?: () => DialogueStep[];
}

export type DialogueStep =
  | { type: "line"; line: DialogueLine }
  | { type: "choice"; prompt?: DialogueLine; choices: DialogueChoice[] }
  | { type: "silence"; durationMs: number; caption?: string }
  | { type: "action"; run: () => void | Promise<void> };
