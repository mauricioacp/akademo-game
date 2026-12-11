import { HINT_TIME_S, SOLVE_TOGETHER_TIME_S } from "../tuning";
import type { GardenAudio } from "../audio/audio";
import {
  evaluateKnot,
  rotateKnotCell,
  solveKnot,
  type KnotDef,
  type VineTileKind,
} from "../puzzles/knots";
import type { GameAssets } from "../render/assets";

const VINE_FRAME: Record<VineTileKind, string> = {
  empty: "vine_empty",
  straight: "vine_straight",
  corner: "vine_corner",
  tee: "vine_tee",
  cross: "vine_cross",
  end: "vine_end",
};

// Visual sprite base orientation offset in ui.png so sprite matches BASE_MASK (straight=E+W, corner=N+E, tee=N+E+W, end=E)
const SPRITE_ROT_OFFSET: Record<VineTileKind, number> = {
  empty: 0,
  straight: 0,
  corner: 2, // ui.png vine_corner is drawn W+S -> +180deg = N+E
  tee: 2, // ui.png vine_tee is drawn W+E+S -> +180deg = N+E+W
  cross: 0,
  end: 2, // ui.png vine_end enters from W -> +180deg = E
};

export interface KnotResult {
  solved: boolean;
  solvedTogether: boolean;
}

export class KnotOverlay {
  private root: HTMLElement;
  private titleEl: HTMLElement;
  private canvas: HTMLCanvasElement;
  private nodesEl: HTMLElement;
  private hintEl: HTMLElement;
  private solveTogetherBtn: HTMLButtonElement;
  private cancelBtn: HTMLButtonElement;

  private audio: GardenAudio;
  private assets: GameAssets | null = null;
  private knot: KnotDef | null = null;
  private focusIdx = 0;
  private elapsed = 0;
  private timerId: number | null = null;
  private resolveFn: ((res: KnotResult) => void) | null = null;
  private onNodeBReached: (() => Promise<string | null>) | null = null;
  private nodeBTriggered = false;

  constructor(mount: HTMLElement, audio: GardenAudio) {
    this.audio = audio;
    this.root = document.createElement("div");
    this.root.className = "modal-backdrop hidden";
    this.root.setAttribute("role", "dialog");
    this.root.setAttribute("aria-modal", "true");
    this.root.innerHTML = `
      <div class="knot-panel" data-testid="knot-modal">
        <div class="knot-head">
          <span class="badge-teal">Desenredar la zarza</span>
          <h2 class="knot-title"></h2>
          <p class="muted-copy">Haz clic en cada pieza (o usa flechas + Enter) para girar la rama desde la <strong>Semilla</strong> hasta la <strong>Raíz</strong> pasando por los tres nudos.</p>
        </div>
        <div class="knot-body">
          <div class="knot-board-wrap">
            <span class="knot-port knot-port-left">Semilla →</span>
            <canvas class="knot-canvas pixel-canvas" width="288" height="288" tabindex="0" data-testid="knot-canvas"></canvas>
            <span class="knot-port knot-port-right">→ Raíz</span>
          </div>
          <div class="knot-nodes" data-testid="knot-nodes"></div>
        </div>
        <p class="knot-hint hidden" data-testid="knot-hint"></p>
        <div class="modal-actions">
          <button type="button" class="btn-secondary" data-testid="knot-cancel">Salir un momento</button>
          <button type="button" class="btn-secondary hidden" data-testid="knot-solve-together">Resolver juntos con Vera</button>
        </div>
      </div>
    `;

    this.titleEl = this.root.querySelector(".knot-title")!;
    this.canvas = this.root.querySelector(".knot-canvas")!;
    this.nodesEl = this.root.querySelector(".knot-nodes")!;
    this.hintEl = this.root.querySelector(".knot-hint")!;
    this.solveTogetherBtn = this.root.querySelector('[data-testid="knot-solve-together"]')!;
    this.cancelBtn = this.root.querySelector('[data-testid="knot-cancel"]')!;

    this.canvas.addEventListener("click", (e) => {
      if (!this.knot) return;
      const rect = this.canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 4;
      const y = ((e.clientY - rect.top) / rect.height) * 4;
      const c = Math.max(0, Math.min(3, Math.floor(x)));
      const r = Math.max(0, Math.min(3, Math.floor(y)));
      this.focusIdx = r * 4 + c;
      void this.rotateFocused();
    });

    this.canvas.addEventListener("keydown", (e) => {
      if (!this.knot) return;
      const r = Math.floor(this.focusIdx / 4);
      const c = this.focusIdx % 4;
      if (e.code === "ArrowRight" || e.code === "KeyD") {
        e.preventDefault();
        this.focusIdx = r * 4 + ((c + 1) % 4);
        this.draw();
      } else if (e.code === "ArrowLeft" || e.code === "KeyA") {
        e.preventDefault();
        this.focusIdx = r * 4 + ((c + 3) % 4);
        this.draw();
      } else if (e.code === "ArrowDown" || e.code === "KeyS") {
        e.preventDefault();
        this.focusIdx = ((r + 1) % 4) * 4 + c;
        this.draw();
      } else if (e.code === "ArrowUp" || e.code === "KeyW") {
        e.preventDefault();
        this.focusIdx = ((r + 3) % 4) * 4 + c;
        this.draw();
      } else if (e.code === "Enter" || e.code === "Space" || e.code === "KeyE") {
        e.preventDefault();
        void this.rotateFocused();
      } else if (e.code === "Escape") {
        e.preventDefault();
        this.close({ solved: false, solvedTogether: false });
      }
    });

    this.cancelBtn.addEventListener("click", () => {
      this.close({ solved: false, solvedTogether: false });
    });

    this.solveTogetherBtn.addEventListener("click", () => {
      if (!this.knot) return;
      this.knot = solveKnot(this.knot);
      this.audio.playSfx("knot_untie");
      this.draw();
      window.setTimeout(() => this.close({ solved: true, solvedTogether: true }), 550);
    });

    mount.appendChild(this.root);
  }

