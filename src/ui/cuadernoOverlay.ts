import { NOTAS } from "../../content/notas";
import { PROMPT_ORDER, PROMPTS } from "../../content/prompts";
import { RECUERDOS } from "../../content/recuerdos";
import { MAX_REFLECTION_CHARS } from "../tuning";
import type { GardenAudio } from "../audio/audio";
import { summarizeAnswer } from "../game/echo";
import { VALUE_DEFS } from "../game/state";
import type { GameState, PromptId, ReflectionAnswer } from "../game/types";
import type { GameAssets } from "../render/assets";
import { drawAtlasFrameToCanvas } from "./pixelSprite";

type CuadernoTab = "partida" | "respuestas" | "recuerdos" | "notas" | "jardin";

export class CuadernoOverlay {
  private root: HTMLElement;
  private tabsEl: HTMLElement;
  private bodyEl: HTMLElement;
  private footerEl: HTMLElement;
  private audio: GardenAudio;

  private openMode: "closed" | "browse" | "prompt" | "share" = "closed";
  private activeTab: CuadernoTab = "partida";
  private state: GameState | null = null;
  private assets: GameAssets | null = null;
  private resolvePrompt: ((ans: ReflectionAnswer) => void) | null = null;
  private resolveShare: ((picked: PromptId | "none") => void) | null = null;
  private onCloseBrowse: (() => void) | null = null;

  constructor(mount: HTMLElement, audio: GardenAudio) {
    this.audio = audio;
    this.root = document.createElement("div");
    this.root.className = "modal-backdrop hidden";
    this.root.setAttribute("role", "dialog");
    this.root.setAttribute("aria-modal", "true");
    this.root.innerHTML = `
      <div class="cuaderno-book" data-testid="cuaderno-modal">
        <div class="cuaderno-top">
          <div class="cuaderno-title-row">
            <span class="cuaderno-badge">Cuaderno</span>
            <button type="button" class="btn-icon-close" aria-label="Cerrar cuaderno" data-testid="cuaderno-close">✕</button>
          </div>
          <nav class="cuaderno-tabs" aria-label="Secciones del cuaderno"></nav>
        </div>
        <div class="cuaderno-body" data-testid="cuaderno-body"></div>
        <div class="cuaderno-footer">
          <span class="privacy-note">Nadie más lo va a leer. Lo que escribas se queda solo en este dispositivo.</span>
          <div class="cuaderno-footer-actions"></div>
        </div>
      </div>
    `;

    this.tabsEl = this.root.querySelector(".cuaderno-tabs")!;
    this.bodyEl = this.root.querySelector(".cuaderno-body")!;
    this.footerEl = this.root.querySelector(".cuaderno-footer-actions")!;

    this.root.querySelector(".btn-icon-close")!.addEventListener("click", () => {
      if (this.openMode === "browse") this.closeBrowse();
      else if (this.openMode === "share") this.finishShare("none");
      else if (this.openMode === "prompt") {
        this.finishPrompt({ skipped: true, at: new Date().toISOString() });
      }
    });

    window.addEventListener("keydown", (e) => {
      if (this.openMode === "closed") return;
      if (e.code === "Escape") {
        e.preventDefault();
        if (this.openMode === "browse") this.closeBrowse();
        else if (this.openMode === "share") this.finishShare("none");
      } else if ((e.code === "Tab" || e.code === "KeyJ") && this.openMode === "browse") {
        if (!(e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement)) {
          e.preventDefault();
          this.closeBrowse();
        }
      }
    });

    mount.appendChild(this.root);
  }

  get isOpen(): boolean {
    return this.openMode !== "closed";
  }

  openBrowse(
    state: GameState,
    assets: GameAssets,
    tab: CuadernoTab = "partida",
    onClose?: () => void,
  ): void {
    this.state = state;
    this.assets = assets;
    this.openMode = "browse";
    this.activeTab = tab;
    this.onCloseBrowse = onClose ?? null;
    this.audio.playSfx("page_turn");
    this.tabsEl.classList.remove("hidden");
    this.root.classList.remove("hidden");
    this.renderBrowse();
  }

