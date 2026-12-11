import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";

const PORT = 4173;
const RAW_BASE = process.env.VITE_BASE ?? "/akademo-game/";
const BASE_PATH = (RAW_BASE.startsWith("/") ? RAW_BASE : `/${RAW_BASE}`).replace(/\/?$/, "/");
const ORIGIN = `http://127.0.0.1:${PORT}`;
const BASE_URL = `${ORIGIN}${BASE_PATH}`;
const OUT_DIR =
  process.env.SCREENSHOT_DIR ||
  (fs.existsSync("/opt/cursor/artifacts")
    ? "/opt/cursor/artifacts"
    : path.resolve("tmp/playthrough-screenshots"));

function resolveChromePath() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  try {
    const bundled = chromium.executablePath();
    if (bundled && fs.existsSync(bundled)) return bundled;
  } catch {
    // Fall back to system Chromium/Chrome binary
  }
  return [
    "/usr/local/bin/google-chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].find((p) => fs.existsSync(p));
}

const CHROME_PATH = resolveChromePath();

fs.mkdirSync(OUT_DIR, { recursive: true });

function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await wait(250);
  }
  throw new Error(`Preview server did not start at ${url}`);
}

async function shot(page, name) {
  const file = path.join(OUT_DIR, name);
  await page.screenshot({ path: file });
  console.log(`  [shot] ${file}`);
}

/**
 * Advance dialogue, picking specified choice index when choices appear,
 * and handling embedded prompts/modals via optional callbacks.
 */
async function drainDialogue(page, { choiceIndex = 0, onModal } = {}) {
  for (let guard = 0; guard < 120; guard++) {
    await wait(60);

    // Check if any modal opened mid-dialogue
    if (onModal) {
      const handled = await onModal();
      if (handled) continue;
    }

    const dlgVisible = await page.locator(".dlg-overlay:not(.hidden)").isVisible();
    if (!dlgVisible) return;

    const choiceBtn = page.locator(`[data-testid="dialogue-choice-${choiceIndex}"]`);
    if (await choiceBtn.isVisible()) {
      await choiceBtn.click();
      await wait(80);
      continue;
    }

    const fallbackChoice = page.locator('[data-testid="dialogue-choice-0"]');
    if (await fallbackChoice.isVisible()) {
      await fallbackChoice.click();
      await wait(80);
      continue;
    }

    await page.locator('[data-testid="dialogue-box"]').click();
    await wait(70);
  }
  throw new Error("Dialogue did not finish within 120 steps");
}

async function fillPromptIfOpen(page, { text, secondaryText, tertiaryText, chipText, screenshot } = {}) {
  const modal = page.locator('[data-testid="cuaderno-modal"]');
  if (!(await modal.isVisible())) return false;

  if (screenshot) await shot(page, screenshot);

  if (chipText) {
    const chip = modal.locator(".chip-btn", { hasText: chipText }).first();
    if (await chip.isVisible()) await chip.click();
  }
  const ta = modal.locator('[data-testid="prompt-textarea"]');
  if (text && (await ta.isVisible())) {
    await ta.fill(text);
  }
  const whenIn = modal.locator('[data-testid="prompt-input-when"]');
  if (text && (await whenIn.isVisible())) {
    await whenIn.fill(text);
  }
  const thenIn = modal.locator('[data-testid="prompt-input-then"]');
  if (secondaryText && (await thenIn.isVisible())) {
    await thenIn.fill(secondaryText);
  }
  const ta2 = modal.locator('[data-testid="prompt-secondary-textarea"]');
  if (secondaryText && (await ta2.isVisible())) {
    await ta2.fill(secondaryText);
  }
  const ta3 = modal.locator('[data-testid="prompt-tertiary-textarea"]');
  if (tertiaryText && (await ta3.isVisible())) {
    await ta3.fill(tertiaryText);
  }

  const saveBtn = modal.locator('[data-testid="prompt-save"]');
  if (await saveBtn.isVisible()) {
    await saveBtn.click();
    await wait(450);
    return true;
  }
  return false;
}

