import { MASK_OPTIONS } from "../../content/masks";
import { NOTAS } from "../../content/notas";
import { getJoelThistleVariant } from "../game/accompany";
import { VALUE_DEFS } from "../game/state";
import type { CharacterId, Facing, GameState, MapId } from "../game/types";
import {
  HUERTO_MIRRORS,
  HUERTO_SOCKETS,
  HUERTO_SPROUTS,
  gridCellCenter,
  type MirrorState,
} from "../puzzles/huertoLights";
import { RIO_SHARDS, RIO_STONES, getRioWalkableCircles } from "../puzzles/rioStones";
import {
  ESTANQUE_BRIDGE,
  ESTANQUE_SOCKETS,
  getEstanqueBridgeWalkRects,
} from "../puzzles/shadowBridge";
import type { EllipseCollider, RectBlocker } from "../engine/collision";
import type { GameAssets } from "../render/assets";
import type { PointLight } from "../render/lighting";

export interface PropInstance {
  id: string;
  propId: string;
  x: number;
  y: number;
  sort: "billboard" | "flat";
  shadow: "blob" | "none";
  sway: number;
  alpha?: number;
  scaleX?: number;
  scaleY?: number;
  label?: string;
  labelColor?: string;
  hiddenUntilBreathe?: boolean;
  revealed?: boolean;
  animAge?: number;
  isBloomAnim?: boolean;
}

export interface NpcInstance {
  id: string;
  char: CharacterId;
  x: number;
  y: number;
  facing: Facing;
  moving?: boolean;
  walkPhase?: number;
  sitting?: boolean;
  alpha?: number;
  maskProp?: string;
  hiddenUntilBreathe?: boolean;
  revealed?: boolean;
}

export interface InteractableTarget {
  id: string;
  kind:
    | "npc"
    | "nota"
    | "pedestal"
    | "hiding_dani"
    | "knot"
    | "huerto_socket"
    | "huerto_mirror"
    | "rio_shard"
    | "rio_stone"
    | "estanque_socket"
    | "pond_throw"
    | "firepit"
    | "gate_epilogue"
    | "bed";
  x: number;
  y: number;
  radius?: number;
  label: string;
  data?: Record<string, unknown>;
}

export interface MapRuntimeState {
  huertoActiveSockets: number[];
  huertoMirrorStates: [MirrorState, MirrorState, MirrorState, MirrorState];
  huertoLitSprouts: Set<number>;
  estanqueLitSocket: number | null;
  revealedIds: Set<string>;
  activeBlooms: Map<string, number>; // valueId -> elapsed seconds of 6-frame bloom anim
  stoneFlipAnims: Map<number, number>; // stoneIndex -> elapsed seconds
  ainhoaRunPhase: number;
  ainhoaLitLamps: boolean[];
  sombraCameoTimer: number;
  sombraCameoPos: { x: number; y: number } | null;
}

export interface BuiltMapScene {
  props: PropInstance[];
  npcs: NpcInstance[];
  interactables: InteractableTarget[];
  lights: PointLight[];
  colliders: EllipseCollider[];
  blockers: RectBlocker[];
  extraWalkCircles: Array<{ x: number; y: number; r: number }>;
  extraWalkRects: Array<{ x: number; y: number; w: number; h: number }>;
  benchPos: { x: number; y: number } | null;
  pondCenter: { x: number; y: number } | null;
}

export const MAP_TITLES: Record<MapId, string> = {
  hub: "El Patio de la Charca",
  teatro: "El Teatro de Setos",
  zarzal: "El Zarzal",
  huerto: "El Huerto de las Lámparas",
  rio: "El Río al Revés",
  estanque: "El Estanque de la Sombra",
};

function addProp(
  out: BuiltMapScene,
  assets: GameAssets,
  id: string,
  propId: string,
  x: number,
  y: number,
  extra?: Partial<PropInstance> & { noCollide?: boolean; forceLight?: PointLight },
): void {
  const meta = assets.propsMeta[propId];
  if (!meta) return;
  out.props.push({
    id,
    propId,
    x,
    y,
    sort: meta.sort,
    shadow: meta.shadow,
    sway: meta.sway,
    ...extra,
  });
  if (!extra?.noCollide && meta.collider) {
    out.colliders.push({ x, y, rx: meta.collider.rx, ry: meta.collider.ry });
  }
  if (extra?.forceLight) {
    out.lights.push(extra.forceLight);
  } else if (meta.light) {
    out.lights.push({
      x,
      y: y - meta.light.z,
      radius: meta.light.radius,
      color: meta.light.color,
      pulse: meta.light.pulse,
    });
  }
}