  get isOpen(): boolean {
    return this.resolveFn !== null;
  }

  open(
    knot: KnotDef,
    assets: GameAssets,
    options?: { onNodeBReached?: () => Promise<string | null> },
  ): Promise<KnotResult> {
    this.knot = knot;
    this.assets = assets;
    this.focusIdx = knot.entryRow * 4;
    this.elapsed = 0;
    this.nodeBTriggered = false;
    this.onNodeBReached = options?.onNodeBReached ?? null;

    this.titleEl.textContent = knot.title;
    this.hintEl.classList.add("hidden");
    this.solveTogetherBtn.classList.add("hidden");
    this.root.classList.remove("hidden");
    this.draw();
    this.canvas.focus();

    if (this.timerId !== null) window.clearInterval(this.timerId);
    this.timerId = window.setInterval(() => {
      this.elapsed += 1;
      if (this.elapsed === HINT_TIME_S) {
        this.hintEl.textContent =
          "Vera: «¿Y si empiezas siguiendo la rama desde la Semilla en el borde izquierdo?»";
        this.hintEl.classList.remove("hidden");
      }
      if (this.elapsed >= SOLVE_TOGETHER_TIME_S) {
        this.hintEl.textContent = "Vera: «¿Lo dejamos así juntos? El jardín no examina.»";
        this.hintEl.classList.remove("hidden");
        this.solveTogetherBtn.classList.remove("hidden");
      }
    }, 1000);

    return new Promise((resolve) => {
      this.resolveFn = resolve;
    });
  }

  solveInstantly(): void {
    if (!this.knot || !this.resolveFn) return;
    this.knot = solveKnot(this.knot);
    this.draw();
    this.close({ solved: true, solvedTogether: false });
  }

  private async rotateFocused(): Promise<void> {
    if (!this.knot) return;
    const prev = this.knot;
    this.knot = rotateKnotCell(this.knot, this.focusIdx);
    if (this.knot === prev) return;

    this.audio.playSfx("vine_click");
    const evalRes = evaluateKnot(this.knot);
    this.draw();

    if (evalRes.visitedNodes.b && !this.nodeBTriggered && this.onNodeBReached) {
      this.nodeBTriggered = true;
      const picked = await this.onNodeBReached();
      if (picked && this.knot) {
        this.knot = {
          ...this.knot,
          nodeLabels: { ...this.knot.nodeLabels, b: picked },
        };
        this.draw();
      }
    }

    if (evalRes.solved) {
      this.audio.playSfx("knot_untie");
      window.setTimeout(() => this.close({ solved: true, solvedTogether: false }), 450);
    }
  }

