import {
  BRAND_AMBER,
  BRAND_TEAL,
  GROUND_K,
  NATIVE_H,
  NATIVE_W,
  SHADOW_BLOB_COLOR,
  VERA_LANTERN_COLOR,
  VERA_LANTERN_RADIUS,
} from "../tuning";
import type { BreatheController } from "../engine/breathe";
import type { Camera } from "../engine/camera";
import type { VeraFollower } from "../engine/follower";
import { computeTimeOfDay, hubFogRingsRemaining } from "../game/state";
import type { CharacterId, Facing, GameState } from "../game/types";
import type { BuiltMapScene, InteractableTarget, NpcInstance, PropInstance } from "../maps/worldLayout";
import {
  HUERTO_SOCKETS,
  gridCellCenter,
  type HuertoBeamSegment,
} from "../puzzles/huertoLights";
import { evaluateShadowBridge } from "../puzzles/shadowBridge";
import type { GameAssets } from "./assets";
import { LightingLayer, type PointLight } from "./lighting";
import type { ParticleSystem } from "./particles";

export interface RenderFrameContext {
  state: GameState;
  assets: GameAssets;
  scene: BuiltMapScene;
  camera: Camera;
  vera: VeraFollower;
  veraVisible: boolean;
  breathe: BreatheController;
  particles: ParticleSystem;
  playerMoving: boolean;
  playerWalkPhase: number;
  playerSitting: boolean;
  activeInteractable: InteractableTarget | null;
  huertoBeams: HuertoBeamSegment[];
  estanqueLitSocket: number | null;
  zoneColorBlend: number; // 0 = withered, 1 = full colour
  rioFlowScale: number;
  stoneCharge: number; // 0..1 while holding E to throw stone
  time: number;
  dt: number;
}

interface DrawableItem {
  y: number;
  draw: (ctx: CanvasRenderingContext2D) => void;
}

export class WorldRenderer {
  private buffer: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private lighting = new LightingLayer();

  constructor() {
    this.buffer = document.createElement("canvas");
    this.buffer.width = NATIVE_W;
    this.buffer.height = NATIVE_H;
    this.ctx = this.buffer.getContext("2d")!;
    this.ctx.imageSmoothingEnabled = false;
  }

  render(targetCanvas: HTMLCanvasElement, rc: RenderFrameContext): void {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, NATIVE_W, NATIVE_H);

    const mapAsset = rc.assets.maps[rc.state.map];
    const camX = rc.camera.renderX;
    const camY = rc.camera.renderY;

    // 1. Ground layer (smooth 1.2s colour transition from withered -> full colour)
    const blend = Math.max(0, Math.min(1, rc.zoneColorBlend));
    if (blend < 0.999) {
      ctx.drawImage(
        mapAsset.groundWithered,
        camX,
        camY,
        NATIVE_W,
        NATIVE_H,
        0,
        0,
        NATIVE_W,
        NATIVE_H,
      );
    }
    if (blend > 0.001) {
      ctx.globalAlpha = blend;
      ctx.drawImage(mapAsset.ground, camX, camY, NATIVE_W, NATIVE_H, 0, 0, NATIVE_W, NATIVE_H);
      ctx.globalAlpha = 1;
    }

    // 2. Animated water surface overlay (Río uphill, Hub pond shimmer, Estanque mirror stars)
    this.lighting.drawWaterOverlay(
      ctx,
      rc.state.map,
      mapAsset.waterMask,
      camX,
      camY,
      rc.dt,
      rc.rioFlowScale,
    );

    // 3. Flat props (stones, sockets, bridge pieces, grass tufts, vine knots)
    for (const p of rc.scene.props) {
      if (p.sort !== "flat") continue;
      if (p.hiddenUntilBreathe && !p.revealed) continue;
      this.drawProp(ctx, rc, p, camX, camY, blend);
    }

    // 4. Huerto socket direction cues & live 2-px light beams
    if (rc.state.map === "huerto") {
      this.drawHuertoOverlay(ctx, rc, camX, camY);
    }