async function closeRecuerdoIfOpen(page, screenshot) {
  const modal = page.locator('[data-testid="recuerdo-modal"]');
  if (!(await modal.isVisible())) return false;
  if (screenshot) await shot(page, screenshot);
  await modal.locator('[data-testid="recuerdo-close"]').click();
  await wait(120);
  return true;
}

async function main() {
  const server = spawn("npx", ["vite", "preview", "--port", String(PORT), "--host", "127.0.0.1"], {
    stdio: "ignore",
  });

  const errors = [];
  const externalRequests = [];

  try {
    await waitForServer(BASE_URL);
    console.log("Preview server ready at", BASE_URL);

    const browser = await chromium.launch({
      headless: true,
      executablePath: CHROME_PATH,
      args: ["--no-sandbox", "--disable-gpu"],
    });

    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await context.newPage();

    page.on("pageerror", (err) => {
      console.error("[pageerror]", err.message);
      errors.push(`pageerror: ${err.message}`);
    });
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        console.error("[console.error]", msg.text());
        errors.push(`console.error: ${msg.text()}`);
      }
    });
    page.on("request", (req) => {
      const url = req.url();
      if (
        !url.startsWith(ORIGIN) &&
        !url.startsWith("data:") &&
        !url.startsWith("blob:")
      ) {
        externalRequests.push(url);
      }
    });

    // 1. Title screen
    await page.goto(BASE_URL, { waitUntil: "networkidle" });
    await page.locator('[data-testid="title-screen"]').waitFor({ state: "visible" });
    await wait(250);
    await shot(page, "01_title.png");

    // 2. Start new game -> Prologue intro + name entry
    await page.evaluate(() => window.__JARDIN__?.setInstantText());
    await page.locator('[data-testid="btn-start"]').click();
    await page.locator('[data-testid="player-name-input"]').waitFor({ state: "visible" });
    await page.locator('[data-testid="player-name-input"]').fill("Noa");
    await page.locator('[data-testid="name-submit"]').click();

    // Wait for Vera prologue dialogue
    await page.locator('[data-testid="dialogue-box"]').waitFor({ state: "visible" });
    await wait(200);
    await shot(page, "02_hub_prologue_dialogue.png");

    // Step through Vera prologue + Reflection 0
    await drainDialogue(page, {
      choiceIndex: 0,
      onModal: () =>
        fillPromptIfOpen(page, {
          chipText: "Con ganas, y con miedo",
          text: "Vengo con ganas de escucharme un poco más.",
          screenshot: "03_cuaderno_prompt.png",
        }),
    });

    // 3. Hub exploration: walk/test breathe reveal for Note #1
    await page.evaluate(() => {
      window.__JARDIN__.teleport("hub", 344, 382, "N");
      window.__JARDIN__.breatheRevealHere();
    });
    await wait(200);
    await shot(page, "04_hub_world.png");

    // Collect Note #1 in Hub
    await page.evaluate(() => {
      void window.__JARDIN__.interactCurrent();
    });
    await drainDialogue(page);

    // Collect Note #2 in Hub
    await page.evaluate(() => {
      window.__JARDIN__.teleport("hub", 162, 194, "N");
      window.__JARDIN__.breatheRevealHere();
      void window.__JARDIN__.interactCurrent();
    });
    await drainDialogue(page);

    // 4. CHAPTER 1: El Teatro de Setos (Dani)
    console.log("Chapter 1: Teatro");
    await page.evaluate(() => {
      window.__JARDIN__.teleport("teatro", 440, 88, "N");
      void window.__JARDIN__.interactCurrent();
    });
    await drainDialogue(page);

    // Find unmasked Dani at all 3 hiding spots via Respirar
    const hidingSpots = [
      [320, 78],
      [600, 152],
      [440, 110],
    ];
    for (let i = 0; i < hidingSpots.length; i++) {
      const [hx, hy] = hidingSpots[i];
      await page.evaluate(
        ([x, y]) => {
          window.__JARDIN__.teleport("teatro", x, y, "N");
          window.__JARDIN__.breatheRevealHere();
          void window.__JARDIN__.interactCurrent();
        },
        [hx, hy],
      );
      await wait(180);
      await closeRecuerdoIfOpen(page, i === 0 ? "05_teatro_recuerdo.png" : undefined);
      await drainDialogue(page);
    }

    // Talk to Dani on stage edge -> Accompaniment moment ([ESCUCHAR] = choice 0)
    await page.evaluate(() => {
      window.__JARDIN__.teleport("teatro", 436, 108, "N");
      void window.__JARDIN__.interactCurrent();
    });
    await drainDialogue(page, { choiceIndex: 0 });

    // Place mask on pedestal 1 -> Mask picker -> Reflection 1
    await page.evaluate(() => {
      window.__JARDIN__.teleport("teatro", 541, 224, "S");
      void window.__JARDIN__.interactCurrent();
    });
    await page.locator('[data-testid="mask-picker-modal"]').waitFor({ state: "visible" });
    await page.locator('[data-testid="mask-option-no_molesta"]').click();
    await drainDialogue(page, {
      onModal: () =>
        fillPromptIfOpen(page, {
          text: "canto bajito mientras ordeno mi cuarto",
        }),
    });

    // Screenshot bloomed Teatro + grab Note #3
    await page.evaluate(() => {
      window.__JARDIN__.teleport("teatro", 450, 165, "N");
    });
    await wait(300);
    await shot(page, "05_teatro_cap1.png");

    await page.evaluate(() => {
      window.__JARDIN__.teleport("teatro", 152, 172, "N");
      window.__JARDIN__.breatheRevealHere();
      void window.__JARDIN__.interactCurrent();
    });
    await drainDialogue(page);

    // 5. CHAPTER 2: El Zarzal (Joel)
    console.log("Chapter 2: Zarzal");
    // Knot 1
    await page.evaluate(() => {
      window.__JARDIN__.teleport("zarzal", 180, 135, "E");
      void window.__JARDIN__.interactCurrent();
    });
    await page.locator('[data-testid="knot-modal"]').waitFor({ state: "visible" });
    await wait(200);
    await shot(page, "06_zarzal_knot_puzzle.png");
    await page.evaluate(() => window.__JARDIN__.solveOpenKnot());
    await wait(250);

    // Knot 2
    await page.evaluate(() => {
      window.__JARDIN__.teleport("zarzal", 380, 150, "E");
      void window.__JARDIN__.interactCurrent();
    });
    await page.locator('[data-testid="knot-modal"]').waitFor({ state: "visible" });
    await page.evaluate(() => window.__JARDIN__.solveOpenKnot());
    await drainDialogue(page);

    // Talk to Joel at heart -> Accompaniment ([PREGUNTAR] = choice 0)
    await page.evaluate(() => {
      window.__JARDIN__.teleport("zarzal", 632, 150, "E");
      void window.__JARDIN__.interactCurrent();
    });
    await drainDialogue(page, { choiceIndex: 0 });

    // Knot 3 (opens Reflection 2 first, then Knot 3 overlay!)
    await page.evaluate(() => {
      window.__JARDIN__.teleport("zarzal", 560, 150, "E");
      void window.__JARDIN__.interactCurrent();
    });
    await page.locator('[data-testid="cuaderno-modal"]').waitFor({ state: "visible" });
    await fillPromptIfOpen(page, {
      chipText: "tristeza",
      secondaryText: "que me escucharan sin interrumpir",
      tertiaryText: "hablar con calma antes de cerrar la puerta",
    });
    await page.locator('[data-testid="knot-modal"]').waitFor({ state: "visible" });
    await page.evaluate(() => window.__JARDIN__.solveOpenKnot());
    await drainDialogue(page);

    // Note #4 in Zarzal
    await page.evaluate(() => {
      window.__JARDIN__.teleport("zarzal", 454, 86, "N");
      window.__JARDIN__.breatheRevealHere();
      void window.__JARDIN__.interactCurrent();
    });
    await drainDialogue(page);

    // 6. CHAPTER 3: El Huerto de las Lámparas (Ainhoa)
    console.log("Chapter 3: Huerto");
    await page.evaluate(() => {
      window.__JARDIN__.teleport("huerto", 240, 118, "N");
      void window.__JARDIN__.interactCurrent();
    });
    await drainDialogue(page, {
      onModal: async () => {
        const cs = page.locator('[data-testid="cardsort-modal"]');
        if (!(await cs.isVisible())) return false;
        await cs.locator('[data-testid="value-card-libertad"]').click();
        await cs.locator('[data-testid="value-card-crear"]').click();
        await cs.locator('[data-testid="value-card-amistad"]').click();
        await cs.locator('[data-testid="cardsort-confirm"]').click();
        await wait(120);
        return true;
      },
    });

    // Solve Tres luces optical puzzle + screenshot the golden beams!
    await page.evaluate(() => {
      window.__JARDIN__.teleport("huerto", 240, 244, "N");
      window.__JARDIN__.solveHuerto();
    });
    await wait(250);
    await shot(page, "07_huerto_lights_puzzle.png");

    // Step through Ainhoa accompaniment ([PREGUNTAR] = choice 0) + Reflection 3
    await drainDialogue(page, {
      choiceIndex: 0,
      onModal: () =>
        fillPromptIfOpen(page, {
          text: "El domingo escribiendo sin mirar el reloj",
          secondaryText: "decir que sí a planes cuando solo necesito descansar",
        }),
    });

    // Note #5 in Huerto
    await page.evaluate(() => {
      window.__JARDIN__.teleport("huerto", 108, 416, "S");
      window.__JARDIN__.breatheRevealHere();
      void window.__JARDIN__.interactCurrent();
    });
    await drainDialogue(page);

    // 7. CHAPTER 4: El Río al Revés (Maru)
    console.log("Chapter 4: Río");
    await page.evaluate(() => {
      window.__JARDIN__.teleport("rio", 514, 206, "N");
      void window.__JARDIN__.interactCurrent();
    });
    await drainDialogue(page, {
      onModal: () => closeRecuerdoIfOpen(page),
    });

    // Breathe + collect all 5 shards along the south bank
    const shardCoords = [
      [560, 150],
      [620, 128],
      [680, 106],
      [740, 85],
      [800, 63],
    ];
    for (const [sx, sy] of shardCoords) {
      await page.evaluate(
        ([x, y]) => {
          window.__JARDIN__.teleport("rio", x, y, "N");
          window.__JARDIN__.breatheRevealHere();
          void window.__JARDIN__.interactCurrent();
        },
        [sx, sy],
      );
      await wait(160);
      await closeRecuerdoIfOpen(page);
    }

    // Place & flip stepping stones 0..4
    const stoneCoords = [
      [470, 160],
      [452, 150],
      [434, 140],
      [416, 130],
      [398, 120],
    ];
    for (const [sx, sy] of stoneCoords) {
      await page.evaluate(
        ([x, y]) => {
          window.__JARDIN__.teleport("rio", x, y, "N");
          void window.__JARDIN__.interactCurrent();
        },
        [sx, sy],
      );
      await drainDialogue(page);
    }

    // Engrave 6th stone (Reflection 4)
    await page.evaluate(() => {
      window.__JARDIN__.teleport("rio", 380, 110, "N");
      void window.__JARDIN__.interactCurrent();
    });
    await page.locator('[data-testid="cuaderno-modal"]').waitFor({ state: "visible" });
    await fillPromptIfOpen(page, {
      text: "que aprendí a pedir ayuda cuando me cuesta",
    });
    await drainDialogue(page);

    await wait(250);
    await shot(page, "08_rio_cap4.png");

    // Cross to north bank & accompany Maru ([ESCUCHAR] = choice 1 stops the river!)
    await page.evaluate(() => {
      window.__JARDIN__.teleport("rio", 334, 98, "N");
      void window.__JARDIN__.interactCurrent();
    });
    await drainDialogue(page, { choiceIndex: 1 });

    // Note #6 in Río
    await page.evaluate(() => {
      window.__JARDIN__.teleport("rio", 204, 88, "N");
      window.__JARDIN__.breatheRevealHere();
      void window.__JARDIN__.interactCurrent();
    });
    await drainDialogue(page);

    // 8. CHAPTER 5: El Estanque de la Sombra
    console.log("Chapter 5: Estanque");
    await page.evaluate(() => {
      window.__JARDIN__.teleport("estanque", 240, 244, "N");
      void window.__JARDIN__.interactCurrent();
    });
    await page.locator('[data-testid="dialogue-box"]').waitFor({ state: "visible" });
    await wait(200);
    await shot(page, "09a_sombra_dialogue.png");
    // Choose option 2 ("Cuéntame qué guardas.") -> opens Reflection 5a
    await drainDialogue(page, {
      choiceIndex: 2,
      onModal: () =>
        fillPromptIfOpen(page, {
          chipText: "escuchar",
        }),
    });

    // Place lantern on east socket (i=2) -> shadow bridge spans gap!
    await page.evaluate(() => {
      window.__JARDIN__.teleport("estanque", 330, 400, "S");
      void window.__JARDIN__.interactCurrent();
    });
    await drainDialogue(page);

    // Frame the shadow bridge & Sombra wearing the mask!
    await page.evaluate(() => {
      window.__JARDIN__.teleport("estanque", 240, 200, "N");
    });
    await wait(250);
    await shot(page, "09_estanque_shadow_bridge.png");

    // Walk across bridge to Sombra -> Reflection 5b + merge!
    await page.evaluate(() => {
      window.__JARDIN__.teleport("estanque", 240, 94, "N");
      void window.__JARDIN__.interactCurrent();
    });
    await drainDialogue(page, {
      onModal: () =>
        fillPromptIfOpen(page, {
          text: "Gracias por intentar protegerme tanto tiempo. Puedes caminar conmigo ahora.",
        }),
    });

    // Note #7 in Estanque (all 7 Notas found -> gold letter border!)
    await page.evaluate(() => {
      window.__JARDIN__.teleport("estanque", 118, 78, "N");
      window.__JARDIN__.breatheRevealHere();
      void window.__JARDIN__.interactCurrent();
    });
    await drainDialogue(page);

    // 9. FINALE: La Charca al alba
    console.log("Finale: La Charca al alba");
    await page.evaluate(() => {
      window.__JARDIN__.teleport("hub", 478, 336, "N");
    });
    await wait(250);

    // Open Cuaderno screenshot showing filled notebook!
    await page.evaluate(() => window.__JARDIN__.openCuaderno("jardin"));
    await wait(250);
    await shot(page, "10a_cuaderno_jardin.png");
    await page.evaluate(() => window.__JARDIN__.closeCuaderno());

    // Interact with Firepit -> Compartir + Vera reversal
    await page.evaluate(() => {
      window.__JARDIN__.teleport("hub", 478, 332, "N");
      void window.__JARDIN__.interactCurrent();
    });
    await drainDialogue(page, {
      choiceIndex: 0,
      onModal: async () => {
        const shareItem = page.locator('[data-testid="share-item-r0_partida"]');
        if (await shareItem.isVisible()) {
          await shareItem.click();
          await wait(100);
          return true;
        }
        return false;
      },
    });

    // Throw the stone into the pond!
    console.log("Throwing stone into the pond...");
    const stonePromise = page.evaluate(() => window.__JARDIN__.throwStoneNow());
    await wait(2400);
    await shot(page, "10_finale_dawn_hub.png");

    // Wait for R6a prompt
    await page.locator('[data-testid="prompt-page-r6a_nota"]').waitFor({ state: "visible", timeout: 10000 });
    await fillPromptIfOpen(page, {
      text: "No tienes que traer todas las respuestas. Respira y camina despacio.",
    });

    // Wait for R6b prompt (Cuando... voy a...)
    await page.locator('[data-testid="prompt-page-r6b_un_paso"]').waitFor({ state: "visible", timeout: 10000 });
    await fillPromptIfOpen(page, {
      text: "note que voy a decir sí sin pensarlo",
      secondaryText: "decir déjame que lo mire",
    });

    // Wait for Ending Letter «Un nuevo punto de partida»
    await page.locator('[data-testid="letter-modal"]').waitFor({ state: "visible", timeout: 10000 });
    await wait(300);

    // Assert player's own words appear verbatim in the letter!
    const letterText = await page.locator('[data-testid="letter-content"]').innerText();
    for (const expected of [
      "Hola, Noa:",
      "canto bajito mientras ordeno mi cuarto",
      "Libertad, Crear y Amistad",
      "que aprendí a pedir ayuda cuando me cuesta",
      "Gracias por intentar protegerme tanto tiempo",
      "cuando note que voy a decir sí sin pensarlo, voy a decir déjame que lo mire",
      "No tienes que traer todas las respuestas",
    ]) {
      if (!letterText.includes(expected)) {
        throw new Error(`Expected letter to contain "${expected}", got:\n${letterText}`);
      }
    }

    // Verify PNG & TXT & ICS export triggers cleanly without errors!
    await page.locator('[data-testid="letter-export-png"]').click();
    await wait(250);
    await page.locator('[data-testid="letter-export-txt"]').click();
    await wait(120);
    await page.locator('[data-testid="letter-ics"]').click();
    await wait(120);
    await page.locator(".letter-backdrop").evaluate((el) => el.scrollTo(0, 0));
    await wait(120);
    await shot(page, "11_final_letter.png");

    // Continue to Epilogue
    await page.locator('[data-testid="letter-continue"]').click();
    await stonePromise;
    await wait(350);

    // 10. EPILOGUE: Leo at the gate!
    console.log("Epilogue: Leo");
    await page.evaluate(() => {
      void window.__JARDIN__.interactCurrent();
    });
    await page.locator('[data-testid="dialogue-box"]').waitFor({ state: "visible" });
    await wait(200);
    await shot(page, "12_epilogue_leo.png");
    await drainDialogue(page, { choiceIndex: 0 });

    // Assert Credits screen reached and state.progress.epilogueDone === true!
    await page.locator('[data-testid="credits-modal"]').waitFor({ state: "visible" });
    const finalState = await page.evaluate(() => window.__JARDIN__.getState());
    if (!finalState.progress.epilogueDone) {
      throw new Error("Expected epilogueDone to be true at the end of playthrough");
    }
    const bloomedCount = Object.values(finalState.beds).filter((b) => b >= 2).length;
    if (bloomedCount !== 7) {
      throw new Error(`Expected all 7 beds bloomed, got ${bloomedCount}`);
    }

    // 11. Also check preview.html renders cleanly with all runtime art fixes!
    await page.goto(`${BASE_URL}preview.html`, { waitUntil: "networkidle" });
    await wait(350);
    await page.evaluate(() => window.scrollTo(0, 760));
    await wait(150);
    await shot(page, "13_atlas_preview.png");

    await browser.close();

    if (errors.length > 0) {
      throw new Error(`Browser errors detected:\n${errors.join("\n")}`);
    }
    if (externalRequests.length > 0) {
      throw new Error(`External network requests detected:\n${externalRequests.join("\n")}`);
    }

    console.log("PLAYTHROUGH PASSED! All 7 beds bloomed, letter verified, epilogue & credits reached, 0 errors, 0 external requests.");
  } finally {
    server.kill("SIGTERM");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