  closeBrowse(): void {
    if (this.openMode !== "browse") return;
    this.audio.playSfx("page_turn");
    this.openMode = "closed";
    this.root.classList.add("hidden");
    const cb = this.onCloseBrowse;
    this.onCloseBrowse = null;
    cb?.();
  }

  openPrompt(promptId: PromptId, state: GameState, assets: GameAssets): Promise<ReflectionAnswer> {
    this.state = state;
    this.assets = assets;
    this.openMode = "prompt";
    this.audio.playSfx("page_turn");
    this.tabsEl.classList.add("hidden");
    this.root.classList.remove("hidden");
    this.renderPrompt(promptId);

    return new Promise((resolve) => {
      this.resolvePrompt = resolve;
    });
  }

  openSharePicker(state: GameState, assets: GameAssets): Promise<PromptId | "none"> {
    this.state = state;
    this.assets = assets;
    this.openMode = "share";
    this.audio.playSfx("page_turn");
    this.tabsEl.classList.add("hidden");
    this.root.classList.remove("hidden");
    this.renderSharePicker();

    return new Promise((resolve) => {
      this.resolveShare = resolve;
    });
  }

  private renderPrompt(promptId: PromptId): void {
    const def = PROMPTS[promptId];
    const state = this.state!;
    const existing = state.answers[promptId];

    const selectedChips = new Set<string>(existing?.chips ?? []);
    const selectedSecondaryChips = new Set<string>(existing?.secondaryChips ?? []);
    let chosenValueForR3 = state.choices.valueChosenForR3 ?? state.choices.values?.[0] ?? "";
    let exampleIdx = 0;

    this.bodyEl.innerHTML = "";
    this.footerEl.innerHTML = "";

    const wrap = document.createElement("div");
    wrap.className = "prompt-page";
    wrap.dataset.testid = `prompt-page-${promptId}`;

    const head = document.createElement("div");
    head.className = "prompt-head";
    head.innerHTML = `
      <span class="prompt-chapter">${escapeHtml(def.chapterLabel)}</span>
      <h2 class="prompt-question">${escapeHtml(def.question)}</h2>
      ${def.smallPrint ? `<p class="prompt-smallprint">${escapeHtml(def.smallPrint)}</p>` : ""}
    `;
    wrap.appendChild(head);

    let mainTextarea: HTMLTextAreaElement | null = null;
    let secondaryInput: HTMLTextAreaElement | HTMLInputElement | null = null;
    let tertiaryInput: HTMLTextAreaElement | null = null;

    if (def.mode === "valores_r3" && state.choices.values) {
      const valRow = document.createElement("div");
      valRow.className = "chip-row";
      for (const v of state.choices.values) {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = `chip-btn ${chosenValueForR3 === v ? "active" : ""}`;
        chip.textContent = v;
        chip.addEventListener("click", () => {
          chosenValueForR3 = v;
          state.choices.valueChosenForR3 = v;
          valRow.querySelectorAll(".chip-btn").forEach((b) => b.classList.toggle("active", b === chip));
          this.audio.playSfx("ui_select");
        });
        valRow.appendChild(chip);
      }
      wrap.appendChild(valRow);
    }

    if (def.chips && def.chips.length > 0) {
      const max = def.maxChips ?? 1;
      const chipRow = document.createElement("div");
      chipRow.className = "chip-row";
      for (const label of def.chips) {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = `chip-btn ${selectedChips.has(label) ? "active" : ""}`;
        chip.textContent = label;
        chip.addEventListener("click", () => {
          if (selectedChips.has(label)) {
            selectedChips.delete(label);
          } else {
            if (max === 1) selectedChips.clear();
            else if (selectedChips.size >= max) return;
            selectedChips.add(label);
          }
          chipRow.querySelectorAll<HTMLButtonElement>(".chip-btn").forEach((b) => {
            b.classList.toggle("active", selectedChips.has(b.textContent ?? ""));
          });
          this.audio.playSfx("ui_select");
        });
        chipRow.appendChild(chip);
      }
      wrap.appendChild(chipRow);
    }

    if (def.mode === "if_then") {
      const form = document.createElement("div");
      form.className = "ifthen-grid";
      form.innerHTML = `
        <label class="ifthen-field">
          <span>Cuando</span>
          <input type="text" maxlength="160" class="notebook-input" data-testid="prompt-input-when" placeholder="${escapeAttr(def.placeholder ?? "")}" value="${escapeAttr(existing?.text ?? "")}" />
        </label>
        <label class="ifthen-field">
          <span>voy a</span>
          <input type="text" maxlength="160" class="notebook-input" data-testid="prompt-input-then" placeholder="${escapeAttr(def.secondaryPlaceholder ?? "")}" value="${escapeAttr(existing?.secondaryText ?? "")}" />
        </label>
      `;
      mainTextarea = form.querySelector('[data-testid="prompt-input-when"]') as unknown as HTMLTextAreaElement;
      secondaryInput = form.querySelector('[data-testid="prompt-input-then"]') as HTMLInputElement;
      wrap.appendChild(form);

      if (def.rotatingExamples && def.rotatingExamples.length > 0) {
        const exBox = document.createElement("div");
        exBox.className = "example-rotator";
        const exText = document.createElement("span");
        exText.textContent = `Ejemplo: ${def.rotatingExamples[0]}`;
        const nextExBtn = document.createElement("button");
        nextExBtn.type = "button";
        nextExBtn.className = "btn-link";
        nextExBtn.textContent = "Ver otro ejemplo";
        nextExBtn.addEventListener("click", () => {
          exampleIdx = (exampleIdx + 1) % def.rotatingExamples!.length;
          exText.textContent = `Ejemplo: ${def.rotatingExamples![exampleIdx]}`;
        });
        exBox.append(exText, nextExBtn);
        wrap.appendChild(exBox);
      }
    } else if (def.allowFreeText) {
      const ta = document.createElement("textarea");
      ta.className = "notebook-textarea";
      ta.maxLength = MAX_REFLECTION_CHARS;
      ta.rows = 3;
      ta.placeholder = def.placeholder ?? "Escribe aquí si te apetece...";
      ta.value = existing?.text ?? "";
      ta.dataset.testid = "prompt-textarea";
      mainTextarea = ta;
      wrap.appendChild(ta);
    }

    if (def.secondaryQuestion) {
      const subHead = document.createElement("h3");
      subHead.className = "prompt-subquestion";
      subHead.textContent = def.secondaryQuestion;
      wrap.appendChild(subHead);

      if (def.secondaryChips && def.secondaryChips.length > 0) {
        const sRow = document.createElement("div");
        sRow.className = "chip-row";
        for (const label of def.secondaryChips) {
          const chip = document.createElement("button");
          chip.type = "button";
          chip.className = `chip-btn ${selectedSecondaryChips.has(label) ? "active" : ""}`;
          chip.textContent = label;
          chip.addEventListener("click", () => {
            if (selectedSecondaryChips.has(label)) selectedSecondaryChips.delete(label);
            else {
              selectedSecondaryChips.clear();
              selectedSecondaryChips.add(label);
            }
            sRow.querySelectorAll<HTMLButtonElement>(".chip-btn").forEach((b) => {
              b.classList.toggle("active", selectedSecondaryChips.has(b.textContent ?? ""));
            });
            this.audio.playSfx("ui_select");
          });
          sRow.appendChild(chip);
        }
        wrap.appendChild(sRow);
      }

      if (def.mode !== "if_then") {
        const ta2 = document.createElement("textarea");
        ta2.className = "notebook-textarea small";
        ta2.maxLength = 220;
        ta2.rows = 2;
        ta2.placeholder = def.secondaryPlaceholder ?? "";
        ta2.value = existing?.secondaryText ?? "";
        ta2.dataset.testid = "prompt-secondary-textarea";
        secondaryInput = ta2;
        wrap.appendChild(ta2);
      }
    }

    if (def.tertiaryQuestion) {
      const tHead = document.createElement("h3");
      tHead.className = "prompt-subquestion";
      tHead.textContent = def.tertiaryQuestion;
      wrap.appendChild(tHead);

      const ta3 = document.createElement("textarea");
      ta3.className = "notebook-textarea small";
      ta3.maxLength = 220;
      ta3.rows = 2;
      ta3.placeholder = def.tertiaryPlaceholder ?? "";
      ta3.value = existing?.tertiaryText ?? "";
      ta3.dataset.testid = "prompt-tertiary-textarea";
      tertiaryInput = ta3;
      wrap.appendChild(ta3);
    }

    this.bodyEl.appendChild(wrap);

    const skipBtn = document.createElement("button");
    skipBtn.type = "button";
    skipBtn.className = "btn-link";
    skipBtn.textContent = "Prefiero guardármelo";
    skipBtn.dataset.testid = "prompt-skip";
    skipBtn.addEventListener("click", () => {
      this.audio.playSfx("page_turn");
      this.finishPrompt({ skipped: true, at: new Date().toISOString() });
    });

    const saveBtn = document.createElement("button");
    saveBtn.type = "button";
    saveBtn.className = "btn-primary";
    saveBtn.textContent = "Guardar en el cuaderno";
    saveBtn.dataset.testid = "prompt-save";
    saveBtn.addEventListener("click", () => {
      const text = mainTextarea?.value.trim() || undefined;
      const secondaryText = secondaryInput?.value.trim() || undefined;
      const tertiaryText = tertiaryInput?.value.trim() || undefined;
      const chips = selectedChips.size > 0 ? [...selectedChips] : undefined;
      const secondaryChips =
        selectedSecondaryChips.size > 0 ? [...selectedSecondaryChips] : undefined;

      const empty = !text && !secondaryText && !tertiaryText && !chips && !secondaryChips;
      const answer: ReflectionAnswer = {
        text,
        chips,
        secondaryText,
        secondaryChips,
        tertiaryText,
        skipped: empty,
        at: new Date().toISOString(),
      };

      this.audio.playSfx("ink_save");
      saveBtn.disabled = true;
      saveBtn.textContent = "Guardado…";
      wrap.classList.add("ink-drying");
      window.setTimeout(() => this.finishPrompt(answer), 360);
    });

    this.footerEl.append(skipBtn, saveBtn);
    if (mainTextarea) window.setTimeout(() => mainTextarea?.focus(), 40);
  }