function addMapNotas(
  out: BuiltMapScene,
  assets: GameAssets,
  state: GameState,
  runtime: MapRuntimeState,
  mapId: MapId,
): void {
  for (const nota of NOTAS) {
    if (nota.map !== mapId) continue;
    const found = state.found.notas.includes(nota.id);
    const key = `nota_${nota.id}`;
    const revealed = found || runtime.revealedIds.has(key);
    addProp(out, assets, key, nota.prop, nota.x, nota.y, {
      noCollide: true,
      hiddenUntilBreathe: !found,
      revealed,
      alpha: found ? 0.65 : 1,
    });
    if (revealed) {
      out.interactables.push({
        id: key,
        kind: "nota",
        x: nota.x,
        y: nota.y,
        radius: 26,
        label: found ? "Releer nota" : "Leer nota",
        data: { notaId: nota.id },
      });
    }
  }
}

export function buildMapScene(
  mapId: MapId,
  state: GameState,
  assets: GameAssets,
  runtime: MapRuntimeState,
): BuiltMapScene {
  const out: BuiltMapScene = {
    props: [],
    npcs: [],
    interactables: [],
    lights: [],
    colliders: [],
    blockers: [],
    extraWalkCircles: [],
    extraWalkRects: [],
    benchPos: null,
    pondCenter: null,
  };

  if (mapId === "hub") buildHubScene(out, state, assets, runtime);
  else if (mapId === "teatro") buildTeatroScene(out, state, assets, runtime);
  else if (mapId === "zarzal") buildZarzalScene(out, state, assets, runtime);
  else if (mapId === "huerto") buildHuertoScene(out, state, assets, runtime);
  else if (mapId === "rio") buildRioScene(out, state, assets, runtime);
  else if (mapId === "estanque") buildEstanqueScene(out, state, assets, runtime);

  addMapNotas(out, assets, state, runtime, mapId);

  if (runtime.sombraCameoTimer > 0 && runtime.sombraCameoPos && mapId !== "estanque" && mapId !== "hub") {
    const maskDef = MASK_OPTIONS.find((m) => m.id === state.choices.mask);
    out.npcs.push({
      id: "sombra_cameo",
      char: "sombra",
      x: runtime.sombraCameoPos.x,
      y: runtime.sombraCameoPos.y,
      facing: "S",
      alpha: Math.min(0.82, runtime.sombraCameoTimer * 0.9),
      maskProp: maskDef?.propFrame,
    });
  }

  return out;
}

