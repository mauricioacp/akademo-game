# El Jardín de Akademo

> **Español** · [English below](#english)

Una aventura 2D en *pixel art* de reflexión personal inspirada en el programa educativo de **La Akademia** (Fundación Utopika).

En **El Jardín de Akademo** recorres un patio al atardecer acompañado por Vera y cinco compañeros a través de cinco capítulos dedicados a los valores del programa (*autoconocimiento, responsabilidad, autoestima, amor, talento, felicidad y bien común*). Al terminar, tus propias palabras forman la carta *«Un nuevo punto de partida»*, que puedes guardar en PNG, texto plano, imprimir o convertir en un recordatorio `.ics` a 30 días.

---

## Cómo jugar y controles

Camina por el patio y sus cinco zonas, habla con las personas que encuentres, usa **Respirar** para descubrir lo que pasa desapercibido y escribe en tu **Cuaderno** cuando te apetezca (todas las preguntas se pueden responder o saltar).

| Acción | Teclado | Mando (Gamepad) | Táctil |
| --- | --- | --- | --- |
| Moverse | `WASD` o Flechas | Stick izquierdo / Cruceta | Joystick virtual |
| Hablar / Interactuar | `E` o `Enter` | Botón `A` (sur) | Botón de interacción |
| Respirar (mantener) | `Espacio` | Botón `X` o `Y` | Botón de respirar |
| Abrir Cuaderno | `Tab` o `J` | `Select` / `Back` | Icono del cuaderno |
| Pausa / Ajustes | `Esc` o `P` | `Start` | Icono de ajustes |

En **Ajustes** puedes regular volumen general/música/efectos, velocidad del texto, activar tipografía de lectura fácil (**Figtree**), texto más grande, reducir movimiento, controles táctiles o borrar todos tus datos locales.

---

## Desarrollo local

Requisitos: **Node.js 22+** (ver `.nvmrc`).

```bash
npm ci
npm run dev
```

- Juego: `http://localhost:5173/`
- Vista previa de atlas y ajustes visuales en tiempo de ejecución: `http://localhost:5173/preview.html`

### Ruta base (`VITE_BASE`)

- En desarrollo (`npm run dev`), Vite usa `/` por defecto.
- En compilación y vista previa (`npm run build` / `npm run preview`), Vite usa `/akademo-game/` por defecto para **GitHub Pages**.
- Puedes sobrescribir la ruta base con `VITE_BASE` (por ejemplo, `VITE_BASE=/ npm run build` para desplegar en la raíz de un dominio).

---

## Comprobaciones, pruebas y compilación

```bash
# Comprobación de tipos TypeScript
npm run typecheck

# Pruebas unitarias (Vitest)
npm test

# Compilación de producción (genera dist/)
npm run build

# Vista previa local del bundle de producción (http://localhost:4173/akademo-game/)
npm run preview

# Partida completa automatizada en navegador headless (requiere build previo)
npm run test:playthrough
```

---

## Despliegue en GitHub Pages

El repositorio incluye `.github/workflows/pages.yml`, que compila y despliega `dist/` automáticamente en cada *push* a `main` y mediante ejecución manual (`workflow_dispatch`).

Para activarlo en GitHub:

1. Ve a **Settings → Pages**.
2. En **Build and deployment → Source**, elige **GitHub Actions**.
3. Una vez fusionado en `main` y completado el workflow **Deploy El Jardín de Akademo**, el juego quedará publicado en:
   `https://mauricioacp.github.io/akademo-game/`

---

## Créditos y licencias

Consulta [`CREDITS.md`](./CREDITS.md) y [`public/assets/MANIFEST.md`](./public/assets/MANIFEST.md) para el detalle completo:

- **Inspiración:** Programa educativo de **La Akademia** (Fundación Utopika). Personajes y lugares ficticios.
- **Arte pixelado:** Atlas y mapas en `public/assets/` ajustados a la paleta de 64 colores (`public/assets/style/palette.json`), más efectos y ajustes de paleta en `src/render/`.
- **Tipografías (SIL Open Font License 1.1):** **Pixelify Sans** (`@fontsource/pixelify-sans`) y **Figtree** (`@fontsource/figtree`), empaquetadas localmente sin peticiones externas tras la carga inicial.
- **Música y efectos de sonido:** Banda sonora adaptativa original de 7 capas y 24 efectos sintetizados mediante Web Audio API en `src/audio/audio.ts`.

---

## Privacidad y nota de apoyo

- **Privacidad:** Todo lo que escribes se guarda únicamente en el `localStorage` de tu navegador (`el-jardin-de-akademo/v2`) y no se envía a ningún servidor. No hay analíticas ni peticiones externas tras la carga inicial.
- **No es terapia:** *Esto es un juego, no una terapia.* Si algo de lo que remueve pesa demasiado, habla con tu acompañante o con alguien de confianza. En España, si estás pasando por un momento muy difícil, puedes llamar al **024** (Línea de atención a la conducta suicida, gratuita y confidencial, 24 h), o a la línea de apoyo de tu país.

---

<a id="english"></a>

# El Jardín de Akademo (English)

A Spanish-language 2D pixel-art self-reflection RPG inspired by **La Akademia** (Fundación Utopika).

In **El Jardín de Akademo**, you walk through a dusk garden alongside Vera and five companions across five chapters exploring La Akademia's core values (*self-knowledge, responsibility, self-esteem, love, talent, happiness, and common good*). At the end, your own reflections assemble the letter *«Un nuevo punto de partida»*, exportable as a PNG, plain text, print layout, or a 30-day `.ics` calendar reminder.

## How to play & controls

Explore the courtyard and its five areas, talk with the characters you meet, hold **Breathe** (*Respirar*) to reveal hidden details, and write in your **Notebook** (*Cuaderno*) whenever you wish (every prompt can be answered or skipped).

| Action | Keyboard | Gamepad | Touch |
| --- | --- | --- | --- |
| Move | `WASD` or Arrow keys | Left stick / D-pad | Virtual thumbstick |
| Talk / Interact | `E` or `Enter` | `A` (south) button | Interact button |
| Breathe (hold) | `Space` | `X` or `Y` button | Breathe button |
| Open Notebook | `Tab` or `J` | `Select` / `Back` | Notebook icon |
| Pause / Settings | `Esc` or `P` | `Start` | Settings icon |

**Settings** includes master/music/SFX volume, text speed, readable **Figtree** dialogue font mode, larger text, reduced motion, touch control visibility, and a button to clear all local data.

## Local development

Requires **Node.js 22+** (see `.nvmrc`).

```bash
npm ci
npm run dev
```

- Game: `http://localhost:5173/`
- Runtime art & atlas inspector: `http://localhost:5173/preview.html`

### Base path (`VITE_BASE`)

- During `npm run dev`, Vite defaults `base` to `/`.
- During `npm run build` and `npm run preview`, Vite defaults `base` to `/akademo-game/` for **GitHub Pages**.
- Override with `VITE_BASE` when needed (for example, `VITE_BASE=/ npm run build` for root deployment).

## Typecheck, tests & build

```bash
# TypeScript typecheck
npm run typecheck

# Unit tests (Vitest)
npm test

# Production build (outputs dist/)
npm run build

# Preview production bundle (http://localhost:4173/akademo-game/)
npm run preview

# End-to-end headless browser playthrough (requires prior build)
npm run test:playthrough
```

## Deploying to GitHub Pages

`.github/workflows/pages.yml` builds and deploys `dist/` on every push to `main` and on manual `workflow_dispatch`.

To enable it:

1. Open **Settings → Pages** in the repository.
2. Under **Build and deployment → Source**, select **GitHub Actions**.
3. Once merged into `main` and the **Deploy El Jardín de Akademo** workflow finishes, the game will be live at:
   `https://mauricioacp.github.io/akademo-game/`

## Credits & licences

See [`CREDITS.md`](./CREDITS.md) and [`public/assets/MANIFEST.md`](./public/assets/MANIFEST.md) for full attribution:

- **Inspiration:** **La Akademia** educational program (Fundación Utopika). Fictional characters and places.
- **Pixel art:** Atlases and maps in `public/assets/` snapped to the 64-colour palette (`public/assets/style/palette.json`), with runtime VFX and palette adjustments in `src/render/`.
- **Fonts (SIL Open Font License 1.1):** **Pixelify Sans** (`@fontsource/pixelify-sans`) and **Figtree** (`@fontsource/figtree`), bundled locally with zero external network requests after load.
- **Music & SFX:** Original 7-layer adaptive soundtrack and 24 sound effects synthesized procedurally with the Web Audio API in `src/audio/audio.ts`.

## Privacy & support note

- **Privacy:** Everything you write is stored strictly in your browser's `localStorage` (`el-jardin-de-akademo/v2`) and never leaves your device. No analytics or post-load external network requests.
- **Not therapy:** *This is a game, not therapy.* If anything it brings up feels too heavy, please talk to your mentor (*acompañante*) or someone you trust. In Spain, if you are going through a very difficult moment, you can call **024** (free, confidential 24/7 support line), or reach out to the support helpline in your country.
