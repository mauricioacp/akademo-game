/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from "vite";

function normalizeBase(raw: string): string {
  const withLeading = raw.startsWith("/") || raw.startsWith("./") ? raw : `/${raw}`;
  return withLeading.endsWith("/") ? withLeading : `${withLeading}/`;
}

export default defineConfig(({ command, isPreview, mode }) => {
  const env = loadEnv(mode, ".", "VITE_");
  const defaultBase = command === "serve" && !isPreview ? "/" : "/akademo-game/";
  const base = normalizeBase(env.VITE_BASE || defaultBase);

  return {
    base,
    server: {
      port: 5173,
      strictPort: true,
      host: true,
    },
    preview: {
      port: 4173,
      strictPort: true,
    },
    build: {
      rollupOptions: {
        input: {
          main: new URL("./index.html", import.meta.url).pathname,
          preview: new URL("./preview.html", import.meta.url).pathname,
        },
      },
    },
    test: {
      environment: "node",
      include: ["src/**/*.test.ts"],
    },
  };
});