function buildHubScene(
  out: BuiltMapScene,
  state: GameState,
  assets: GameAssets,
  runtime: MapRuntimeState,
): void {
  const meta = assets.maps.hub.meta;
  const pond = meta.features.pond?.[0];
  out.pondCenter = pond ? { x: pond.cx, y: pond.cy } : { x: 440, y: 255 };
  out.benchPos = { x: 395, y: 322 };

  const inFinale = state.chapters.finale === "open" || state.chapters.finale === "done";
  const inEpilogue = state.chapters.epilogue === "open" || state.chapters.epilogue === "done";

  // South iron gate + flanking south hedge wall strips + warm gate lamps
  addProp(out, assets, "gate", state.progress.prologueDone ? "gate_open" : "gate_closed", 440, 464, {
    noCollide: true,
  });
  for (const hx of [88, 136, 184, 232, 280, 328, 376, 504, 552, 600, 648, 696, 744, 792]) {
    addProp(out, assets, `hedge_s_${hx}`, "hedge_south", hx, 468, { noCollide: true });
  }
  addProp(out, assets, "lamp_gate_l", "lamp_post", 406, 452, {
    forceLight: { x: 406, y: 414, radius: 66, color: "#ffb24a", pulse: 0.08 },
  });
  addProp(out, assets, "lamp_gate_r", "lamp_post", 474, 452, {
    forceLight: { x: 474, y: 414, radius: 66, color: "#ffb24a", pulse: 0.08 },
  });

  // Framing trees, topiaries, benches, pots
  addProp(out, assets, "fig_tree", "fig_tree", 104, 174);
  addProp(out, assets, "lemon_pot", "lemon_pot", 764, 134);
  addProp(out, assets, "topiary_cone_nw", "topiary_cone", 242, 92);
  addProp(out, assets, "topiary_ball_ne", "topiary_ball", 638, 92);
  addProp(out, assets, "bench_sw", "bench", 395, 322);
  addProp(out, assets, "pot_nw", "pot_small", 148, 128);
  addProp(out, assets, "bush_nw", "bush_a", 72, 212);
  addProp(out, assets, "bush_sw", "bush_b", 124, 386);

  // Seam-hiding prop cluster along the known faint horizontal tile seam (lower-right, y~270, x>480)
  // Carefully placed off the east gravel path (y=264..276) so navigation remains effortless!
  addProp(out, assets, "lamp_se", "lamp_post", 548, 286, {
    forceLight: { x: 548, y: 248, radius: 58, color: "#ffb24a", pulse: 0.07 },
  });
  addProp(out, assets, "bench_se", "bench", 672, 306);
  addProp(out, assets, "pot_se", "pot_small", 704, 294);
  addProp(out, assets, "bush_se_1", "bush_a", 748, 294);
  addProp(out, assets, "topiary_se", "topiary_ball", 796, 304);
  addProp(out, assets, "grass_seam_1", "grass_a", 530, 274, { noCollide: true });
  addProp(out, assets, "grass_seam_2", "grass_b", 648, 282, { noCollide: true });
  addProp(out, assets, "grass_seam_3", "grass_a", 718, 280, { noCollide: true });
  addProp(out, assets, "grass_seam_4", "grass_b", 772, 282, { noCollide: true });

  // Firepit: unlit until Finale, crackling animated fire in Finale!
  if (inFinale && !inEpilogue) {
    addProp(out, assets, "firepit", "firepit_anim", 478, 324, {
      animAge: performance.now() / 1000,
    });
    if (!state.progress.finaleSharedDone || !state.progress.finaleVeraDone) {
      out.interactables.push({
        id: "firepit_gather",
        kind: "firepit",
        x: 478,
        y: 324,
        radius: 36,
        label: state.progress.finaleSharedDone ? "Escuchar a Vera" : "Sentarse a la hoguera",
      });
    }
  } else {
    addProp(out, assets, "firepit", "firepit_unlit", 478, 324);
  }

  // Seven flower beds around the pond (coords from hub/map.json features.beds)
  const beds = meta.features.beds ?? [];
  for (const val of VALUE_DEFS) {
    const bed = beds[val.bedIndex];
    if (!bed) continue;
    const stage = state.beds[val.id];
    const bloomAge = runtime.activeBlooms.get(val.id);

    // Special Maru 'later' case on bed 3 (Amor): seed pouch on a stake with small lantern
    if (val.id === "amor" && stage >= 2 && state.choices.maruSeed === "later") {
      addProp(out, assets, `bed_${val.id}_pouch`, "seed_pouch", bed.x - 6, bed.y + 4, {
        noCollide: true,
        label: "Amor",
        labelColor: val.accentColor,
      });
      addProp(out, assets, `bed_${val.id}_lantern`, "socket_lantern", bed.x + 8, bed.y + 4, {
        noCollide: true,
      });
    } else if (bloomAge !== undefined) {
      addProp(out, assets, `bed_${val.id}`, `bloom_${val.flowerId}`, bed.x, bed.y + 4, {
        noCollide: true,
        isBloomAnim: true,
        animAge: bloomAge,
        label: val.label,
        labelColor: val.accentColor,
      });
    } else if (stage >= 2) {
      const customLabel =
        val.id === "talento" && state.answers.r5a_talento && !state.answers.r5a_talento.skipped
          ? state.answers.r5a_talento.text || state.answers.r5a_talento.chips?.[0] || val.label
          : val.label;
      // Plant a small cluster of 3 flowers inside the 40x24 soil bed so it looks lush!
      addProp(out, assets, `bed_${val.id}_l`, `${val.flowerId}_bloom`, bed.x - 10, bed.y + 2, {
        noCollide: true,
      });
      addProp(out, assets, `bed_${val.id}_c`, `${val.flowerId}_bloom`, bed.x, bed.y + 5, {
        noCollide: true,
        label: customLabel,
        labelColor: val.accentColor,
      });
      addProp(out, assets, `bed_${val.id}_r`, `${val.flowerId}_bloom`, bed.x + 10, bed.y + 2, {
        noCollide: true,
      });
    } else if (stage === 1) {
      addProp(out, assets, `bed_${val.id}`, `${val.flowerId}_bud`, bed.x, bed.y + 4, {
        noCollide: true,
      });
    } else {
      addProp(out, assets, `bed_${val.id}`, "sprout_dormant", bed.x, bed.y + 4, {
        noCollide: true,
        alpha: 0.7,
      });
    }

    if (stage >= 2) {
      out.interactables.push({
        id: `bed_${val.id}`,
        kind: "bed",
        x: bed.x,
        y: bed.y + 4,
        radius: 34,
        label: val.flowerName,
        data: { valueId: val.id },
      });
    }
  }

  // Bien común ivy runners connecting ring paths when bed 6 blooms!
  if (state.beds.bien_comun >= 2) {
    const ivySpots: ReadonlyArray<[number, number]> = [
      [335, 315],
      [295, 236],
      [372, 168],
      [505, 168],
      [584, 236],
      [554, 315],
      [440, 355],
    ];
    ivySpots.forEach(([ix, iy], idx) => {
      addProp(out, assets, `ivy_ring_${idx}`, "hiedra_bloom", ix, iy, { noCollide: true });
    });
  }

  // Blockers for locked zones (with gentle Vera prompt when bumped/approached)
  if (state.chapters.c2 === "locked") {
    out.blockers.push({ x: 730, y: 18, w: 60, h: 36 }); // Zarzal NE
    out.blockers.push({ x: 846, y: 242, w: 34, h: 56 }); // Huerto E
    out.blockers.push({ x: 0, y: 242, w: 34, h: 56 }); // Rio W
  }
  if (state.chapters.c5 === "locked") {
    out.blockers.push({ x: 410, y: 18, w: 60, h: 38 }); // Estanque N (thick fog until Caps 2-4 done)
  }

  // Finale peers gathered around the firepit & stone-throw spot at the pond rim
  if (inFinale && !inEpilogue) {
    const peers: Array<{ id: "dani" | "joel" | "ainhoa" | "maru"; x: number; y: number; facing: Facing; sitting?: boolean }> = [
      { id: "dani", x: 446, y: 346, facing: "E" },
      { id: "joel", x: 516, y: 334, facing: "W" },
      {
        id: "ainhoa",
        x: 395,
        y: 318,
        facing: "S",
        sitting: state.accompany.ainhoa === "escuchar" || state.accompany.ainhoa === "preguntar",
      },
      { id: "maru", x: 548, y: 344, facing: "W" },
    ];
    for (const p of peers) {
      out.npcs.push({ id: `finale_${p.id}`, char: p.id, x: p.x, y: p.y, facing: p.facing, sitting: p.sitting });
      out.interactables.push({
        id: `finale_${p.id}`,
        kind: "npc",
        x: p.x,
        y: p.y,
        radius: 30,
        label: `Hablar con ${p.id[0]!.toUpperCase() + p.id.slice(1)}`,
        data: { npc: p.id, finale: true },
      });
    }

    if (state.progress.finaleVeraDone && !state.progress.finaleStoneThrown) {
      out.interactables.push({
        id: "pond_throw",
        kind: "pond_throw",
        x: 440,
        y: 308,
        radius: 44,
        label: "Mantén E para lanzar la piedra",
      });
    }
  }

  // Epilogue: Leo arriving at the iron gate at next dusk, player's lantern on wall, folded note by gate
  if (inEpilogue) {
    addProp(out, assets, "epilogue_lantern", "socket_lantern", 418, 434, { noCollide: true });
    addProp(out, assets, "epilogue_note", "note_stone", 460, 444, { noCollide: true });
    out.npcs.push({
      id: "leo_epilogue",
      char: "leo",
      x: 440,
      y: 440,
      facing: "N",
    });
    out.interactables.push({
      id: "leo_epilogue",
      kind: "gate_epilogue",
      x: 440,
      y: 438,
      radius: 44,
      label: "Recibir a Leo",
    });
  }
}