  private finishPrompt(ans: ReflectionAnswer): void {
    this.openMode = "closed";
    this.root.classList.add("hidden");
    const done = this.resolvePrompt;
    this.resolvePrompt = null;
    done?.(ans);
  }

  private renderSharePicker(): void {
    const state = this.state!;
    this.bodyEl.innerHTML = "";
    this.footerEl.innerHTML = "";

    const wrap = document.createElement("div");
    wrap.className = "share-picker";
    wrap.innerHTML = `
      <span class="prompt-chapter">La hoguera · Compartir si quieres</span>
      <h2 class="prompt-question">Si quieres, puedes leer algo de tu cuaderno en voz alta.</h2>
      <p class="prompt-smallprint">El grupo solo escuchará lo que tú elijas leer ahora. También puedes no leer nada.</p>
    `;

    const list = document.createElement("div");
    list.className = "share-list";
    let count = 0;
    for (const pid of PROMPT_ORDER) {
      const ans = state.answers[pid];
      const summary = summarizeAnswer(ans);
      if (!summary) continue;
      count++;
      const card = document.createElement("button");
      card.type = "button";
      card.className = "share-item";
      card.dataset.testid = `share-item-${pid}`;
      card.innerHTML = `
        <strong>${escapeHtml(PROMPTS[pid].title)}</strong>
        <span>«${escapeHtml(summary)}»</span>
      `;
      card.addEventListener("click", () => {
        this.audio.playSfx("chispa");
        this.finishShare(pid);
      });
      list.appendChild(card);
    }

    if (count === 0) {
      const empty = document.createElement("p");
      empty.className = "muted-copy";
      empty.textContent = "Esta noche preferiste guardarte tus respuestas por dentro, y está igual de bien.";
      list.appendChild(empty);
    }

    wrap.appendChild(list);
    this.bodyEl.appendChild(wrap);

    const noneBtn = document.createElement("button");
    noneBtn.type = "button";
    noneBtn.className = "btn-secondary";
    noneBtn.dataset.testid = "share-none";
    noneBtn.textContent = "Prefiero no leer nada hoy";
    noneBtn.addEventListener("click", () => {
      this.audio.playSfx("page_turn");
      this.finishShare("none");
    });
    this.footerEl.appendChild(noneBtn);
  }

