import { loadAllAssets } from "./render/assets";
import { drawAtlasFrameToCanvas } from "./ui/pixelSprite";

async function renderPreview(): Promise<void> {
  const root = document.getElementById("preview-root");
  if (!root) return;

  const assets = await loadAllAssets();
  root.innerHTML = "";

  const addSection = (title: string) => {
    const h = document.createElement("h2");
    h.textContent = title;
    const g = document.createElement("div");
    g.className = "grid";
    root.append(h, g);
    return g;
  };

  // Maps
  const mapGrid = addSection("Mapas (6)");
  for (const [id, m] of Object.entries(assets.maps)) {
    const card = document.createElement("div");
    card.className = "card";
    const c = document.createElement("canvas");
    c.width = Math.round(m.ground.width / 2);
    c.height = Math.round(m.ground.height / 2);
    const ctx = c.getContext("2d")!;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(m.ground, 0, 0, c.width, c.height);
    const name = document.createElement("span");
    name.className = "name";
    name.textContent = `${id} (${m.meta.world.w}×${m.meta.world.h})`;
    card.append(c, name);
    mapGrid.appendChild(card);
  }

  // Characters (idle S comparison showing Vera taller and Leo shorter!)
  const charGrid = addSection("Personajes (idle S — Vera más alta, Leo más bajo)");
  for (const name of ["player", "vera", "dani", "joel", "ainhoa", "maru", "leo", "sombra"]) {
    const f = assets.charsFrames[`${name}_idle_S`];
    if (!f) continue;
    const card = document.createElement("div");
    card.className = "card";
    const c = document.createElement("canvas");
    drawAtlasFrameToCanvas(c, assets.charsCanvas, f, 2);
    const lbl = document.createElement("span");
    lbl.className = "name";
    lbl.textContent = `${name}_idle_S`;
    card.append(c, lbl);
    charGrid.appendChild(card);
  }

  // Portraits
  const portGrid = addSection("Retratos (64×64, Sombra con luz de borde)");
  for (const [k, f] of Object.entries(assets.portraitsFrames)) {
    if (!k.endsWith("_face")) continue;
    const card = document.createElement("div");
    card.className = "card";
    const c = document.createElement("canvas");
    drawAtlasFrameToCanvas(c, assets.portraitsCanvas, f, 1);
    const lbl = document.createElement("span");
    lbl.className = "name";
    lbl.textContent = k;
    card.append(c, lbl);
    portGrid.appendChild(card);
  }

  // Props (including swapped violet Flor de sombra!)
  const propGrid = addSection("Objetos y flores (Flor de sombra en violeta + oro)");
  for (const [k, f] of Object.entries(assets.propsFrames)) {
    const card = document.createElement("div");
    card.className = "card";
    const c = document.createElement("canvas");
    drawAtlasFrameToCanvas(c, assets.propsCanvas, f, 2);
    const lbl = document.createElement("span");
    lbl.className = "name";
    lbl.textContent = k;
    card.append(c, lbl);
    propGrid.appendChild(card);
  }

  // UI
  const uiGrid = addSection("Interfaz y fichas de nudos");
  for (const [k, f] of Object.entries(assets.uiFrames)) {
    const card = document.createElement("div");
    card.className = "card";
    const c = document.createElement("canvas");
    drawAtlasFrameToCanvas(c, assets.uiCanvas, f, 1);
    const lbl = document.createElement("span");
    lbl.className = "name";
    lbl.textContent = k;
    card.append(c, lbl);
    uiGrid.appendChild(card);
  }
}

void renderPreview();