function buildTeatroScene(
  out: BuiltMapScene,
  state: GameState,
  assets: GameAssets,
  runtime: MapRuntimeState,
): void {
  const meta = assets.maps.teatro.meta;

  // Stage curtains and prompter box (placed at x=478 to also disguise the x~480 tile seam!)
  addProp(out, assets, "curtain_l", "ivy_curtain_l", 336, 94, { noCollide: true });
  addProp(out, assets, "curtain_r", "ivy_curtain_r", 544, 94, { noCollide: true });
  addProp(out, assets, "prompter", "prompter_box", 478, 106);

  // Stage warm footlights
  out.lights.push({ x: 380, y: 66, radius: 75, color: "#ffb24a", pulse: 0.05 });
  out.lights.push({ x: 500, y: 66, radius: 75, color: "#ffb24a", pulse: 0.05 });

  // Topiary masked audience along amphitheatre tiers (including x~480 seam cover!)
  const audience: ReadonlyArray<[string, number, number]> = [
    ["audience_1", 268, 148],
    ["audience_3", 358, 166],
    ["audience_2", 480, 152],
    ["audience_4", 630, 142],
    ["audience_1", 210, 194],
    ["audience_4", 482, 200],
    ["audience_3", 686, 178],
  ];
  audience.forEach(([propId, x, y], i) => addProp(out, assets, `aud_${i}`, propId, x, y));

  // Seam-disguising foliage along x~480
  addProp(out, assets, "teatro_seam_top", "bush_b", 480, 34, { noCollide: true });
  addProp(out, assets, "teatro_seam_pot", "pot_small", 494, 102, { noCollide: true });
  addProp(out, assets, "teatro_seam_grass1", "grass_a", 480, 128, { noCollide: true });
  addProp(out, assets, "teatro_seam_grass2", "grass_b", 480, 226, { noCollide: true });
  addProp(out, assets, "teatro_seam_bush", "bush_b", 480, 256);
  addProp(out, assets, "teatro_lamp_se", "lamp_post", 772, 192, {
    forceLight: { x: 772, y: 154, radius: 64, color: "#ffb24a", pulse: 0.06 },
  });

  // 5 Mask gallery pedestals (coords from teatro/map.json)
  const pedestals = meta.features.pedestals ?? [];
  const chosenMask = MASK_OPTIONS.find((m) => m.id === state.choices.mask);
  const chosenIdx = state.choices.maskPedestalIndex ?? chosenMask?.pedestalIndex ?? -1;

  for (const ped of pedestals) {
    addProp(out, assets, `pedestal_${ped.i}`, "pedestal", ped.x, ped.y);
    if (state.progress.maskPlaced && chosenMask && ped.i === chosenIdx) {
      addProp(out, assets, "placed_mask", chosenMask.propFrame, ped.x, ped.y - 14, {
        noCollide: true,
        shadow: "none",
        label: state.choices.maskLabel,
        labelColor: "#f1e1bc",
      });
    }
    if (state.progress.daniAccompanied && !state.progress.maskPlaced) {
      out.interactables.push({
        id: `pedestal_${ped.i}`,
        kind: "pedestal",
        x: ped.x,
        y: ped.y,
        radius: 26,
        label: "Dejar tu máscara",
        data: { pedestalIndex: ped.i },
      });
    }
  }

  // Dani: on stage during intro / hiding phase, sits on stage edge once all 3 memories found
  const allFound = state.progress.daniFoundSpots.length >= 3;
  const daniX = allFound ? 436 : 440;
  const daniY = allFound ? 96 : 68;
  out.npcs.push({
    id: "dani",
    char: "dani",
    x: daniX,
    y: daniY,
    facing: "S",
    sitting: allFound,
  });
  out.interactables.push({
    id: "dani",
    kind: "npc",
    x: daniX,
    y: daniY,
    radius: 34,
    label: "Hablar con Dani",
    data: { npc: "dani" },
  });

  // Puzzle A: Unmasked hiding Dani spots (one at a time, revealed by Respirar!)
  if (state.progress.daniIntroDone && !allFound) {
    const spots = meta.features.hiding ?? [];
    const nextSpot = spots.find((s) => !state.progress.daniFoundSpots.includes(s.id));
    if (nextSpot) {
      const spotKey = `dani_hide_${nextSpot.id}`;
      const revealed = runtime.revealedIds.has(spotKey);
      out.npcs.push({
        id: spotKey,
        char: "dani",
        x: nextSpot.x,
        y: nextSpot.y,
        facing: "S",
        alpha: revealed ? 0.92 : 0,
        hiddenUntilBreathe: true,
        revealed,
      });
      if (revealed) {
        out.interactables.push({
          id: spotKey,
          kind: "hiding_dani",
          x: nextSpot.x,
          y: nextSpot.y,
          radius: 30,
          label: "Acercarse a Dani",
          data: { spotId: nextSpot.id, index: state.progress.daniFoundSpots.length },
        });
      }
    }
  }
}

