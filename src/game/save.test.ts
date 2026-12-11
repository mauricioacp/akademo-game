import { describe, expect, it } from "vitest";
import { SAVE_KEY, V1_SAVE_KEY } from "../tuning";
import {
  MemoryStorage,
  clearSave,
  parseSave,
  readSave,
  readSaveWithMigration,
  writeSave,
} from "./save";
import { createInitialState } from "./state";

describe("save system & v1 migration", () => {
  it("round-trips a full v2 state including reflections, choices, notas and settings", () => {
    const storage = new MemoryStorage();
    const state = createInitialState("Lucía");
    state.map = "rio";
    state.pos = { x: 420, y: 155, facing: "W" };
    state.chapters.c1 = "done";
    state.chapters.c2 = "done";
    state.choices.mask = "no_molesta";
    state.choices.maskLabel = "quien no molesta";
    state.choices.values = ["Libertad", "Crear", "Amistad"];
    state.accompany.dani = "escuchar";
    state.accompany.joel = "preguntar";
    state.found.recuerdos = ["dani_1", "dani_2", "dani_3"];
    state.found.notas = [1, 3, 4];
    state.beds.autoconocimiento = 2;
    state.beds.responsabilidad = 2;
    state.answers.r1_cuando_nadie = {
      text: "canto bajito en la cocina",
      skipped: false,
      at: "2026-12-11T12:00:00.000Z",
    };
    state.settings.fontMode = "readable";
    state.settings.largeText = true;

    writeSave(state, storage);
    const loaded = readSave(storage);

    expect(loaded).not.toBeNull();
    expect(loaded!.name).toBe("Lucía");
    expect(loaded!.map).toBe("rio");
    expect(loaded!.chapters.c3).toBe("open");
    expect(loaded!.choices.values).toEqual(["Libertad", "Crear", "Amistad"]);
    expect(loaded!.answers.r1_cuando_nadie?.text).toBe("canto bajito en la cocina");
    expect(loaded!.found.notas).toEqual([1, 3, 4]);
    expect(loaded!.settings.fontMode).toBe("readable");
    expect(loaded!.settings.largeText).toBe(true);
  });

  it("rejects malformed or wrong-version saves cleanly", () => {
    expect(parseSave("not json")).toBeNull();
    expect(parseSave(JSON.stringify({ version: 1, name: "Test" }))).toBeNull();
  });

  it("migrates legacy v1 save key el-jardin-interior/v1 cleanly to v2", () => {
    const storage = new MemoryStorage();
    storage.setItem(
      V1_SAVE_KEY,
      JSON.stringify({
        version: 1,
        playerName: "Nora",
        stats: { claridad: 5, coraje: 3, disciplina: 2, compasion: 4 },
        muted: true,
        flags: ["talked_lira"],
      }),
    );

    const res = readSaveWithMigration(storage);
    expect(res.migratedFromV1).toBe(true);
    expect(res.state).not.toBeNull();
    expect(res.state!.name).toBe("Nora");
    expect(res.state!.settings.muted).toBe(true);
    expect(res.state!.map).toBe("hub");
    expect(storage.getItem(V1_SAVE_KEY)).toBeNull();
    expect(storage.getItem(SAVE_KEY)).not.toBeNull();
  });

  it("clears both v2 and v1 storage keys on clearSave", () => {
    const storage = new MemoryStorage();
    writeSave(createInitialState("Alex"), storage);
    storage.setItem(V1_SAVE_KEY, "{}");
    clearSave(storage);
    expect(storage.getItem(SAVE_KEY)).toBeNull();
    expect(storage.getItem(V1_SAVE_KEY)).toBeNull();
  });
});