    // 5. Estanque shadow bridge & stretched shadow
    if (rc.state.map === "estanque") {
      this.drawEstanqueShadowBridge(ctx, rc, camX, camY);
    }

    // 6. Ground-plane VFX & Respirar reveal circle
    rc.particles.drawGroundEffects(ctx, rc.assets, camX, camY);
    if (rc.breathe.radius > 2) {
      this.drawBreatheRevealRing(ctx, rc, camX, camY);
    }

    // 7. Y-sorted billboard props + NPCs + Vera + Player
    const drawables: DrawableItem[] = [];
    for (const p of rc.scene.props) {
      if (p.sort !== "billboard") continue;
      if (p.hiddenUntilBreathe && !p.revealed) continue;
      drawables.push({
        y: p.y,
        draw: (c) => this.drawProp(c, rc, p, camX, camY, blend),
      });
    }

    for (const npc of rc.scene.npcs) {
      if (npc.hiddenUntilBreathe && !npc.revealed) continue;
      drawables.push({
        y: npc.y,
        draw: (c) => this.drawCharacter(c, rc, npc, camX, camY),
      });
    }

    if (rc.veraVisible) {
      drawables.push({
        y: rc.vera.y,
        draw: (c) =>
          this.drawCharacter(
            c,
            rc,
            {
              id: "vera",
              char: "vera",
              x: rc.vera.x,
              y: rc.vera.y,
              facing: rc.vera.facing,
              moving: rc.vera.moving,
              walkPhase: rc.vera.walkPhase,
              sitting: rc.vera.sitting,
            },
            camX,
            camY,
            rc.vera.breathing,
          ),
      });
    }

    drawables.push({
      y: rc.state.pos.y,
      draw: (c) =>
        this.drawCharacter(
          c,
          rc,
          {
            id: "player",
            char: "player",
            x: rc.state.pos.x,
            y: rc.state.pos.y,
            facing: rc.state.pos.facing,
            moving: rc.playerMoving,
            walkPhase: rc.playerWalkPhase,
            sitting: rc.playerSitting,
          },
          camX,
          camY,
          rc.breathe.active,
          rc.state.progress.sombraMerged,
        ),
    });

    drawables.sort((a, b) => a.y - b.y);
    for (const item of drawables) {
      item.draw(ctx);
    }

    // 8. Air particles, scrolling fog wisps, concentric hub fog rings, fireflies
    const fogOpacity =
      rc.state.map === "hub"
        ? Math.max(0, 1 - blend) * 0.55 + (hubFogRingsRemaining(rc.state) > 0 ? 0.25 : 0)
        : Math.max(0, 1 - blend) * 0.85;
    rc.particles.drawAirEffects(
      ctx,
      rc.assets,
      camX,
      camY,
      fogOpacity,
      rc.state.map === "hub" ? hubFogRingsRemaining(rc.state) : 0,
      rc.scene.pondCenter,
    );

    // 9. Lighting & time-of-day colour grading
    const lights: PointLight[] = [...rc.scene.lights];
    if (rc.veraVisible) {
      lights.push({
        x: rc.vera.x - 4,
        y: rc.vera.y - 16,
        radius: VERA_LANTERN_RADIUS,
        color: VERA_LANTERN_COLOR,
        pulse: 0.08,
      });
    } else if (rc.state.chapters.epilogue === "open" || rc.state.chapters.epilogue === "done") {
      lights.push({
        x: rc.state.pos.x,
        y: rc.state.pos.y - 16,
        radius: 56,
        color: VERA_LANTERN_COLOR,
        pulse: 0.08,
      });
    }
    // Subtle personal amber spark around player while breathing
    if (rc.breathe.active) {
      lights.push({
        x: rc.state.pos.x,
        y: rc.state.pos.y - 14,
        radius: 36 + rc.breathe.progress * 32,
        color: "#ffd27a",
        pulse: 0.05,
      });
    }