function buildZarzalScene(
  out: BuiltMapScene,
  state: GameState,
  assets: GameAssets,
  _runtime: MapRuntimeState,
): void {
  const meta = assets.maps.zarzal.meta;
  const solved = state.chapters.c2 === "done";
  const thistleProp = getJoelThistleVariant(state) === "gold" ? "thistle_gold" : "thistle_brown";
  const thistleProp2 = getJoelThistleVariant(state) === "gold" ? "thistle_gold2" : "thistle_brown";

  // Heart stump & Joel
  const heart = meta.features.heart?.[0] ?? { x: 650, y: 150 };
  addProp(out, assets, "stump", "stump", heart.x + 22, heart.y - 6);
  out.npcs.push({
    id: "joel",
    char: "joel",
    x: heart.x,
    y: heart.y,
    facing: "W",
    sitting: state.progress.joelAccompanied,
  });
  out.interactables.push({
    id: "joel",
    kind: "npc",
    x: heart.x,
    y: heart.y,
    radius: 34,
    label: "Hablar con Joel",
    data: { npc: "joel" },
  });

  // Framing brambles around the meadow patches (softens hard patch edges and creates the maze!)
  // Retract into low vines + golden or brown thistles once solved!
  const decorativeBrambles: ReadonlyArray<[string, number, number]> = [
    ["bramble_l", 142, 74],
    ["bramble_m", 248, 86],
    ["bramble_l", 322, 224],
    ["bramble_m", 184, 232],
    ["bramble_l", 476, 226],
    ["bramble_m", 588, 78],
    ["bramble_l", 748, 86],
    ["bramble_l", 756, 218],
    ["bramble_m", 522, 240],
    ["bramble_m", 358, 66],
    ["bramble_s", 290, 178],
    ["bramble_s", 436, 118],
    ["bramble_s", 612, 212],
  ];

  decorativeBrambles.forEach(([propId, x, y], idx) => {
    if (solved) {
      const lowProp = propId === "bramble_l" ? "bramble_l_low" : "bramble_m_low";
      addProp(out, assets, `z_low_${idx}`, lowProp, x, y, { noCollide: true });
      addProp(
        out,
        assets,
        `z_thistle_${idx}`,
        idx % 2 === 0 ? thistleProp : thistleProp2,
        x + (idx % 3 - 1) * 10,
        y - 4,
        { noCollide: true },
      );
    } else {
      addProp(out, assets, `z_bramble_${idx}`, propId, x, y);
    }
  });

  // Extra shout-grown shortcut brambles (grow visibly as Joel shouts 1..3!)
  const shoutSpots: ReadonlyArray<[number, number]> = [
    [130, 176],
    [318, 112],
    [492, 184],
  ];
  for (let i = 0; i < Math.min(3, state.progress.joelShouts); i++) {
    const [sx, sy] = shoutSpots[i]!;
    if (solved) {
      addProp(out, assets, `z_shout_thistle_${i}`, thistleProp, sx, sy, { noCollide: true });
    } else {
      addProp(out, assets, `z_shout_${i}`, "bramble_m", sx, sy);
    }
  }

  // 3 Knot gates along the winding path (coords from zarzal/map.json features.knots)
  const knots = meta.features.knots ?? [];
  for (const knot of knots) {
    const knotDone = state.progress.knotsSolved.includes(knot.i);
    if (!knotDone) {
      addProp(out, assets, `knot_${knot.i}`, "vine_knot", knot.x, knot.y, { noCollide: true });
      // Flank knot with thorny barrier until untangled (only gates knots 0 & 1 so you can walk up to Joel after knot 2)
      if (knot.i < 2) {
        addProp(out, assets, `knot_wall_n_${knot.i}`, "bramble_m", knot.x + 24, knot.y - 38);
        addProp(out, assets, `knot_wall_s_${knot.i}`, "bramble_m", knot.x + 24, knot.y + 40);
        out.blockers.push({ x: knot.x + 14, y: 30, w: 22, h: 240 });
      }
      const canInteract =
        knot.i === 0 ||
        (knot.i === 1 && state.progress.knotsSolved.includes(0)) ||
        (knot.i === 2 && state.progress.joelAccompanied);
      if (canInteract) {
        out.interactables.push({
          id: `knot_${knot.i}`,
          kind: "knot",
          x: knot.x,
          y: knot.y,
          radius: 32,
          label: `Desenredar nudo ${knot.i + 1}`,
          data: { knotIndex: knot.i },
        });
      }
    } else if (solved) {
      addProp(out, assets, `knot_thistle_${knot.i}`, thistleProp, knot.x, knot.y - 6, {
        noCollide: true,
      });
    }
  }
}

