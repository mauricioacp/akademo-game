import type { MaskId } from "../src/game/types";

export interface MaskOption {
  id: MaskId;
  label: string;
  shortLabel: string;
  propFrame:
    | "mask_gold"
    | "mask_white"
    | "mask_ribbon"
    | "mask_smile"
    | "mask_dark"
    | "mask_cracked";
  pedestalIndex: number;
}

export const MASK_OPTIONS: readonly MaskOption[] = [
  {
    id: "siempre_puede",
    label: "La de quien siempre puede",
    shortLabel: "quien siempre puede",
    propFrame: "mask_gold",
    pedestalIndex: 0,
  },
  {
    id: "no_molesta",
    label: "La de quien no molesta",
    shortLabel: "quien no molesta",
    propFrame: "mask_white",
    pedestalIndex: 1,
  },
  {
    id: "lo_tiene_claro",
    label: "La de quien lo tiene claro",
    shortLabel: "quien lo tiene claro",
    propFrame: "mask_ribbon",
    pedestalIndex: 2,
  },
  {
    id: "hace_reir",
    label: "La de quien hace reír",
    shortLabel: "quien hace reír",
    propFrame: "mask_smile",
    pedestalIndex: 3,
  },
  {
    id: "no_necesita",
    label: "La de quien no necesita a nadie",
    shortLabel: "quien no necesita a nadie",
    propFrame: "mask_dark",
    pedestalIndex: 4,
  },
  {
    id: "otra",
    label: "Otra…",
    shortLabel: "la mía",
    propFrame: "mask_cracked",
    pedestalIndex: 2,
  },
];

export const VALUE_CARDS: readonly string[] = [
  "Libertad",
  "Familia",
  "Aprender",
  "Crear",
  "Justicia",
  "Seguridad",
  "Amistad",
  "Aventura",
  "Salud",
  "Ayudar a otros",
  "Belleza",
  "Honestidad",
];

export function pickSproutIndicesForValues(values: [string, string, string]): [number, number, number] {
  const chosen: number[] = [];
  for (let i = 0; i < 3; i++) {
    const v = values[i] ?? "";
    const idx = VALUE_CARDS.indexOf(v);
    let candidate = idx >= 0 ? (idx * 3 + i * 2) % 8 : (i * 3 + 1) % 8;
    while (chosen.includes(candidate)) {
      candidate = (candidate + 1) % 8;
    }
    chosen.push(candidate);
  }
  chosen.sort((a, b) => a - b);
  return [chosen[0], chosen[1], chosen[2]];
}
