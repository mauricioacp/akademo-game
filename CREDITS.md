# Créditos — El Jardín de Akademo

## Diseño y concepto
- Inspirado en el programa educativo de **La Akademia** (Fundación Utopika).
- Personajes y lugares ficticios.

## Arte pixelado
- Mapas, personajes, retratos, objetos, recuerdos y elementos de interfaz en `public/assets/`: generados en la fase de arte del proyecto y ajustados a la paleta de 64 colores (`public/assets/style/palette.json`).
- Efectos visuales (ondas, anillo de respiración, luciérnagas, niebla, pétalos, vigas de luz, puente de sombra, animación del agua) y ajustes de paleta en tiempo de ejecución: código original en `src/render/`.

## Tipografías (licencia SIL Open Font License 1.1)
- **Pixelify Sans** (`@fontsource/pixelify-sans`, OFL-1.1) — interfaz y diálogos en estilo píxel con cobertura completa de español (`á é í ó ú ü ñ ¿ ¡ « »`).
- **Figtree** (`@fontsource/figtree`, OFL-1.1) — carta final «Un nuevo punto de partida» y modo de lectura fácil en Ajustes.

## Música y efectos de sonido
- Banda sonora adaptativa «El Jardín» (7 capas progresivas + filtro de respiración) y 24 efectos de sonido: síntesis procedural original mediante Web Audio API en `src/audio/audio.ts` (sin descargas externas ni archivos de audio propietarios).