function buildHuertoScene(
  out: BuiltMapScene,
  state: GameState,
  assets: GameAssets,
  runtime: MapRuntimeState,
): void {
  const meta = assets.maps.huerto.meta;
  const lamps = meta.features.lamps ?? [];
  const solved = state.chapters.c3 === "done";

  // 7 lamp posts around edges (Ainhoa's lamps)
  for (const lamp of lamps) {
    const isLit = solved
      ? lamp.i < 3
      : runtime.ainhoaLitLamps[lamp.i] ?? lamp.i % 2 === 0;
    addProp(out, assets, `h_lamp_${lamp.i}`, isLit ? "lamp_lit" : "lamp_unlit", lamp.x, lamp.y);
  }

  // Garden props on top & bottom terraces
  addProp(out, assets, "wheelbarrow", "wheelbarrow", 118, 96);
  addProp(out, assets, "watering_can", "watering_can", 358, 98);
  addProp(out, assets, "h_pot_1", "pot_small", 184, 72);
  addProp(out, assets, "h_pot_2", "pot_small", 296, 72);

  // Ainhoa: pacing between lamps on top terrace until solved, then calmly resting
  const ainhoaX = solved
    ? 202
    : 240 + Math.sin(runtime.ainhoaRunPhase * 1.6) * 124;
  const ainhoaY = solved ? 114 : 118;
  const ainhoaFacing: Facing = solved
    ? "S"
    : Math.cos(runtime.ainhoaRunPhase * 1.6) >= 0
      ? "E"
      : "W";
  out.npcs.push({
    id: "ainhoa",
    char: "ainhoa",
    x: Math.round(ainhoaX),
    y: ainhoaY,
    facing: ainhoaFacing,
    moving: !solved && !state.progress.ainhoaAccompanied,
    walkPhase: runtime.ainhoaRunPhase * 9,
    sitting: solved,
  });
  out.interactables.push({
    id: "ainhoa",
    kind: "npc",
    x: Math.round(ainhoaX),
    y: ainhoaY,
    radius: 36,
    label: "Hablar con Ainhoa",
    data: { npc: "ainhoa" },
  });

  // Middle terrace 10x6 optical light puzzle: 8 sprouts, 8 fixed sockets, 4 flip-mirrors
  const targetIndices = state.choices.valueSproutIndices ?? [0, 3, 5];
  const valueNames = state.choices.values;

  HUERTO_SPROUTS.forEach((coord, idx) => {
    const pos = gridCellCenter(coord);
    const valSlot = targetIndices.indexOf(idx);
    const isTarget = valSlot >= 0;
    const isLit = runtime.huertoLitSprouts.has(idx) || (solved && isTarget);
    const propId =
      solved && isTarget ? "farolillo_bloom" : isLit ? "sprout_lit" : "sprout_dark";

    addProp(out, assets, `h_sprout_${idx}`, propId, pos.x, pos.y + 4, {
      noCollide: true,
      label: isTarget && valueNames ? valueNames[valSlot] : undefined,
      labelColor: isLit ? "#f7e16b" : "#dff6fd",
    });
  });

  // Sockets (interactive once values have been sorted!)
  HUERTO_SOCKETS.forEach((sock) => {
    const pos = gridCellCenter(sock);
    const active = runtime.huertoActiveSockets.includes(sock.id);
    addProp(out, assets, `h_sock_${sock.id}`, active ? "socket_lantern" : "socket", pos.x, pos.y + 4, {
      noCollide: true,
    });
    if (state.progress.valuesSorted && !state.progress.huertoLightsSolved) {
      out.interactables.push({
        id: `h_sock_${sock.id}`,
        kind: "huerto_socket",
        x: pos.x,
        y: pos.y + 4,
        radius: 22,
        label: active ? "Recoger farol" : "Colocar farol",
        data: { socketId: sock.id },
      });
    }
  });

  // Flip mirrors
  HUERTO_MIRRORS.forEach((mir, idx) => {
    const pos = gridCellCenter(mir);
    const st = runtime.huertoMirrorStates[idx] ?? 0;
    addProp(out, assets, `h_mir_${idx}`, st === 0 ? "mirror_a" : "mirror_b", pos.x, pos.y + 4, {
      noCollide: true,
    });
    if (state.progress.valuesSorted && !state.progress.huertoLightsSolved) {
      out.interactables.push({
        id: `h_mir_${idx}`,
        kind: "huerto_mirror",
        x: pos.x,
        y: pos.y + 4,
        radius: 22,
        label: "Girar espejo",
        data: { mirrorIndex: idx },
      });
    }
  });
}