  private draw(): void {
    if (!this.knot || !this.assets) return;
    const ctx = this.canvas.getContext("2d")!;
    ctx.imageSmoothingEnabled = false;
    const evalRes = evaluateKnot(this.knot);

    const cellPx = 72; // 24 * 3 crisp integer scale!
    ctx.fillStyle = "#262320";
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // Draw entry & exit markers
    ctx.fillStyle = "#dc932e";
    ctx.fillRect(0, this.knot.entryRow * cellPx + 26, 6, 20);
    ctx.fillStyle = evalRes.reachesRoot ? "#8a923f" : "#6a6b61";
    ctx.fillRect(this.canvas.width - 6, this.knot.exitRow * cellPx + 26, 6, 20);

    this.knot.cells.forEach((cell, idx) => {
      const r = Math.floor(idx / 4);
      const c = idx % 4;
      const x = c * cellPx;
      const y = r * cellPx;
      const isConn = evalRes.connected.has(idx);

      const frame = this.assets!.uiFrames[VINE_FRAME[cell.kind]];
      if (frame) {
        ctx.save();
        ctx.translate(x + cellPx / 2, y + cellPx / 2);
        const angle = ((cell.rot + SPRITE_ROT_OFFSET[cell.kind]) % 4) * (Math.PI / 2);
        ctx.rotate(angle);
        ctx.drawImage(
          this.assets!.uiCanvas,
          frame.x,
          frame.y,
          frame.w,
          frame.h,
          -cellPx / 2,
          -cellPx / 2,
          cellPx,
          cellPx,
        );
        ctx.restore();
      }

      if (isConn) {
        ctx.fillStyle = "rgba(220, 147, 46, 0.22)";
        ctx.fillRect(x + 2, y + 2, cellPx - 4, cellPx - 4);
      }

      if (cell.node) {
        const nf = this.assets!.uiFrames[`node_${cell.node}`];
        if (nf) {
          const nw = nf.w * 2;
          const nh = nf.h * 2;
          ctx.drawImage(
            this.assets!.uiCanvas,
            nf.x,
            nf.y,
            nf.w,
            nf.h,
            x + (cellPx - nw) / 2,
            y + (cellPx - nh) / 2,
            nw,
            nh,
          );
        }
        if (evalRes.visitedNodes[cell.node]) {
          ctx.strokeStyle = "#f7e16b";
          ctx.lineWidth = 3;
          ctx.strokeRect(x + 12, y + 12, cellPx - 24, cellPx - 24);
        }
      }

      // Grid lines & focus highlight
      ctx.strokeStyle = idx === this.focusIdx ? "#f7e16b" : "rgba(17, 34, 36, 0.65)";
      ctx.lineWidth = idx === this.focusIdx ? 3 : 1;
      ctx.strokeRect(x + 1.5, y + 1.5, cellPx - 3, cellPx - 3);
    });

    // Render 3 Rosenberg NVC node badges
    const entries: Array<{ key: "a" | "b" | "c"; heading: string; text: string; lit: boolean }> = [
      {
        key: "a",
        heading: "1 · Lo que pasó",
        text: this.knot.nodeLabels.a,
        lit: evalRes.visitedNodes.a,
      },
      {
        key: "b",
        heading: "2 · Lo que sentí",
        text: this.knot.nodeLabels.b,
        lit: evalRes.visitedNodes.b,
      },
      {
        key: "c",
        heading: "3 · Lo que necesitaba",
        text: this.knot.nodeLabels.c,
        lit: evalRes.visitedNodes.c,
      },
    ];

    this.nodesEl.innerHTML = entries
      .map(
        (item) => `
        <div class="knot-node-card ${item.lit ? "lit" : ""}">
          <div class="knot-node-heading">${item.heading}</div>
          <div class="knot-node-text">${item.text}</div>
        </div>
      `,
      )
      .join("");
  }

  private close(res: KnotResult): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    this.root.classList.add("hidden");
    const done = this.resolveFn;
    this.resolveFn = null;
    this.knot = null;
    done?.(res);
  }
}
