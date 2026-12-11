import type { MapId } from "../src/game/types";

export interface NotaDef {
  id: number;
  map: MapId;
  x: number;
  y: number;
  prop: "note_stone" | "note_pinned" | "note_bottle";
  locationHint: string;
  text: string;
}

export const NOTAS: readonly NotaDef[] = [
  {
    id: 1,
    map: "hub",
    x: 344,
    y: 382,
    prop: "note_stone",
    locationHint: "Bajo una piedra cerca de la verja",
    text: "«Llegué pensando que me iban a arreglar. Nadie me arregló. Me escucharon tanto que acabé escuchándome yo. — M.»",
  },
  {
    id: 2,
    map: "hub",
    x: 162,
    y: 194,
    prop: "note_pinned",
    locationHint: "Junto a la vieja higuera del Patio",
    text: "«Hoy he dicho \"no sé\" en voz alta y no se ha caído el techo. Lo apunto por si te sirve.»",
  },
  {
    id: 3,
    map: "teatro",
    x: 152,
    y: 172,
    prop: "note_stone",
    locationHint: "Al borde oeste del Teatro de Setos",
    text: "«Mi madre me preguntó qué había aprendido. Le dije: a respirar antes de contestar. Me miró raro. Luego respiró.»",
  },
  {
    id: 4,
    map: "zarzal",
    x: 454,
    y: 86,
    prop: "note_pinned",
    locationHint: "En el claro del norte del Zarzal",
    text: "«Si encuentras esta nota y estás mal: estar mal un rato no es un fallo. Estar mal a solas pesa más. Cuéntaselo a alguien.»",
  },
  {
    id: 5,
    map: "huerto",
    x: 108,
    y: 416,
    prop: "note_bottle",
    locationHint: "En la terraza baja del Huerto",
    text: "«Mi talento resultó ser que la gente se sienta en casa conmigo. Tardé años en llamarlo talento.»",
  },
  {
    id: 6,
    map: "rio",
    x: 204,
    y: 88,
    prop: "note_bottle",
    locationHint: "En la otra orilla del Río al Revés",
    text: "«Cambié de rumbo. No fue un salto: fueron muchos pasitos que nadie vio.»",
  },
  {
    id: 7,
    map: "estanque",
    x: 118,
    y: 78,
    prop: "note_stone",
    locationHint: "En la orilla norte del Estanque",
    text: "«Volví al año siguiente para caminar al lado de alguien. Ahora entiendo por qué la gente vuelve.»",
  },
];

export const NOTA_BY_ID: Record<number, NotaDef> = Object.fromEntries(
  NOTAS.map((n) => [n.id, n]),
);