  private finishShare(picked: PromptId | "none"): void {
    this.openMode = "closed";
    this.root.classList.add("hidden");
    const done = this.resolveShare;
    this.resolveShare = null;
    done?.(picked);
  }

  private renderBrowse(): void {
    const state = this.state!;
    const assets = this.assets!;

    const tabs: Array<{ id: CuadernoTab; label: string }> = [
      { id: "partida", label: "Punto de partida" },
      { id: "respuestas", label: "Mis respuestas" },
      { id: "recuerdos", label: `Recuerdos (${state.found.recuerdos.length})` },
      { id: "notas", label: `Notas (${state.found.notas.length}/7)` },
      { id: "jardin", label: "Mi jardín" },
    ];

    this.tabsEl.innerHTML = "";
    for (const t of tabs) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `tab-btn ${this.activeTab === t.id ? "active" : ""}`;
      btn.textContent = t.label;
      btn.addEventListener("click", () => {
        this.activeTab = t.id;
        this.audio.playSfx("page_turn");
        this.renderBrowse();
      });
      this.tabsEl.appendChild(btn);
    }

    this.bodyEl.innerHTML = "";
    this.footerEl.innerHTML = "";

    if (this.activeTab === "partida") {
      const r0 = summarizeAnswer(state.answers.r0_partida);
      const html = `
        <div class="notebook-section">
          <h3>Cuaderno de ${escapeHtml(state.name)}</h3>
          <p class="notebook-quote">${r0 ? `«${escapeHtml(r0)}»` : "Todavía sin palabras en la primera página."}</p>
          <div class="notebook-facts">
            <div><span>Máscara dejada en el teatro:</span> <strong>${escapeHtml(state.choices.maskLabel ?? "Aún por descubrir")}</strong></div>
            <div><span>Tus tres luces del huerto:</span> <strong>${state.choices.values ? escapeHtml(state.choices.values.join(" · ")) : "Aún por elegir"}</strong></div>
          </div>
        </div>
      `;
      this.bodyEl.innerHTML = html;
    } else if (this.activeTab === "respuestas") {
      const list = document.createElement("div");
      list.className = "notebook-answers-list";
      let any = false;
      for (const pid of PROMPT_ORDER) {
        const ans = state.answers[pid];
        if (!ans) continue;
        any = true;
        const card = document.createElement("div");
        card.className = "answer-card";
        const parts: string[] = [];
        if (ans.skipped) {
          parts.push("<em>Te la guardaste para ti.</em>");
        } else {
          if (ans.chips?.length) parts.push(`<strong>${escapeHtml(ans.chips.join(", "))}</strong>`);
          if (ans.text) parts.push(`«${escapeHtml(ans.text)}»`);
          if (ans.secondaryChips?.length) parts.push(`Necesidad: <strong>${escapeHtml(ans.secondaryChips.join(", "))}</strong>`);
          if (ans.secondaryText) parts.push(`«${escapeHtml(ans.secondaryText)}»`);
          if (ans.tertiaryText) parts.push(`En tus manos: «${escapeHtml(ans.tertiaryText)}»`);
        }
        card.innerHTML = `
          <div class="answer-card-head">${escapeHtml(PROMPTS[pid].chapterLabel)} · ${escapeHtml(PROMPTS[pid].title)}</div>
          <div class="answer-card-q">${escapeHtml(PROMPTS[pid].question)}</div>
          <div class="answer-card-body">${parts.join("<br />")}</div>
        `;
        list.appendChild(card);
      }
      if (!any) {
        list.innerHTML = `<p class="muted-copy">Las páginas irán llenándose a tu ritmo durante la noche.</p>`;
      }
      this.bodyEl.appendChild(list);
    } else if (this.activeTab === "recuerdos") {
      const list = document.createElement("div");
      list.className = "recuerdos-gallery";
      if (state.found.recuerdos.length === 0) {
        list.innerHTML = `<p class="muted-copy">Respira (mantén Espacio) cerca de lo que se esconde para encontrar recuerdos.</p>`;
      } else {
        for (const rid of state.found.recuerdos) {
          const def = RECUERDOS[rid];
          if (!def) continue;
          const item = document.createElement("div");
          item.className = "recuerdo-gallery-item";
          item.innerHTML = `
            <h4>${escapeHtml(def.title)}</h4>
            <img src="${def.stripSrc}" class="pixel-img" alt="${escapeAttr(def.title)}" />
            <p>${escapeHtml(def.caption)}</p>
            ${def.back ? `<p class="recuerdo-reframe">Otra cara: ${escapeHtml(def.back)}</p>` : ""}
          `;
          list.appendChild(item);
        }
      }
      this.bodyEl.appendChild(list);
    } else if (this.activeTab === "notas") {
      const list = document.createElement("div");
      list.className = "notas-list";
      for (const n of NOTAS) {
        const found = state.found.notas.includes(n.id);
        const card = document.createElement("div");
        card.className = `nota-card ${found ? "found" : "missing"}`;
        card.innerHTML = found
          ? `<span class="nota-num">Nota ${n.id}</span><p>${escapeHtml(n.text)}</p>`
          : `<span class="nota-num">Nota ${n.id}</span><p class="muted-copy">Escondida en el jardín (${escapeHtml(n.locationHint)}). Mantén Espacio para respirar cerca.</p>`;
        list.appendChild(card);
      }
      this.bodyEl.appendChild(list);
    } else {
      const grid = document.createElement("div");
      grid.className = "jardin-beds-grid";
      for (const v of VALUE_DEFS) {
        const stage = state.beds[v.id];
        const card = document.createElement("div");
        card.className = `jardin-bed-card ${stage >= 2 ? "bloomed" : ""}`;
        const c = document.createElement("canvas");
        c.className = "pixel-canvas";
        const frameKey =
          stage >= 2
            ? `${v.flowerId}_bloom`
            : stage === 1
              ? `${v.flowerId}_bud`
              : "sprout_dormant";
        const frame = assets.propsFrames[frameKey];
        if (frame) drawAtlasFrameToCanvas(c, assets.propsCanvas, frame, 2);
        const info = document.createElement("div");
        info.innerHTML = `
          <strong>${stage >= 2 ? escapeHtml(v.label) : "Parterre dormido"}</strong>
          <span>${stage >= 2 ? escapeHtml(v.flowerName) : "Aún esperando su momento"}</span>
        `;
        card.append(c, info);
        grid.appendChild(card);
      }
      const note = document.createElement("p");
      note.className = "support-note-box";
      note.innerHTML =
        "Esto es un juego, no una terapia. Si algo de lo que remueve pesa demasiado, habla con tu acompañante o con alguien de confianza. En España, si estás pasando por un momento muy difícil, puedes llamar al <strong>024</strong>.";
      this.bodyEl.append(grid, note);
    }

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "btn-primary";
    closeBtn.textContent = "Volver al jardín";
    closeBtn.addEventListener("click", () => this.closeBrowse());
    this.footerEl.appendChild(closeBtn);
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeAttr(text: string): string {
  return escapeHtml(text).replace(/'/g, "&#39;");
}