    const tod = computeTimeOfDay(rc.state);
    this.lighting.drawLighting(
      ctx,
      tod,
      lights,
      camX,
      camY,
      rc.time,
      rc.breathe.vignetteAlpha,
    );

    // 10. Crisp world captions (flower values, Huerto value sprouts, engraved 6th stone)
    this.drawWorldLabels(ctx, rc, camX, camY);

    // 11. Floating amber chispa interact cue + stone throw aim bar
    if (rc.activeInteractable) {
      this.drawInteractChispa(ctx, rc, rc.activeInteractable, camX, camY);
    }
    if (rc.stoneCharge > 0.01) {
      this.drawStoneChargeBar(ctx, rc.state.pos.x - camX, rc.state.pos.y - camY - 46, rc.stoneCharge);
    }

    // 12. Iris close-to-amber-dot transition
    if (rc.camera.iris > 0.005) {
      this.drawIris(ctx, rc.camera.iris);
    }

    // Blit 480x270 native buffer to display canvas (integer zoom + optional gentle emotional micro-zoom)
    const outCtx = targetCanvas.getContext("2d")!;
    outCtx.imageSmoothingEnabled = false;
    outCtx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);

    const z = rc.camera.zoom;
    if (Math.abs(z - 1) < 0.002) {
      outCtx.drawImage(this.buffer, 0, 0, targetCanvas.width, targetCanvas.height);
    } else {
      const sw = NATIVE_W / z;
      const sh = NATIVE_H / z;
      const sx = (NATIVE_W - sw) / 2;
      const sy = (NATIVE_H - sh) / 2;
      outCtx.drawImage(this.buffer, sx, sy, sw, sh, 0, 0, targetCanvas.width, targetCanvas.height);
    }
  }

  private drawProp(
    ctx: CanvasRenderingContext2D,
    rc: RenderFrameContext,
    p: PropInstance,
    camX: number,
    camY: number,
    zoneColorBlend: number,
  ): void {
    const meta = rc.assets.propsMeta[p.propId];
    if (!meta) return;

    let frameName = meta.frame;
    if (meta.frames && meta.frames.length > 0) {
      const fps = meta.fps ?? 8;
      const age = p.animAge ?? rc.time;
      const rawIdx = Math.floor(age * fps);
      const idx = meta.loop ? rawIdx % meta.frames.length : Math.min(meta.frames.length - 1, rawIdx);
      frameName = meta.frames[idx];
    }
    if (!frameName) return;

    const frame = rc.assets.propsFrames[frameName];
    if (!frame) return;

    const sx = Math.round(p.x - camX);
    const sy = Math.round(p.y - camY);
    if (sx + frame.w < -16 || sx - frame.w > NATIVE_W + 16 || sy + frame.h < -16 || sy - frame.h > NATIVE_H + 16) {
      return;
    }

    // Blob shadow unless shadow === "none"
    if (p.shadow !== "none") {
      const sw = Math.max(6, Math.round(frame.w * 0.7));
      const sh = Math.max(3, Math.round(sw * 0.35));
      ctx.fillStyle = SHADOW_BLOB_COLOR;
      ctx.beginPath();
      ctx.ellipse(sx, sy, sw / 2, sh / 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Gentle sway when wind blows or player passes closely
    let swayX = 0;
    if (p.sway > 0 && !rc.state.settings.reducedMotion) {
      const distToPlayer = Math.hypot(rc.state.pos.x - p.x, rc.state.pos.y - p.y);
      const brush = distToPlayer < 22 ? Math.sin(rc.time * 16) * 1.4 : 0;
      const breeze = Math.sin(rc.time * 2.2 + p.x * 0.05) * 0.6;
      swayX = Math.round(brush + breeze);
    }

    const source =
      zoneColorBlend < 0.45 && !p.isBloomAnim && !p.propId.includes("lit") && !p.propId.includes("bloom")
        ? rc.assets.propsWitheredCanvas
        : rc.assets.propsCanvas;

    const scaleX = p.scaleX ?? 1;
    const scaleY = p.scaleY ?? 1;
    const alpha = p.alpha ?? 1;

    ctx.save();
    ctx.globalAlpha = alpha;
    if (scaleX !== 1 || scaleY !== 1) {
      ctx.translate(sx + swayX, sy);
      ctx.scale(scaleX, scaleY);
      ctx.drawImage(source, frame.x, frame.y, frame.w, frame.h, -frame.ax, -frame.ay, frame.w, frame.h);
    } else {
      ctx.drawImage(
        source,
        frame.x,
        frame.y,
        frame.w,
        frame.h,
        sx - frame.ax + swayX,
        sy - frame.ay,
        frame.w,
        frame.h,
      );
    }
    ctx.restore();
  }

  private drawCharacter(
    ctx: CanvasRenderingContext2D,
    rc: RenderFrameContext,
    npc: NpcInstance,
    camX: number,
    camY: number,
    breathing = false,
    mergedShadow = false,
  ): void {
    const facing: Facing = npc.facing;
    let frameName = `${npc.char}_idle_${facing}`;
    if (npc.moving) {
      const walkIdx = Math.floor((npc.walkPhase ?? 0) % 6);
      frameName = `${npc.char}_walk_${facing}_${walkIdx}`;
    }
    const frame = rc.assets.charsFrames[frameName] ?? rc.assets.charsFrames[`${npc.char}_idle_S`];
    if (!frame) return;

    const sx = Math.round(npc.x - camX);
    const sy = Math.round(npc.y - camY);

    // Blob shadow (richer teal-edged shadow for player once Sombra merges in Cap. 5!)
    ctx.fillStyle = mergedShadow ? "rgba(12, 48, 60, 0.72)" : SHADOW_BLOB_COLOR;
    ctx.beginPath();
    ctx.ellipse(sx, sy, mergedShadow ? 12 : 10, mergedShadow ? 4.5 : 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (mergedShadow) {
      ctx.strokeStyle = "rgba(65, 111, 125, 0.55)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Idle 1-px breathing bob, sitting offset, or gentle breathe rise
    let offsetY = 0;
    if (npc.sitting) {
      offsetY = 3;
    } else if (breathing) {
      offsetY = Math.round(Math.sin(rc.time * 2.2) * -1.2);
    } else if (!npc.moving && !rc.state.settings.reducedMotion) {
      offsetY = Math.sin(rc.time * 2.4 + npc.x * 0.1) > 0.65 ? -1 : 0;
    }

    ctx.save();
    ctx.globalAlpha = npc.alpha ?? 1;
    ctx.drawImage(
      rc.assets.charsCanvas,
      frame.x,
      frame.y,
      frame.w,
      frame.h,
      sx - frame.ax,
      sy - frame.ay + offsetY,
      frame.w,
      frame.h,
    );

    // If Sombra is wearing the player's chosen mask, draw the tiny mask over its face!
    if (npc.maskProp) {
      const mf = rc.assets.propsFrames[npc.maskProp];
      if (mf) {
        ctx.drawImage(
          rc.assets.propsCanvas,
          mf.x,
          mf.y,
          mf.w,
          mf.h,
          sx - Math.floor(mf.w / 2),
          sy - 33 + offsetY,
          mf.w,
          mf.h,
        );
      }
    }
    ctx.restore();
  }

  private drawHuertoOverlay(
    ctx: CanvasRenderingContext2D,
    rc: RenderFrameContext,
    camX: number,
    camY: number,
  ): void {
    // Draw subtle directional stone markers next to each socket so beam direction is immediately legible
    for (const s of HUERTO_SOCKETS) {
      const p = gridCellCenter(s);
      const sx = p.x - camX;
      const sy = p.y + 4 - camY;
      const dx = s.dir === "E" ? 8 : s.dir === "W" ? -8 : 0;
      const dy = s.dir === "S" ? 6 : s.dir === "N" ? -6 : 0;
      ctx.fillStyle = "rgba(241, 225, 188, 0.55)";
      ctx.fillRect(Math.round(sx + dx - 1), Math.round(sy + dy - 1), 2, 2);
    }

    // Draw crisp 2-px #ffd27a beams with 1-px #fff2c4 core (per MANIFEST §7)
    if (rc.huertoBeams.length > 0) {
      ctx.save();
      ctx.lineCap = "square";
      for (const seg of rc.huertoBeams) {
        const a = gridCellCenter(seg.from);
        const b = gridCellCenter(seg.to);
        const ax = Math.round(a.x - camX);
        const ay = Math.round(a.y - 2 - camY);
        const bx = Math.round(b.x - camX);
        const by = Math.round(b.y - 2 - camY);

        // Outer subtle warm glow
        ctx.strokeStyle = "rgba(220, 147, 46, 0.45)";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();

        // Main 2-px beam
        ctx.strokeStyle = "#ffd27a";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();

        // 1-px bright core
        ctx.strokeStyle = "#fff2c4";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawEstanqueShadowBridge(
    ctx: CanvasRenderingContext2D,
    rc: RenderFrameContext,
    camX: number,
    camY: number,
  ): void {
    const litIdx = rc.state.progress.shadowBridgeSolved ? 2 : rc.estanqueLitSocket;
    const proj = evaluateShadowBridge(litIdx);
    if (!proj) return;

    ctx.save();
    ctx.fillStyle = proj.bridgesGap ? "rgba(17, 44, 54, 0.92)" : "rgba(14, 30, 38, 0.72)";
    ctx.beginPath();
    proj.quad.forEach((pt, idx) => {
      const x = Math.round(pt.x - camX);
      const y = Math.round(pt.y - camY);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fill();

    // Crisp rim so the shadow bridge reads unmistakably as walkable stone-shadow
    ctx.strokeStyle = proj.bridgesGap ? "rgba(107, 180, 199, 0.85)" : "rgba(65, 111, 125, 0.45)";
    ctx.lineWidth = 1;
    ctx.stroke();

    if (proj.bridgesGap) {
      // Subtle amber stepping glints along the walkable shadow bridge
      ctx.fillStyle = "rgba(247, 225, 107, 0.55)";
      for (let y = 172; y <= 228; y += 14) {
        ctx.fillRect(Math.round(239 - camX), Math.round(y - camY), 2, 2);
      }
    }
    ctx.restore();
  }

  private drawBreatheRevealRing(
    ctx: CanvasRenderingContext2D,
    rc: RenderFrameContext,
    camX: number,
    camY: number,
  ): void {
    const cx = Math.round(rc.state.pos.x - camX);
    const cy = Math.round(rc.state.pos.y - camY);
    const rx = Math.round(rc.breathe.radius);
    const ry = Math.round(rc.breathe.radius * GROUND_K);

    ctx.save();
    // Soft luminous reveal fill
    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
    grad.addColorStop(0, "rgba(223, 246, 253, 0.14)");
    grad.addColorStop(0.75, "rgba(0, 109, 147, 0.12)");
    grad.addColorStop(1, "rgba(220, 147, 46, 0.0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Crisp pixel dashed reveal perimeter
    ctx.strokeStyle = "rgba(223, 246, 253, 0.78)";
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.lineDashOffset = -rc.time * 12;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Center reveal_ring VFX sprite
    const ringIdx = Math.floor(rc.time * 10) % 6;
    const rf = rc.assets.vfxFrames[`reveal_ring_${ringIdx}`];
    if (rf) {
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.6;
      ctx.drawImage(
        rc.assets.vfxCanvas,
        rf.x,
        rf.y,
        rf.w,
        rf.h,
        cx - rf.ax,
        cy - Math.round(rf.ay * GROUND_K),
        rf.w,
        Math.round(rf.h * GROUND_K),
      );
    }
    ctx.restore();
  }

  private drawWorldLabels(
    ctx: CanvasRenderingContext2D,
    rc: RenderFrameContext,
    camX: number,
    camY: number,
  ): void {
    ctx.save();
    ctx.font = '600 8px "Pixelify Sans", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";

    for (const p of rc.scene.props) {
      if (!p.label) continue;
      if (p.hiddenUntilBreathe && !p.revealed) continue;
      const sx = Math.round(p.x - camX);
      const sy = Math.round(p.y - 22 - camY);
      if (sx < -40 || sx > NATIVE_W + 40 || sy < -10 || sy > NATIVE_H + 10) continue;

      const text = p.label;
      const tw = Math.ceil(ctx.measureText(text).width);
      ctx.fillStyle = "rgba(17, 34, 36, 0.78)";
      ctx.fillRect(Math.round(sx - tw / 2 - 3), sy - 9, tw + 6, 11);
      ctx.fillStyle = p.labelColor ?? "#f1e1bc";
      ctx.fillText(text, sx, sy);
    }
    ctx.restore();
  }

  private drawInteractChispa(
    ctx: CanvasRenderingContext2D,
    rc: RenderFrameContext,
    target: InteractableTarget,
    camX: number,
    camY: number,
  ): void {
    const bob = rc.state.settings.reducedMotion ? 0 : Math.round(Math.sin(rc.time * 5) * 2);
    const sx = Math.round(target.x - camX);
    const sy = Math.round(target.y - 36 - camY + bob);

    const frameIdx = Math.floor(rc.time * 6) % 4;
    const cf = rc.assets.vfxFrames[`chispa_${frameIdx}`];
    if (cf) {
      ctx.drawImage(
        rc.assets.vfxCanvas,
        cf.x,
        cf.y,
        cf.w,
        cf.h,
        sx - cf.ax,
        sy - cf.ay,
        cf.w,
        cf.h,
      );
    } else {
      ctx.fillStyle = BRAND_AMBER;
      ctx.fillRect(sx - 2, sy - 2, 4, 4);
    }

    // Small readable action pill
    ctx.save();
    ctx.font = '600 8px "Pixelify Sans", monospace';
    ctx.textAlign = "center";
    const text = `[E] ${target.label}`;
    const tw = Math.ceil(ctx.measureText(text).width);
    const pillX = Math.max(4, Math.min(NATIVE_W - tw - 10, Math.round(sx - tw / 2 - 4)));
    const pillY = Math.max(4, sy - 16);
    ctx.fillStyle = "rgba(17, 34, 36, 0.88)";
    ctx.fillRect(pillX, pillY, tw + 8, 12);
    ctx.strokeStyle = BRAND_AMBER;
    ctx.lineWidth = 1;
    ctx.strokeRect(pillX + 0.5, pillY + 0.5, tw + 7, 11);
    ctx.fillStyle = "#f1e1bc";
    ctx.fillText(text, pillX + Math.round((tw + 8) / 2), pillY + 9);
    ctx.restore();
  }

  private drawStoneChargeBar(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    charge: number,
  ): void {
    const w = 36;
    const h = 6;
    const x = Math.round(sx - w / 2);
    const y = Math.round(sy);
    ctx.fillStyle = "#112224";
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = BRAND_TEAL;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = BRAND_AMBER;
    ctx.fillRect(x, y, Math.round(w * charge), h);
  }

  private drawIris(ctx: CanvasRenderingContext2D, iris: number): void {
    const cx = NATIVE_W / 2;
    const cy = NATIVE_H / 2;
    const maxR = Math.hypot(cx, cy) + 12;
    const r = Math.max(0, maxR * (1 - iris));

    ctx.save();
    ctx.fillStyle = "#111c1e";
    ctx.beginPath();
    ctx.rect(0, 0, NATIVE_W, NATIVE_H);
    ctx.arc(cx, cy, r, 0, Math.PI * 2, true);
    ctx.fill("evenodd");

    if (r < 28 && r > 0.5) {
      ctx.strokeStyle = BRAND_AMBER;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    } else if (iris > 0.96) {
      ctx.fillStyle = BRAND_AMBER;
      ctx.fillRect(cx - 2, cy - 2, 4, 4);
    }
    ctx.restore();
  }
}
