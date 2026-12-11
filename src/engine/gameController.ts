import {
  buildCap1AfterMaskScript,
  buildCap1DaniIntro,
  buildCap2JoelEmotionChoice,
  buildCap2JoelHeartScript,
  buildCap2JoelShout,
  buildCap3AccompanyScript,
  buildCap3AinhoaScript,
  buildCap4MaruScript,
  buildCap5SombraIntro,
  buildCap5SombraMergeScript,
  buildEpilogueLeoScript,
  buildFinaleFirepitScript,
  buildFinalePeerScript,
  buildPrologueGateScript,
  buildVeraHubGuidance,
  type ScriptCallbacks,
} from "../../content/dialogue";
import { pickSproutIndicesForValues } from "../../content/masks";
import { NOTA_BY_ID } from "../../content/notas";
import { DANI_RECUERDO_IDS, MARU_SHARD_IDS, RECUERDOS } from "../../content/recuerdos";
import {
  ACCEL_TIME_S,
  BLOOM_FREEZE_S,
  DECEL_TIME_S,
  HINT_TIME_S,
  NATIVE_H,
  NATIVE_W,
  SOLVE_TOGETHER_TIME_S,
  STONE_SLOWMO_SCALE,
  STROLL_NPC_RADIUS,
  STROLL_SPEED,
  WALK_ANIM_FPS,
  WALK_SPEED,
  ZONE_GRADE_TRANSITION_S,
} from "../tuning";
import { GardenAudio, type SfxId } from "../audio/audio";
import { shouldRioStopFlowing } from "../game/accompany";
import { summarizeAnswer } from "../game/echo";
import { clearSave, readSaveWithMigration, writeSave } from "../game/save";
import {
  VALUE_BY_ID,
  VALUE_DEFS,
  createInitialState,
  isZoneSolved,
  syncChapterUnlocks,
} from "../game/state";
import type {
  AccompanyTag,
  Facing,
  GameSettings,
  GameState,
  MapId,
  PromptId,
  ValueId,
} from "../game/types";
import {
  MAP_TITLES,
  buildMapScene,
  type BuiltMapScene,
  type InteractableTarget,
  type MapRuntimeState,
} from "../maps/worldLayout";
import {
  HUERTO_MAX_LANTERNS,
  isHuertoTargetLit,
  solveHuertoTarget,
  traceHuertoBeams,
  type HuertoBeamSegment,
} from "../puzzles/huertoLights";
import { createKnot } from "../puzzles/knots";
import { evaluateShadowBridge } from "../puzzles/shadowBridge";
import type { GameAssets } from "../render/assets";
import { ParticleSystem } from "../render/particles";
import { WorldRenderer } from "../render/renderer";
import { CardSortOverlay } from "../ui/cardSortOverlay";
import { CuadernoOverlay } from "../ui/cuadernoOverlay";
import { DialogueOverlay } from "../ui/dialogueOverlay";
import { HudAndTouch } from "../ui/hudAndTouch";
import { KnotOverlay } from "../ui/knotOverlay";
import { LetterOverlay } from "../ui/letterOverlay";
import { MaskPickerOverlay } from "../ui/maskPickerOverlay";
import { MenusOverlay } from "../ui/menusOverlay";
import { RecuerdoOverlay } from "../ui/recuerdoOverlay";
import { BreatheController } from "./breathe";
import { Camera } from "./camera";
import { resolveSlideMove, type CollisionWorld } from "./collision";
import { VeraFollower, vectorToFacing } from "./follower";
import { InputManager } from "./input";

const EXIT_SPAWNS: Record<string, { x: number; y: number; facing: Facing }> = {
  "hub->teatro": { x: 836, y: 220, facing: "W" },
  "hub->zarzal": { x: 36, y: 135, facing: "E" },
  "hub->huerto": { x: 240, y: 58, facing: "S" },
  "hub->rio": { x: 838, y: 215, facing: "W" },
  "hub->estanque": { x: 240, y: 432, facing: "N" },
  "teatro->hub": { x: 146, y: 74, facing: "S" },
  "zarzal->hub": { x: 750, y: 74, facing: "S" },
  "huerto->hub": { x: 820, y: 270, facing: "W" },
  "rio->hub": { x: 56, y: 270, facing: "E" },
  "estanque->hub": { x: 440, y: 74, facing: "S" },
};

export class GameController {
  private stageWrap: HTMLElement;
  private canvas: HTMLCanvasElement;
  private assets: GameAssets;
  private audio = new GardenAudio();
  private input = new InputManager();
  private renderer = new WorldRenderer();
  private camera = new Camera();
  private vera = new VeraFollower();
  private breathe = new BreatheController();
  private particles = new ParticleSystem();

  private dialogue: DialogueOverlay;
  private cuaderno: CuadernoOverlay;
  private recuerdo: RecuerdoOverlay;
  private cardSort: CardSortOverlay;
  private knotOverlay: KnotOverlay;
  private maskPicker: MaskPickerOverlay;
  private letterOverlay: LetterOverlay;
  private menus: MenusOverlay;
  private hud: HudAndTouch;

  private state: GameState;
  private mode: "title" | "playing" | "paused" = "title";
  private runtime: MapRuntimeState;
  private currentScene: BuiltMapScene;
  private huertoBeams: HuertoBeamSegment[] = [];

  private velX = 0;
  private velY = 0;
  private playerWalkPhase = 0;
  private lastFootstepStep = -1;
  private playerSitting = false;
  private zoneColorBlend = 1;
  private zoneColorTarget = 1;
  private rioFlowScale = 1;
  private freezeTimer = 0;
  private slowMoTimer = 0;
  private stoneCharging = false;
  private stoneCharge = 0;
  private transitioning = false;
  private scriptBusy = false;
  private huertoPuzzleTimer = 0;
  private huertoHintShown = false;
  private huertoSolveOfferShown = false;
  private estanqueWrongAttempts = 0;
  private lockedExitCooldown = 0;
  private activeInteractable: InteractableTarget | null = null;
  private time = 0;
  private lastTs = 0;
  private rafId = 0;