function buildRioScene(
  out: BuiltMapScene,
  state: GameState,
  assets: GameAssets,
  runtime: MapRuntimeState,
): void {
  // Willows, reeds, broken footbridge halves, far gate glow
  addProp(out, assets, "willow_nw", "willow", 126, 98);
  addProp(out, assets, "willow_se", "willow", 756, 246);
  addProp(out, assets, "reeds_1", "reeds_a", 522, 168);
  addProp(out, assets, "reeds_2", "reeds_b", 648, 126);
  addProp(out, assets, "reeds_3", "reeds_a", 316, 134);
  addProp(out, assets, "bridge_l", "bridge_l", 282, 174);
  addProp(out, assets, "bridge_r", "bridge_r", 326, 162);

  // Far gate subtle unreachable glow at (850, 40)
  out.lights.push({ x: 848, y: 42, radius: 66, color: "#f7e16b", pulse: 0.12 });

  // Maru stands on south bank until bridge is complete, then crosses to north bank!
  const crossed = state.progress.rioSixthEngraved;
  const maruX = crossed ? 334 : 514;
  const maruY = crossed ? 88 : 196;
  out.npcs.push({
    id: "maru",
    char: "maru",
    x: maruX,
    y: maruY,
    facing: crossed ? "S" : "W",
  });
  out.interactables.push({
    id: "maru",
    kind: "npc",
    x: maruX,
    y: maruY,
    radius: 34,
    label: "Hablar con Maru",
    data: { npc: "maru" },
  });

  if (state.chapters.c4 === "done") {
    addProp(
      out,
      assets,
      "rio_seed_result",
      state.choices.maruSeed === "now" ? "guayacan_bloom" : "seed_pouch",
      302,
      86,
      { noCollide: true },
    );
  }

  // 5 Underwater memory shards (visible only via Respirar until collected)
  if (state.progress.maruIntroDone) {
    for (const sh of RIO_SHARDS) {
      if (state.progress.rioShardsCollected.includes(sh.i)) continue;
      const key = `rio_shard_${sh.i}`;
      const revealed = runtime.revealedIds.has(key);
      addProp(out, assets, key, "shard_bright", sh.x, sh.y, {
        noCollide: true,
        hiddenUntilBreathe: true,
        revealed,
        forceLight: revealed
          ? { x: sh.x, y: sh.y, radius: 24, color: "#ffe08a", pulse: 0.16 }
          : undefined,
      });
      if (revealed) {
        out.interactables.push({
          id: key,
          kind: "rio_shard",
          x: sh.x,
          y: sh.y,
          radius: 30,
          label: "Recoger fragmento",
          data: { shardIndex: sh.i },
        });
      }
    }
  }

  // 6 Stepping stones crossing the river
  const flipped = state.progress.rioStonesFlipped;
  const allFiveFlipped = flipped.length >= 5;
  const r4Text =
    state.answers.r4_historia && !state.answers.r4_historia.skipped
      ? state.answers.r4_historia.text
      : undefined;

  for (const st of RIO_STONES) {
    if (st.i < 5) {
      const isFlipped = flipped.includes(st.i);
      const flipAge = runtime.stoneFlipAnims.get(st.i);
      const scaleX =
        flipAge !== undefined && flipAge < 0.36
          ? Math.max(0.15, Math.abs(Math.cos((flipAge / 0.36) * Math.PI)))
          : 1;
      addProp(
        out,
        assets,
        `rio_stone_${st.i}`,
        isFlipped ? "stone_warm" : "stone_socket",
        st.x,
        st.y,
        { noCollide: true, scaleX },
      );

      // Allow placing & flipping the next unflipped stone whenever player holds a collected unplaced shard
      const hasUnplacedShard = state.progress.rioShardsCollected.length > flipped.length;
      if (!isFlipped && hasUnplacedShard && st.i === flipped.length) {
        out.interactables.push({
          id: `rio_stone_${st.i}`,
          kind: "rio_stone",
          x: st.x,
          y: st.y,
          radius: 38,
          label: "Colocar y voltear piedra",
          data: { stoneIndex: st.i },
        });
      }
    } else {
      // 6th stone: player's own engraved stone!
      const engraved = state.progress.rioSixthEngraved;
      addProp(
        out,
        assets,
        "rio_stone_5",
        engraved ? "stone_warm" : "stone_socket",
        st.x,
        st.y,
        {
          noCollide: true,
          label: engraved ? (r4Text ? `«${r4Text.slice(0, 26)}${r4Text.length > 26 ? "…" : ""}»` : "♥") : undefined,
          labelColor: "#f7e16b",
        },
      );
      if (allFiveFlipped && !engraved) {
        out.interactables.push({
          id: "rio_stone_5",
          kind: "rio_stone",
          x: st.x,
          y: st.y,
          radius: 40,
          label: "Grabar la sexta piedra",
          data: { stoneIndex: 5 },
        });
      } else if (engraved) {
        out.interactables.push({
          id: "rio_stone_5_read",
          kind: "rio_stone",
          x: st.x,
          y: st.y,
          radius: 30,
          label: "Leer tu piedra",
          data: { stoneIndex: 5, readOnly: true },
        });
      }
    }
  }

  out.extraWalkCircles = getRioWalkableCircles(flipped, state.progress.rioSixthEngraved);
}

