import "@fontsource/figtree/400.css";
import "@fontsource/figtree/600.css";
import "@fontsource/figtree/700.css";
import "@fontsource/pixelify-sans/400.css";
import "@fontsource/pixelify-sans/600.css";
import "@fontsource/pixelify-sans/700.css";
import "./style.css";

import { GameController } from "./engine/gameController";
import { loadAllAssets } from "./render/assets";

async function boot(): Promise<void> {
  const app = document.getElementById("app");
  if (!app) return;

  app.innerHTML = `
    <div class="boot-screen" role="status" aria-live="polite">
      <div class="boot-card">
        <p class="boot-title">El Jardín de Akademo</p>
        <div class="boot-bar"><div class="boot-fill" id="boot-fill"></div></div>
        <p class="boot-sub">Abriendo la verja…</p>
      </div>
    </div>
  `;

  const fill = document.getElementById("boot-fill");

  try {
    const assets = await loadAllAssets((ratio) => {
      if (fill) fill.style.width = `${Math.round(ratio * 100)}%`;
    });
    new GameController(app, assets);
  } catch (err) {
    app.innerHTML = `
      <div class="boot-screen">
        <div class="boot-card">
          <p class="boot-title">No se pudo cargar el jardín</p>
          <p class="boot-sub">${err instanceof Error ? err.message : String(err)}</p>
        </div>
      </div>
    `;
  }
}

void boot();