  constructor(root: HTMLElement, assets: GameAssets) {
    this.assets = assets;

    root.innerHTML = `
      <div class="game-viewport" id="game-viewport">
        <div class="stage-frame" id="stage-frame">
          <canvas id="game-canvas" class="pixel-canvas" width="${NATIVE_W}" height="${NATIVE_H}" aria-label="El Jardín de Akademo"></canvas>
        </div>
        <div class="ui-root" id="ui-root"></div>
      </div>
    `;

    this.stageWrap = root.querySelector("#stage-frame")!;
    this.canvas = root.querySelector("#game-canvas")!;
    const uiMount = root.querySelector<HTMLElement>("#ui-root")!;

    const loaded = readSaveWithMigration(window.localStorage);
    this.state = loaded.state ?? createInitialState();

    this.runtime = this.createEmptyRuntime();
    this.currentScene = buildMapScene(this.state.map, this.state, this.assets, this.runtime);

    this.dialogue = new DialogueOverlay(uiMount, this.audio, {
      onZoomChange: (active) => this.camera.setEmotionalZoom(active, this.state.settings.reducedMotion),
      onShake: () => this.camera.triggerShake(2, 0.28, this.state.settings.reducedMotion),
    });
    this.cuaderno = new CuadernoOverlay(uiMount, this.audio);
    this.recuerdo = new RecuerdoOverlay(uiMount, this.audio);
    this.cardSort = new CardSortOverlay(uiMount, this.audio);
    this.knotOverlay = new KnotOverlay(uiMount, this.audio);
    this.maskPicker = new MaskPickerOverlay(uiMount, this.audio);
    this.letterOverlay = new LetterOverlay(uiMount, this.audio);
    this.hud = new HudAndTouch(
      uiMount,
      this.input,
      () => this.openCuadernoBrowse(),
      () => this.togglePause(),
    );
    this.hud.bindAssets(assets);

    this.menus = new MenusOverlay(uiMount, this.audio, this.state.settings, {
      onNewGame: (playerName) => void this.startNewGame(playerName),
      onContinue: () => this.continueSavedGame(),
      onSettingsChanged: (s) => this.applySettings(s),
      onClearAllData: () => this.clearAllData(),
      onResumeFromPause: () => this.resumeFromPause(),
      onOpenCuadernoFromPause: () => this.openCuadernoBrowse(),
      onOpenLetterFromPause: () => void this.reopenLetter(),
      onReturnToTitle: () => this.returnToTitle(),
      onContinueExploringAfterCredits: () => this.resumeAfterCredits(),
    });

    this.applySettings(this.state.settings);
    this.handleResize();
    window.addEventListener("resize", this.handleResize);
    this.menus.showTitle(loaded.state !== null && loaded.state.progress.prologueDone);

    this.registerTestBridge();
    this.lastTs = performance.now();
    this.rafId = window.requestAnimationFrame(this.tick);
  }

  private createEmptyRuntime(): MapRuntimeState {
    return {
      huertoActiveSockets: [],
      huertoMirrorStates: [0, 1, 0, 1],
      huertoLitSprouts: new Set<number>(),
      estanqueLitSocket: null,
      revealedIds: new Set<string>(),
      activeBlooms: new Map<string, number>(),
      stoneFlipAnims: new Map<number, number>(),
      ainhoaRunPhase: 0,
      ainhoaLitLamps: [true, true, false, true, false, true, false],
      sombraCameoTimer: 0,
      sombraCameoPos: null,
    };
  }