function buildEstanqueScene(
  out: BuiltMapScene,
  state: GameState,
  assets: GameAssets,
  runtime: MapRuntimeState,
): void {
  const bridged = state.progress.shadowBridgeSolved || runtime.estanqueLitSocket === 2;

  // Build broken stone arch bridge from props bridge_end_s, bridge_seg, bridge_end_n with 64-px gap
  const bx = ESTANQUE_BRIDGE.x;
  addProp(out, assets, "br_s_end", "bridge_end_s", bx, 386, { noCollide: true });
  for (const y of [356, 326, 296, 266, 244]) {
    addProp(out, assets, `br_s_${y}`, "bridge_seg", bx, y, { noCollide: true });
  }
  for (const y of [164, 134, 108]) {
    addProp(out, assets, `br_n_${y}`, "bridge_seg", bx, y, { noCollide: true });
  }
  addProp(out, assets, "br_n_end", "bridge_end_n", bx, 86, { noCollide: true });

  // Stone posts & night flowers on banks
  addProp(out, assets, "post_sw", "stone_post", 214, 386);
  addProp(out, assets, "post_se", "stone_post", 266, 386);
  addProp(out, assets, "nf_1", "night_flower_a", 174, 78, { noCollide: true });
  addProp(out, assets, "nf_2", "night_flower_b", 306, 76, { noCollide: true });
  addProp(out, assets, "nf_3", "night_flower_a", 196, 62, { noCollide: true });
  addProp(out, assets, "nf_4", "night_flower_b", 284, 62, { noCollide: true });
  addProp(out, assets, "e_rock_1", "rock_a", 94, 412);
  addProp(out, assets, "e_bush_1", "bush_b", 386, 418);

  // 3 Lantern sockets on south bank (only east socket i=2 casts across gap!)
  for (const sock of ESTANQUE_SOCKETS) {
    const isLit = runtime.estanqueLitSocket === sock.i || (state.progress.shadowBridgeSolved && sock.casts);
    addProp(out, assets, `e_sock_${sock.i}`, isLit ? "socket_lantern" : "socket", sock.x, sock.y, {
      noCollide: true,
    });
    if (state.progress.sombraR5aDone && !state.progress.sombraMerged) {
      out.interactables.push({
        id: `e_sock_${sock.i}`,
        kind: "estanque_socket",
        x: sock.x,
        y: sock.y,
        radius: 26,
        label: isLit ? "Farol colocado" : "Colocar farol aquí",
        data: { socketIndex: sock.i },
      });
    }
  }

  // Sombra stands at north end of bridge wearing the player's chosen mask until merged!
  if (!state.progress.sombraMerged) {
    const maskDef = MASK_OPTIONS.find((m) => m.id === state.choices.mask);
    out.npcs.push({
      id: "sombra",
      char: "sombra",
      x: 240,
      y: 80,
      facing: "S",
      alpha: 0.9,
      maskProp: maskDef?.propFrame,
    });
    // Allow talking from south edge before bridge is built, or directly on north bank after bridge is built!
    if (!state.progress.sombraR5aDone) {
      out.interactables.push({
        id: "sombra_across",
        kind: "npc",
        x: 240,
        y: 244,
        radius: 38,
        label: "Hablar con la Sombra",
        data: { npc: "sombra", phase: "intro" },
      });
    } else if (bridged) {
      out.interactables.push({
        id: "sombra_merge",
        kind: "npc",
        x: 240,
        y: 94,
        radius: 38,
        label: "Acercarse a la Sombra",
        data: { npc: "sombra", phase: "bridge" },
      });
    }
  }

  out.extraWalkRects = getEstanqueBridgeWalkRects(bridged);
}