  private handleResize = () => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (vw >= NATIVE_W && vh >= NATIVE_H) {
      const scale = Math.max(1, Math.min(4, Math.floor(Math.min(vw / NATIVE_W, vh / NATIVE_H))));
      this.canvas.style.width = `${NATIVE_W * scale}px`;
      this.canvas.style.height = `${NATIVE_H * scale}px`;
      this.stageWrap.style.width = `${NATIVE_W * scale}px`;
      this.stageWrap.style.height = `${NATIVE_H * scale}px`;
    } else {
      const w = vw;
      const h = Math.round((w * NATIVE_H) / NATIVE_W);
      this.canvas.style.width = `${w}px`;
      this.canvas.style.height = `${h}px`;
      this.stageWrap.style.width = `${w}px`;
      this.stageWrap.style.height = `${h}px`;
    }
  };

  private applySettings(settings: GameSettings): void {
    this.state.settings = { ...settings };
    this.audio.applySettings(settings);
    document.body.classList.toggle("font-readable", settings.fontMode === "readable");
    document.body.classList.toggle("text-large", settings.largeText);
    document.body.classList.toggle("reduced-motion", settings.reducedMotion);
    if (this.mode === "playing") {
      this.hud.setVisible(true, settings);
    }
    if (this.state.progress.prologueDone) {
      this.save();
    }
  }

  private save(): void {
    syncChapterUnlocks(this.state);
    writeSave(this.state, window.localStorage);
    this.syncMusicMix();
  }

  private syncMusicMix(): void {
    this.audio.setMusicMix({
      dani: this.state.chapters.c1 === "done",
      joel: this.state.chapters.c2 === "done",
      ainhoa: this.state.chapters.c3 === "done",
      maru: this.state.chapters.c4 === "done",
      sombra: this.state.map === "estanque" && this.state.chapters.c5 !== "done",
      finale: this.state.chapters.finale === "open" || this.state.chapters.finale === "done",
      breathing: this.breathe.active,
    });
  }

  private async startNewGame(playerName: string): Promise<void> {
    const prevSettings = { ...this.state.settings };
    this.state = createInitialState(playerName);
    this.state.settings = prevSettings;
    this.runtime = this.createEmptyRuntime();
    this.enterMap("hub", 440, 424, "N", true);
    this.mode = "playing";
    this.hud.setVisible(true, this.state.settings);
    this.save();

    // Run Vera's prologue at La Verja
    this.scriptBusy = true;
    await this.dialogue.run(
      buildPrologueGateScript(this.state, this.scriptCallbacks()),
      this.state,
      this.assets,
    );
    this.scriptBusy = false;
    this.rebuildScene();
    this.hud.showBanner(MAP_TITLES.hub, "zone", 3200);
    this.save();
  }

  private continueSavedGame(): void {
    const loaded = readSaveWithMigration(window.localStorage);
    if (loaded.state) this.state = loaded.state;
    this.runtime = this.createEmptyRuntime();
    this.enterMap(this.state.map, this.state.pos.x, this.state.pos.y, this.state.pos.facing, true);
    this.mode = "playing";
    this.hud.setVisible(true, this.state.settings);
    this.syncMusicMix();
  }

  private clearAllData(): void {
    clearSave(window.localStorage);
    const settings = { ...this.state.settings };
    this.state = createInitialState();
    this.state.settings = settings;
    this.returnToTitle();
  }

  private returnToTitle(): void {
    this.mode = "title";
    this.hud.setVisible(false, this.state.settings);
    const saved = readSaveWithMigration(window.localStorage).state;
    this.menus.showTitle(saved !== null && saved.progress.prologueDone);
  }

  private togglePause(): void {
    if (this.mode === "playing" && !this.hasBlockingOverlay()) {
      this.mode = "paused";
      this.menus.showPause(this.state.progress.letterViewed || this.state.chapters.finale === "done");
    } else if (this.mode === "paused") {
      this.resumeFromPause();
    }
  }

  private resumeFromPause(): void {
    this.menus.hideAll();
    this.mode = "playing";
    this.hud.setVisible(true, this.state.settings);
  }

  private resumeAfterCredits(): void {
    this.menus.hideAll();
    this.mode = "playing";
    this.hud.setVisible(true, this.state.settings);
  }

  private openCuadernoBrowse(): void {
    if (this.mode === "title") return;
    this.mode = "playing";
    this.menus.hideAll();
    this.cuaderno.openBrowse(this.state, this.assets, "partida");
  }

  private async reopenLetter(): Promise<void> {
    this.mode = "playing";
    this.menus.hideAll();
    await this.letterOverlay.open(this.state, this.assets, "Volver al jardín");
  }

  private hasBlockingOverlay(): boolean {
    return (
      this.mode !== "playing" ||
      this.scriptBusy ||
      this.dialogue.isOpen ||
      this.cuaderno.isOpen ||
      this.recuerdo.isOpen ||
      this.cardSort.isOpen ||
      this.knotOverlay.isOpen ||
      this.maskPicker.isOpen ||
      this.letterOverlay.isOpen ||
      this.menus.hasOpenModal
    );
  }

  private enterMap(mapId: MapId, x: number, y: number, facing: Facing, immediate = false): void {
    this.state.map = mapId;
    this.state.pos = { x, y, facing };
    this.velX = 0;
    this.velY = 0;
    this.breathe.reset();
    this.stoneCharging = false;
    this.stoneCharge = 0;
    this.huertoPuzzleTimer = 0;
    this.huertoHintShown = false;
    this.huertoSolveOfferShown = false;
    this.runtime.revealedIds.clear();
    this.runtime.sombraCameoTimer = 0;
    this.runtime.sombraCameoPos = null;

    const mapAsset = this.assets.maps[mapId];
    this.vera.reset(x, y, facing);
    this.camera.snapTo(x, y, mapAsset.meta.world.w, mapAsset.meta.world.h);

    const solved = isZoneSolved(this.state, mapId);
    this.zoneColorBlend = mapId === "hub" ? 1 : solved ? 1 : 0;
    this.zoneColorTarget = this.zoneColorBlend;
    this.rioFlowScale = mapId === "rio" && shouldRioStopFlowing(this.state) ? 0 : 1;

    const fireflyCount =
      mapId === "hub"
        ? 8 + Object.values(this.state.beds).filter((b) => b >= 2).length * 4
        : solved
          ? 16
          : 2;
    const fogCount = mapId === "hub" ? 5 : solved ? 0 : 8;
    this.particles.resetForMap(mapAsset.meta.world.w, mapAsset.meta.world.h, fireflyCount, fogCount);

    // Pre-populate solved huerto beams if returning to solved huerto
    if (mapId === "huerto") {
      if (this.state.chapters.c3 === "done" && this.state.choices.valueSproutIndices) {
        const sol = solveHuertoTarget(this.state.choices.valueSproutIndices);
        if (sol) {
          this.runtime.huertoActiveSockets = [...sol.sockets];
          this.runtime.huertoMirrorStates = [...sol.mirrors];
        }
      }
      this.recomputeHuertoBeams();
    } else {
      this.huertoBeams = [];
      this.hud.setHuertoLanternInfo(null);
    }

    if (mapId === "estanque") {
      this.runtime.estanqueLitSocket = this.state.progress.shadowBridgeSolved ? 2 : null;
    }

    // Brief Sombra cameo at edge of map on revisiting or entering Caps 2-4 after Cap 1 mask placed!
    if (
      this.state.progress.maskPlaced &&
      !this.state.progress.sombraMerged &&
      (mapId === "zarzal" || mapId === "huerto" || mapId === "rio")
    ) {
      this.runtime.sombraCameoTimer = 2.6;
      this.runtime.sombraCameoPos =
        mapId === "zarzal"
          ? { x: 250, y: 74 }
          : mapId === "huerto"
            ? { x: 392, y: 122 }
            : { x: 640, y: 84 };
    }

    this.rebuildScene();
    this.syncMusicMix();

    if (!this.state.visitedMaps.includes(mapId)) {
      this.state.visitedMaps.push(mapId);
      if (!immediate || mapId !== "hub") {
        this.hud.showBanner(MAP_TITLES[mapId], "zone", 3200);
      }
    }
    this.save();
  }

  private transitionToMap(to: MapId): void {
    if (this.transitioning) return;
    const from = this.state.map;
    const spawn = EXIT_SPAWNS[`${from}->${to}`] ?? { x: 240, y: 160, facing: "S" as Facing };
    this.transitioning = true;
    this.audio.playSfx("page_turn");

    const finishSwap = () => {
      this.enterMap(to, spawn.x, spawn.y, spawn.facing);
      this.camera.irisOpen();
      this.transitioning = false;
    };

    if (this.state.settings.reducedMotion) {
      finishSwap();
    } else {
      this.camera.irisClose(finishSwap);
    }
  }

  private rebuildScene(): void {
    this.currentScene = buildMapScene(this.state.map, this.state, this.assets, this.runtime);
    if (this.state.map === "huerto" && this.state.progress.valuesSorted && !this.state.progress.huertoLightsSolved) {
      const left = HUERTO_MAX_LANTERNS - this.runtime.huertoActiveSockets.length;
      const vals = this.state.choices.values?.join(" · ") ?? "";
      this.hud.setHuertoLanternInfo(`Faroles: ${left}/${HUERTO_MAX_LANTERNS} · Ilumina: ${vals}`);
    } else {
      this.hud.setHuertoLanternInfo(null);
    }
  }

  private recomputeHuertoBeams(): void {
    const res = traceHuertoBeams(
      this.runtime.huertoActiveSockets,
      this.runtime.huertoMirrorStates,
    );
    this.runtime.huertoLitSprouts = res.litSprouts;
    this.huertoBeams = res.segments;
  }

  private scriptCallbacks(): ScriptCallbacks {
    return {
      openPrompt: async (id) => {
        const ans = await this.cuaderno.openPrompt(id, this.state, this.assets);
        this.state.answers[id] = ans;
        this.hud.pulseCuaderno();
        this.save();
      },
      openCardSort: async () => {
        const picked = await this.cardSort.open(this.state.choices.values);
        this.state.choices.values = picked;
        this.state.choices.valueSproutIndices = pickSproutIndicesForValues(picked);
        this.save();
        this.rebuildScene();
      },
      openMaskPicker: async (pedestalIndex) => {
        const res = await this.maskPicker.open(this.assets);
        this.state.choices.mask = res.id;
        this.state.choices.maskLabel = res.label;
        this.state.choices.maskPedestalIndex = pedestalIndex;
        this.state.progress.maskPlaced = true;
        this.particles.spawnOneShot("petal_burst", this.state.pos.x, this.state.pos.y - 16);
        this.save();
        this.rebuildScene();
      },
      showRecuerdo: async (id, caption, extra) => {
        const def = RECUERDOS[id];
        if (!def) return;
        if (!this.state.found.recuerdos.includes(id)) {
          this.state.found.recuerdos.push(id);
          this.hud.pulseCuaderno();
        }
        this.save();
        await this.recuerdo.show(def, caption, extra);
      },
      playSfx: (id) => this.audio.playSfx(id as SfxId),
      setAccompany: (peer, tag) => {
        this.state.accompany[peer] = tag;
        this.save();
      },
      triggerBrambleShout: (shoutNum) => {
        this.state.progress.joelShouts = Math.max(this.state.progress.joelShouts, shoutNum);
        this.audio.playSfx("bramble_grow");
        this.camera.triggerShake(2, 0.3, this.state.settings.reducedMotion);
        this.rebuildScene();
        this.save();
      },
      triggerAinhoaRunScene: async () => {
        // 4.5-second tactile montage representing the exhausting 20s running-between-lamps beat
        const steps = 6;
        for (let i = 0; i < steps; i++) {
          this.runtime.ainhoaLitLamps = this.runtime.ainhoaLitLamps.map((_, idx) => (idx + i) % 3 === 0);
          this.runtime.ainhoaRunPhase += 0.9;
          this.audio.playSfx(i % 2 === 0 ? "lantern_ignite" : "footstep_gravel");
          this.rebuildScene();
          await new Promise((r) => window.setTimeout(r, 420));
        }
        this.runtime.ainhoaLitLamps = [false, false, false, false, false, false, false];
        this.rebuildScene();
      },
      stopRioFlow: () => {
        this.rioFlowScale = 0;
      },
      growSombraFog: () => {
        this.camera.triggerShake(2, 0.25, this.state.settings.reducedMotion);
        this.particles.resetForMap(480, 470, 2, 12);
      },
      onChapterComplete: async (chapter) => {
        await this.completeChapter(chapter);
      },
      openSharePicker: async () => {
        return await this.cuaderno.openSharePicker(this.state, this.assets);
      },
      finishEpilogue: () => {
        this.menus.showCredits("epilogue");
      },
      save: () => this.save(),
    };
  }

  private async completeChapter(chapter: "c1" | "c2" | "c3" | "c4" | "c5"): Promise<void> {
    this.state.chapters[chapter] = "done";
    syncChapterUnlocks(this.state);

    const valueMap: Record<"c1" | "c2" | "c3" | "c4" | "c5", ValueId> = {
      c1: "autoconocimiento",
      c2: "responsabilidad",
      c3: "autoestima",
      c4: "amor",
      c5: "talento",
    };
    const valId = valueMap[chapter];
    const valDef = VALUE_BY_ID[valId];
    this.state.beds[valId] = 2;
    this.runtime.activeBlooms.set(valId, 0);

    // Bloom juice: 0.15s freeze-frame, chime, petals, 1.2s zone colour transition, fireflies!
    this.freezeTimer = BLOOM_FREEZE_S;
    this.zoneColorTarget = 1;
    this.audio.playSfx("bloom_chime");
    if (chapter === "c2") this.audio.playSfx("bramble_retract");
    this.particles.spawnOneShot("petal_burst", this.state.pos.x, this.state.pos.y - 16);
    const mapW = this.assets.maps[this.state.map].meta.world.w;
    const mapH = this.assets.maps[this.state.map].meta.world.h;
    this.particles.resetForMap(mapW, mapH, 18, 0);

    // Sombra brief edge cameo in Cap 1 right after completing theatre!
    if (chapter === "c1") {
      this.runtime.sombraCameoTimer = 3.2;
      this.runtime.sombraCameoPos = { x: 292, y: 74 };
    }

    this.hud.showBanner(`Ha brotado: ${valDef.label}`, "bloom", 4000);
    this.rebuildScene();
    this.save();
  }

  private tick = (ts: number) => {
    const rawDt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
    this.lastTs = ts;

    this.dialogue.update(rawDt);

    if (this.mode === "playing") {
      this.updatePlaying(rawDt);
    }

    this.renderCurrentFrame(rawDt);
    this.rafId = window.requestAnimationFrame(this.tick);
  };

  private updatePlaying(rawDt: number): void {
    const blocked = this.hasBlockingOverlay();
    this.input.suspended = blocked;

    if (this.freezeTimer > 0) {
      this.freezeTimer = Math.max(0, this.freezeTimer - rawDt);
      return;
    }

    let timeScale = 1;
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - rawDt);
      timeScale = STONE_SLOWMO_SCALE;
    }

    const snap = this.input.poll();

    if (!blocked) {
      if (snap.pausePressed) {
        this.togglePause();
        return;
      }
      if (snap.cuadernoPressed) {
        this.openCuadernoBrowse();
        return;
      }
    }

    // Breathe controller
    this.breathe.update(rawDt, !blocked && !this.stoneCharging && snap.breatheHeld);
    if (this.breathe.justStarted) {
      this.audio.playSfx("breathe_in");
      this.syncMusicMix();
    } else if (this.breathe.justEnded) {
      this.audio.playSfx("breathe_out");
      this.syncMusicMix();
    }

    if (this.breathe.active) {
      timeScale = Math.min(timeScale, this.breathe.timeScale);
      this.checkBreatheReveals();
    }

    const dt = rawDt * timeScale;
    this.time += dt;

    // Zone colour grading transition (1.2 s)
    if (this.zoneColorBlend < this.zoneColorTarget) {
      this.zoneColorBlend = Math.min(
        this.zoneColorTarget,
        this.zoneColorBlend + rawDt / ZONE_GRADE_TRANSITION_S,
      );
    }

    // Advance one-shot prop animations (blooms, stone flips, Ainhoa pacing, Sombra cameo)
    for (const [k, age] of this.runtime.activeBlooms.entries()) {
      const next = age + dt;
      if (next > 1.2) this.runtime.activeBlooms.delete(k);
      else this.runtime.activeBlooms.set(k, next);
    }
    for (const [k, age] of this.runtime.stoneFlipAnims.entries()) {
      const next = age + rawDt;
      if (next > 0.45) this.runtime.stoneFlipAnims.delete(k);
      else this.runtime.stoneFlipAnims.set(k, next);
    }
    if (this.state.map === "huerto" && this.state.chapters.c3 !== "done") {
      this.runtime.ainhoaRunPhase += dt;
      this.rebuildScene();
    }
    if (this.runtime.sombraCameoTimer > 0) {
      this.runtime.sombraCameoTimer = Math.max(0, this.runtime.sombraCameoTimer - rawDt);
      if (this.runtime.sombraCameoTimer === 0) this.rebuildScene();
    }

    // Huerto puzzle hint & solve-together timer
    if (
      this.state.map === "huerto" &&
      this.state.progress.valuesSorted &&
      !this.state.progress.huertoLightsSolved &&
      !blocked
    ) {
      this.huertoPuzzleTimer += rawDt;
      if (!this.huertoHintShown && this.huertoPuzzleTimer >= HINT_TIME_S) {
        this.huertoHintShown = true;
        this.hud.showBanner(
          "Vera: «¿Y si pruebas a girar uno de los espejos de las esquinas?»",
          "hint",
          4500,
        );
      }
      if (!this.huertoSolveOfferShown && this.huertoPuzzleTimer >= SOLVE_TOGETHER_TIME_S) {
        this.huertoSolveOfferShown = true;
        this.hud.showBanner(
          "Vera: «Si quieres, habla conmigo y lo iluminamos juntos. El jardín no examina.»",
          "hint",
          5000,
        );
      }
    }

    // Movement
    const mapAsset = this.assets.maps[this.state.map];
    let playerMoving = false;

    if (!blocked && !this.transitioning && !this.stoneCharging) {
      const nearNpc = this.currentScene.npcs.some(
        (n) => Math.hypot(n.x - this.state.pos.x, n.y - this.state.pos.y) < STROLL_NPC_RADIUS,
      );
      const maxSpeed = nearNpc ? STROLL_SPEED : WALK_SPEED;
      const targetVx = snap.moveX * maxSpeed;
      const targetVy = snap.moveY * maxSpeed;

      const rate =
        Math.hypot(snap.moveX, snap.moveY) > 0.05 ? 1 / ACCEL_TIME_S : 1 / DECEL_TIME_S;
      const blend = Math.min(1, rawDt * rate);
      this.velX += (targetVx - this.velX) * blend;
      this.velY += (targetVy - this.velY) * blend;

      const speed = Math.hypot(this.velX, this.velY);
      if (speed > 2.5) {
        playerMoving = true;
        this.playerSitting = false;
        const world: CollisionWorld = {
          walkData: mapAsset.walkData,
          w: mapAsset.walkW,
          h: mapAsset.walkH,
          propColliders: this.currentScene.colliders,
          blockers: this.currentScene.blockers,
          extraWalkCircles: this.currentScene.extraWalkCircles,
          extraWalkRects: this.currentScene.extraWalkRects,
        };
        const moved = resolveSlideMove(
          this.state.pos.x,
          this.state.pos.y,
          this.velX * dt,
          this.velY * dt,
          world,
        );
        this.state.pos.x = moved.x;
        this.state.pos.y = moved.y;
        this.state.pos.facing = vectorToFacing(this.velX, this.velY, this.state.pos.facing);

        this.playerWalkPhase += dt * WALK_ANIM_FPS;
        const step = Math.floor(this.playerWalkPhase) % 6;
        if ((step === 0 || step === 3) && step !== this.lastFootstepStep) {
          this.lastFootstepStep = step;
          this.particles.spawnFootstepDust(this.state.pos.x, this.state.pos.y);
          const sfx: SfxId =
            this.state.map === "teatro" && this.state.pos.y < 100
              ? "footstep_wood"
              : this.state.map === "zarzal" || this.state.map === "rio"
                ? "footstep_grass"
                : "footstep_gravel";
          this.audio.playSfx(sfx);
        }

        this.checkMapTriggers();
      } else {
        this.velX = 0;
        this.velY = 0;
      }
    }

    // Update Vera follower (hidden in Epilogue when YOU are the one waiting at the gate)
    const veraVisible = this.isVeraVisible();
    if (veraVisible) {
      this.vera.update(
        dt,
        this.state.pos.x,
        this.state.pos.y,
        playerMoving,
        this.breathe.active,
        this.currentScene.benchPos,
      );
    }

    // Update camera & particles
    this.camera.update(
      rawDt,
      this.state.pos.x,
      this.state.pos.y,
      mapAsset.meta.world.w,
      mapAsset.meta.world.h,
    );
    this.particles.update(
      dt,
      mapAsset.meta.world.w,
      this.state.pos.x,
      this.state.pos.y,
      this.breathe.active,
      this.state.settings.reducedMotion,
    );

    // Find nearest interactable
    this.activeInteractable = blocked ? null : this.findNearestInteractable();

    // Stone throw hold-to-aim mechanic in Finale!
    if (
      !blocked &&
      this.activeInteractable?.kind === "pond_throw" &&
      this.state.progress.finaleVeraDone &&
      !this.state.progress.finaleStoneThrown
    ) {
      if (snap.interactHeld) {
        this.stoneCharging = true;
        this.stoneCharge = Math.min(1, this.stoneCharge + rawDt * 1.15);
      } else if (this.stoneCharging && snap.interactReleased) {
        this.stoneCharging = false;
        this.stoneCharge = 0;
        void this.executeStoneThrow();
        return;
      }
    } else if (this.stoneCharging) {
      this.stoneCharging = false;
      this.stoneCharge = 0;
    }

    // Normal press-to-interact
    if (!blocked && snap.interactPressed && this.activeInteractable) {
      if (this.activeInteractable.kind !== "pond_throw") {
        void this.interactWith(this.activeInteractable);
      }
    }
  }

  private isVeraVisible(): boolean {
    return this.state.chapters.epilogue === "locked";
  }

  private checkBreatheReveals(): void {
    const px = this.state.pos.x;
    const py = this.state.pos.y;
    const r = this.breathe.radius;
    let newlyRevealed = false;

    for (const p of this.currentScene.props) {
      if (!p.hiddenUntilBreathe || p.revealed) continue;
      if (Math.hypot(p.x - px, p.y - py) <= r) {
        this.runtime.revealedIds.add(p.id);
        this.particles.spawnOneShot("petal_burst", p.x, p.y - 6);
        newlyRevealed = true;
      }
    }
    for (const n of this.currentScene.npcs) {
      if (!n.hiddenUntilBreathe || n.revealed) continue;
      if (Math.hypot(n.x - px, n.y - py) <= r) {
        this.runtime.revealedIds.add(n.id);
        this.particles.spawnOneShot("petal_burst", n.x, n.y - 16);
        newlyRevealed = true;
      }
    }

    if (newlyRevealed) {
      this.audio.playSfx("reveal_shimmer");
      this.state.progress.tutorialBreatheDone = true;
      this.rebuildScene();
    }
  }

  private checkMapTriggers(): void {
    const px = this.state.pos.x;
    const py = this.state.pos.y;

    // Scripted Joel shouts in Zarzal as you approach each knot ring
    if (this.state.map === "zarzal" && this.state.chapters.c2 !== "done" && !this.scriptBusy) {
      const thresholds = [115, 305, 495];
      for (let i = 0; i < thresholds.length; i++) {
        if (px >= thresholds[i]! && this.state.progress.joelShouts <= i) {
          this.state.progress.joelShouts = i + 1;
          this.audio.playSfx("bramble_grow");
          this.camera.triggerShake(2, 0.3, this.state.settings.reducedMotion);
          this.rebuildScene();
          this.save();
          this.scriptBusy = true;
          void this.dialogue
            .run(buildCap2JoelShout(i), this.state, this.assets)
            .then(() => {
              this.scriptBusy = false;
            });
          return;
        }
      }
    }

    // Locked exit gentle notice cooldown
    if (this.lockedExitCooldown > 0) this.lockedExitCooldown -= 0.016;

    // Exit rectangles from map.json
    const exits = this.assets.maps[this.state.map].meta.features.exits ?? [];
    for (const ex of exits) {
      if (ex.to === "verja") continue;
      const [rx, ry, rw, rh] = ex.rect;
      if (px >= rx - 4 && px <= rx + rw + 4 && py >= ry - 4 && py <= ry + rh + 4) {
        if (this.state.map === "hub") {
          if ((ex.to === "zarzal" || ex.to === "huerto" || ex.to === "rio") && this.state.chapters.c2 === "locked") {
            if (this.lockedExitCooldown <= 0) {
              this.lockedExitCooldown = 2.5;
              this.hud.showBanner(
                "La niebla aún cubre este camino. El arco del Teatro (noroeste) está abierto.",
                "hint",
                3200,
              );
            }
            return;
          }
          if (ex.to === "estanque" && this.state.chapters.c5 === "locked") {
            if (this.lockedExitCooldown <= 0) {
              this.lockedExitCooldown = 2.5;
              this.hud.showBanner(
                "Una niebla espesa cierra el túnel norte. Quizá se abra cuando el resto del jardín despierte.",
                "hint",
                3200,
              );
            }
            return;
          }
        }
        this.transitionToMap(ex.to);
        return;
      }
    }
  }

  private findNearestInteractable(): InteractableTarget | null {
    const px = this.state.pos.x;
    const py = this.state.pos.y;
    const candidates: InteractableTarget[] = [...this.currentScene.interactables];

    if (this.isVeraVisible()) {
      candidates.push({
        id: "vera",
        kind: "npc",
        x: this.vera.x,
        y: this.vera.y,
        radius: 28,
        label: "Hablar con Vera",
        data: { npc: "vera" },
      });
    }

    let best: InteractableTarget | null = null;
    let bestScore = Infinity;

    const fx = this.state.pos.facing === "E" ? 1 : this.state.pos.facing === "W" ? -1 : 0;
    const fy = this.state.pos.facing === "S" ? 1 : this.state.pos.facing === "N" ? -1 : 0;

    for (const c of candidates) {
      const dx = c.x - px;
      const dy = c.y - py;
      const dist = Math.hypot(dx, dy);
      const maxR = c.radius ?? 28;
      if (dist > maxR) continue;
      const dot = dist > 0.1 ? (dx * fx + dy * fy) / dist : 1;
      // Prefer non-Vera targets when standing right beside a puzzle/NPC, and prefer facing direction
      const veraPenalty = c.id === "vera" ? 14 : 0;
      const score = dist - dot * 6 + veraPenalty;
      if (score < bestScore) {
        bestScore = score;
        best = c;
      }
    }

    return best;
  }

  private async interactWith(target: InteractableTarget): Promise<void> {
    this.scriptBusy = true;
    const cb = this.scriptCallbacks();

    try {
      if (target.kind === "nota") {
        const notaId = Number(target.data?.notaId ?? 1);
        const def = NOTA_BY_ID[notaId];
        if (def) {
          if (!this.state.found.notas.includes(notaId)) {
            this.state.found.notas.push(notaId);
            this.hud.pulseCuaderno();
            this.save();
          }
          await this.dialogue.run(
            [
              {
                type: "line",
                line: {
                  speaker: "narrator",
                  text: `Nota de la Komunidad (${this.state.found.notas.length}/7): ${def.text}`,
                },
              },
            ],
            this.state,
            this.assets,
          );
          this.rebuildScene();
        }
      } else if (target.kind === "bed") {
        const valId = target.data?.valueId as ValueId;
        const def = VALUE_BY_ID[valId];
        if (def) {
          await this.dialogue.run(
            [
              {
                type: "line",
                line: {
                  speaker: "narrator",
                  text: `${def.flowerName} · ${def.label}.`,
                },
              },
            ],
            this.state,
            this.assets,
          );
        }
      } else if (target.kind === "npc") {
        const npc = String(target.data?.npc ?? "");
        const isFinale = Boolean(target.data?.finale);

        if (npc === "vera") {
          // If player is stuck in Huerto after 180s, Vera offers to solve together!
          if (
            this.state.map === "huerto" &&
            this.state.progress.valuesSorted &&
            !this.state.progress.huertoLightsSolved &&
            this.huertoSolveOfferShown &&
            this.state.choices.valueSproutIndices
          ) {
            await this.dialogue.run(
              [
                {
                  type: "choice",
                  prompt: {
                    speaker: "vera",
                    expr: 1,
                    text: "¿Lo iluminamos juntos? El jardín no examina.",
                  },
                  choices: [
                    {
                      label: "Sí, hagámoslo juntos",
                      action: () => this.solveHuertoImmediately(),
                    },
                    {
                      label: "Déjame probar un poco más",
                    },
                  ],
                },
              ],
              this.state,
              this.assets,
            );
          } else {
            await this.dialogue.run(buildVeraHubGuidance(this.state), this.state, this.assets);
          }
        } else if (isFinale && (npc === "dani" || npc === "joel" || npc === "ainhoa" || npc === "maru")) {
          if (!this.state.progress.finaleTalkedPeers.includes(npc)) {
            this.state.progress.finaleTalkedPeers.push(npc);
          }
          await this.dialogue.run(buildFinalePeerScript(npc, this.state), this.state, this.assets);
          this.save();
        } else if (npc === "dani") {
          await this.dialogue.run(buildCap1DaniIntro(this.state, cb), this.state, this.assets);
          this.rebuildScene();
        } else if (npc === "joel") {
          await this.dialogue.run(buildCap2JoelHeartScript(this.state, cb), this.state, this.assets);
          this.rebuildScene();
        } else if (npc === "ainhoa") {
          await this.dialogue.run(buildCap3AinhoaScript(this.state, cb), this.state, this.assets);
          this.rebuildScene();
        } else if (npc === "maru") {
          await this.dialogue.run(buildCap4MaruScript(this.state, cb), this.state, this.assets);
          this.rebuildScene();
        } else if (npc === "sombra") {
          const phase = String(target.data?.phase ?? "intro");
          if (phase === "intro") {
            await this.dialogue.run(buildCap5SombraIntro(this.state, cb), this.state, this.assets);
          } else {
            await this.dialogue.run(buildCap5SombraMergeScript(this.state, cb), this.state, this.assets);
          }
          this.rebuildScene();
        }
      } else if (target.kind === "hiding_dani") {
        const spotId = String(target.data?.spotId ?? "");
        const idx = Number(target.data?.index ?? 0);
        const recId = DANI_RECUERDO_IDS[idx] ?? "dani_1";
        if (!this.state.progress.daniFoundSpots.includes(spotId)) {
          this.state.progress.daniFoundSpots.push(spotId);
        }
        await cb.showRecuerdo(recId);
        this.rebuildScene();
        if (this.state.progress.daniFoundSpots.length >= 3) {
          await this.dialogue.run(
            [
              {
                type: "line",
                line: {
                  speaker: "vera",
                  expr: 0,
                  text: "Dani se ha sentado en el borde del escenario, con la máscara en la mano. Acércate cuando quieras.",
                },
              },
            ],
            this.state,
            this.assets,
          );
        }
      } else if (target.kind === "pedestal") {
        const pedIdx = Number(target.data?.pedestalIndex ?? 2);
        await cb.openMaskPicker(pedIdx);
        await this.dialogue.run(buildCap1AfterMaskScript(this.state, cb), this.state, this.assets);
        this.rebuildScene();
      } else if (target.kind === "knot") {
        const kIdx = Number(target.data?.knotIndex ?? 0) as 0 | 1 | 2;
        await this.handleKnotInteraction(kIdx, cb);
      } else if (target.kind === "huerto_socket") {
        const sid = Number(target.data?.socketId ?? 0);
        await this.handleHuertoSocket(sid, cb);
      } else if (target.kind === "huerto_mirror") {
        const midx = Number(target.data?.mirrorIndex ?? 0);
        await this.handleHuertoMirror(midx, cb);
      } else if (target.kind === "rio_shard") {
        const shIdx = Number(target.data?.shardIndex ?? 0);
        if (!this.state.progress.rioShardsCollected.includes(shIdx)) {
          this.state.progress.rioShardsCollected.push(shIdx);
          this.audio.playSfx("shard_splash");
          this.particles.spawnOneShot("ripple", target.x, target.y);
          const recId = MARU_SHARD_IDS[shIdx] ?? "maru_1";
          await cb.showRecuerdo(recId);
          this.rebuildScene();
        }
      } else if (target.kind === "rio_stone") {
        const stIdx = Number(target.data?.stoneIndex ?? 0);
        const readOnly = Boolean(target.data?.readOnly);
        await this.handleRioStone(stIdx, readOnly, cb);
      } else if (target.kind === "estanque_socket") {
        const sockIdx = Number(target.data?.socketIndex ?? 0);
        await this.handleEstanqueSocket(sockIdx);
      } else if (target.kind === "firepit") {
        await this.dialogue.run(buildFinaleFirepitScript(this.state, cb), this.state, this.assets);
        this.rebuildScene();
      } else if (target.kind === "gate_epilogue") {
        await this.dialogue.run(buildEpilogueLeoScript(this.state, cb), this.state, this.assets);
      }
    } finally {
      this.scriptBusy = false;
    }
  }

  private async handleKnotInteraction(knotIndex: 0 | 1 | 2, cb: ScriptCallbacks): Promise<void> {
    if (knotIndex === 2) {
      await cb.openPrompt("r2_enfado");
      const r2 = this.state.answers.r2_enfado;
      const a = r2 && !r2.skipped && r2.tertiaryText ? r2.tertiaryText : "Lo que sí está en mis manos";
      const b = r2 && !r2.skipped && r2.chips?.length ? r2.chips.join(" y ") : "Lo que sentí debajo";
      const c =
        r2 && !r2.skipped
          ? r2.secondaryText || r2.secondaryChips?.join(", ") || "Lo que necesitaba"
          : "Lo que necesitaba";
      const knot = createKnot(2, { a, b, c });
      const res = await this.knotOverlay.open(knot, this.assets);
      if (res.solved) {
        if (!this.state.progress.knotsSolved.includes(2)) this.state.progress.knotsSolved.push(2);
        await cb.onChapterComplete("c2");
        await this.dialogue.run(
          [
            {
              type: "line",
              line: {
                speaker: "joel",
                expr: 2,
                text: "Mira cómo ha bajado la zarza. No era que me tuviera manía: es que no paraba de pelearme con ella.",
              },
            },
          ],
          this.state,
          this.assets,
        );
      }
      return;
    }

    if (knotIndex === 0) {
      const knot = createKnot(0);
      const res = await this.knotOverlay.open(knot, this.assets, {
        onNodeBReached: async () => {
          await this.dialogue.run(buildCap2JoelEmotionChoice(this.state, cb), this.state, this.assets);
          return this.state.choices.joelEmotion ?? "Algo debajo del cabreo";
        },
      });
      if (res.solved) {
        if (!this.state.progress.knotsSolved.includes(0)) this.state.progress.knotsSolved.push(0);
        this.audio.playSfx("bramble_retract");
        this.rebuildScene();
        this.save();
      }
      return;
    }

    // Knot 1
    const knot = createKnot(1, {
      a: "Guardé un sitio con mi chaqueta. Nadie se sentó.",
      b: this.state.choices.joelEmotion ?? "Algo debajo del cabreo",
      c: "Que alguien viniera por mí. Aunque fuera tarde.",
    });
    const res = await this.knotOverlay.open(knot, this.assets);
    if (res.solved) {
      if (!this.state.progress.knotsSolved.includes(1)) this.state.progress.knotsSolved.push(1);
      this.audio.playSfx("bramble_retract");
      this.rebuildScene();
      this.save();
      await this.dialogue.run(
        [
          {
            type: "line",
            line: {
              speaker: "vera",
              expr: 0,
              text: "El camino hasta el claro está libre. Joel está junto al tocón.",
            },
          },
        ],
        this.state,
        this.assets,
      );
    }
  }

  private async handleHuertoSocket(socketId: number, cb: ScriptCallbacks): Promise<void> {
    const idx = this.runtime.huertoActiveSockets.indexOf(socketId);
    if (idx >= 0) {
      this.runtime.huertoActiveSockets.splice(idx, 1);
      this.audio.playSfx("ui_select");
    } else if (this.runtime.huertoActiveSockets.length < HUERTO_MAX_LANTERNS) {
      this.runtime.huertoActiveSockets.push(socketId);
      this.audio.playSfx("lantern_ignite");
    } else {
      this.hud.showBanner(
        "Solo llevas tres faroles. Recoge uno de otra base para moverlo.",
        "hint",
        2600,
      );
      return;
    }

    this.recomputeHuertoBeams();
    this.rebuildScene();
    await this.checkHuertoSolved(cb);
  }

  private async handleHuertoMirror(mirrorIdx: number, cb: ScriptCallbacks): Promise<void> {
    const cur = this.runtime.huertoMirrorStates[mirrorIdx] ?? 0;
    this.runtime.huertoMirrorStates[mirrorIdx] = cur === 0 ? 1 : 0;
    this.audio.playSfx("mirror_flip");
    this.recomputeHuertoBeams();
    this.rebuildScene();
    await this.checkHuertoSolved(cb);
  }

  private async checkHuertoSolved(cb: ScriptCallbacks): Promise<void> {
    const targets = this.state.choices.valueSproutIndices;
    if (!targets || this.state.progress.huertoLightsSolved) return;
    if (isHuertoTargetLit(this.runtime.huertoLitSprouts, targets)) {
      this.state.progress.huertoLightsSolved = true;
      this.audio.playSfx("bloom_chime");
      this.save();
      this.rebuildScene();
      await this.dialogue.run(buildCap3AccompanyScript(this.state, cb), this.state, this.assets);
      this.rebuildScene();
    }
  }

  private solveHuertoImmediately(): void {
    const targets = this.state.choices.valueSproutIndices ?? [0, 3, 5];
    const sol = solveHuertoTarget(targets);
    if (!sol) return;
    this.runtime.huertoActiveSockets = [...sol.sockets];
    this.runtime.huertoMirrorStates = [...sol.mirrors];
    this.recomputeHuertoBeams();
    this.rebuildScene();
    void this.checkHuertoSolved(this.scriptCallbacks());
  }

  private async handleRioStone(
    stoneIdx: number,
    readOnly: boolean,
    cb: ScriptCallbacks,
  ): Promise<void> {
    if (stoneIdx < 5) {
      if (!this.state.progress.rioStonesFlipped.includes(stoneIdx)) {
        this.state.progress.rioStonesFlipped.push(stoneIdx);
        this.runtime.stoneFlipAnims.set(stoneIdx, 0);
        this.audio.playSfx("stone_flip");
        const st = this.assets.maps.rio.meta.features.stones?.[stoneIdx];
        if (st) this.particles.spawnOneShot("stone_rings", st.x, st.y);
        this.rebuildScene();
        this.save();

        const rec = RECUERDOS[MARU_SHARD_IDS[stoneIdx] ?? "maru_1"];
        if (rec) {
          await this.dialogue.run(
            [
              {
                type: "line",
                line: {
                  speaker: "maru",
                  expr: 2,
                  text: `La otra cara de esa piedra dice: ${rec.back ?? rec.caption}`,
                },
              },
            ],
            this.state,
            this.assets,
          );
        }
      }
      return;
    }

    // 6th stone (player's engraved stone)
    if (readOnly) {
      const text = summarizeAnswer(this.state.answers.r4_historia);
      await this.dialogue.run(
        [
          {
            type: "line",
            line: {
              speaker: "narrator",
              text: text
                ? `En la sexta piedra está grabado: «${text}».`
                : "En la sexta piedra hay un pequeño corazón tallado.",
            },
          },
        ],
        this.state,
        this.assets,
      );
      return;
    }

    await cb.openPrompt("r4_historia");
    this.state.progress.rioSixthEngraved = true;
    this.audio.playSfx("stone_flip");
    const st = this.assets.maps.rio.meta.features.stones?.[5];
    if (st) this.particles.spawnOneShot("stone_rings", st.x, st.y);
    this.rebuildScene();
    this.save();
    await this.dialogue.run(
      [
        {
          type: "line",
          line: {
            speaker: "maru",
            expr: 2,
            text: "El paso ya llega a la otra orilla. Venga, cruce conmigo.",
          },
        },
      ],
      this.state,
      this.assets,
    );
  }

  private async handleEstanqueSocket(socketIdx: number): Promise<void> {
    this.runtime.estanqueLitSocket = socketIdx;
    this.audio.playSfx("lantern_ignite");
    const proj = evaluateShadowBridge(socketIdx);
    this.rebuildScene();

    if (proj?.bridgesGap) {
      this.state.progress.shadowBridgeSolved = true;
      this.audio.playSfx("reveal_shimmer");
      this.save();
      this.rebuildScene();
      await this.dialogue.run(
        [
          {
            type: "line",
            line: {
              speaker: "sombra",
              expr: 1,
              text: "Ahí. Tu sombra cruza el hueco. Puedes pasar.",
            },
          },
        ],
        this.state,
        this.assets,
      );
    } else {
      this.estanqueWrongAttempts++;
      const hint =
        this.estanqueWrongAttempts >= 3
          ? "Vera: «Mira el ángulo desde el pedestal del este… ahí la sombra cae justo sobre el hueco.»"
          : proj?.hint ?? "Por ahí no. Ponme donde haga falta.";
      await this.dialogue.run(
        [
          {
            type: "line",
            line: {
              speaker: this.estanqueWrongAttempts >= 3 ? "vera" : "sombra",
              expr: 0,
              text: hint,
            },
          },
        ],
        this.state,
        this.assets,
      );
    }
  }

  private async executeStoneThrow(): Promise<void> {
    if (this.scriptBusy || this.state.progress.finaleStoneThrown) return;
    this.scriptBusy = true;
    const cb = this.scriptCallbacks();

    this.state.progress.finaleStoneThrown = true;
    this.slowMoTimer = 2.6;
    this.audio.playSfx("stone_throw");

    const pond = this.currentScene.pondCenter ?? { x: 440, y: 255 };
    this.particles.spawnOneShot("stone_rings", pond.x, pond.y);
    this.particles.spawnFinalePondRings(pond.x, pond.y);

    // Let slow-mo rings sweep across Bed 5 (Felicidad) and Bed 6 (Bien común)
    await new Promise((r) => window.setTimeout(r, 950));
    this.state.beds.felicidad = 2;
    this.runtime.activeBlooms.set("felicidad", 0);
    this.audio.playSfx("bloom_chime");
    this.hud.showBanner("Ha brotado: Felicidad", "bloom", 2400);
    this.rebuildScene();

    await new Promise((r) => window.setTimeout(r, 1100));
    this.state.beds.bien_comun = 2;
    this.runtime.activeBlooms.set("bien_comun", 0);
    this.audio.playSfx("bloom_chime");
    this.audio.playSfx("dawn_birds");
    this.hud.showBanner("Ha brotado: Bien común", "bloom", 2600);
    this.rebuildScene();

    await new Promise((r) => window.setTimeout(r, 1400));

    // Reflection 6a (note for Leo) + Reflection 6b (implementation intention)
    await cb.openPrompt("r6a_nota");
    await cb.openPrompt("r6b_un_paso");
    this.state.progress.finaleR6Done = true;
    this.state.chapters.finale = "done";
    syncChapterUnlocks(this.state);
    this.save();

    // Ending letter «Un nuevo punto de partida» with PNG/TXT/Copy/Print/ICS export
    this.state.progress.letterViewed = true;
    this.save();
    await this.letterOverlay.open(this.state, this.assets, "Seguir hacia la verja");

    // Transition to Epilogue (next dusk at the gate, Leo arriving!)
    const startEpilogue = () => {
      this.state.chapters.epilogue = "open";
      this.enterMap("hub", 440, 418, "S", true);
      this.playerSitting = true;
      this.hud.showBanner("Al atardecer siguiente · La verja", "zone", 3200);
      this.camera.irisOpen();
      this.scriptBusy = false;
      this.save();
    };

    if (this.state.settings.reducedMotion) {
      startEpilogue();
    } else {
      this.camera.irisClose(startEpilogue);
    }
  }

  private renderCurrentFrame(dt: number): void {
    const veraVisible = this.isVeraVisible();
    this.renderer.render(this.canvas, {
      state: this.state,
      assets: this.assets,
      scene: this.currentScene,
      camera: this.camera,
      vera: this.vera,
      veraVisible,
      breathe: this.breathe,
      particles: this.particles,
      playerMoving: Math.hypot(this.velX, this.velY) > 2.5,
      playerWalkPhase: this.playerWalkPhase,
      playerSitting: this.playerSitting,
      activeInteractable: this.activeInteractable,
      huertoBeams: this.huertoBeams,
      estanqueLitSocket: this.runtime.estanqueLitSocket,
      zoneColorBlend: this.zoneColorBlend,
      rioFlowScale: this.rioFlowScale,
      stoneCharge: this.stoneCharge,
      time: this.time,
      dt,
    });
  }

  /**
   * Minimal deterministic helper on window.__JARDIN__ for automated E2E playthroughs
   * and screenshot capture without bypassing real game logic or rendering.
   */
  private registerTestBridge(): void {
    (window as unknown as Record<string, unknown>).__JARDIN__ = {
      getState: () => structuredClone(this.state),
      getMode: () => this.mode,
      getActiveInteractable: () => this.activeInteractable,
      setInstantText: () => {
        this.state.settings.textSpeed = "instant";
        this.state.settings.reducedMotion = true;
        this.applySettings(this.state.settings);
      },
      teleport: (mapId: MapId, x: number, y: number, facing: Facing = "S") => {
        if (this.state.map !== mapId) {
          this.enterMap(mapId, x, y, facing, true);
        } else {
          this.state.pos = { x, y, facing };
          this.vera.reset(x, y, facing);
          const m = this.assets.maps[mapId].meta.world;
          this.camera.snapTo(x, y, m.w, m.h);
          this.rebuildScene();
        }
        this.activeInteractable = this.findNearestInteractable();
      },
      breatheRevealHere: () => {
        this.breathe.active = true;
        this.breathe.radius = 96;
        this.checkBreatheReveals();
        this.breathe.reset();
        this.activeInteractable = this.findNearestInteractable();
      },
      interactCurrent: async () => {
        this.activeInteractable = this.findNearestInteractable();
        if (this.activeInteractable) {
          await this.interactWith(this.activeInteractable);
        }
      },
      solveOpenKnot: () => {
        this.knotOverlay.solveInstantly();
      },
      solveHuerto: () => {
        this.solveHuertoImmediately();
      },
      throwStoneNow: async () => {
        await this.executeStoneThrow();
      },
      openCuaderno: (tab: "partida" | "respuestas" | "recuerdos" | "notas" | "jardin" = "respuestas") => {
        this.cuaderno.openBrowse(this.state, this.assets, tab);
      },
      closeCuaderno: () => {
        this.cuaderno.closeBrowse();
      },
    };
  }

  destroy(): void {
    window.cancelAnimationFrame(this.rafId);
    window.removeEventListener("resize", this.handleResize);
    this.input.destroy();
    this.dialogue.destroy();
    this.audio.destroy();
  }
}
