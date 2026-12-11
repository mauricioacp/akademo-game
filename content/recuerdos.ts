export interface RecuerdoDef {
  id: string;
  owner: "dani" | "maru";
  title: string;
  stripSrc: string;
  caption: string;
  front?: string;
  back?: string;
  bonus?: boolean;
}

export const RECUERDOS: Record<string, RecuerdoDef> = {
  dani_1: {
    id: "dani_1",
    owner: "dani",
    title: "Dani · El poema en clase",
    stripSrc: "assets/recuerdos/dani_1.png",
    caption: "«Clase de Lengua. Un poema sobre el abuelo. Las risas empiezan en la segunda línea.»",
  },
  dani_2: {
    id: "dani_2",
    owner: "dani",
    title: "Dani · Siempre una fiesta",
    stripSrc: "assets/recuerdos/dani_2.png",
    caption: "«\"Contigo siempre es una fiesta\", dice su madre. Él sonríe. Está agotado.»",
  },
  dani_3: {
    id: "dani_3",
    owner: "dani",
    title: "Dani · Frente al espejo",
    stripSrc: "assets/recuerdos/dani_3.png",
    caption: "«Su cuarto. Ensaya chistes frente al espejo. Ninguno es para él.»",
  },
  maru_celia: {
    id: "maru_celia",
    owner: "maru",
    title: "Maru · El guayacán de la abuela Celia",
    stripSrc: "assets/recuerdos/maru_celia.png",
    caption:
      "«Mi abuela Celia tenía un guayacán en el patio. Me dio una semilla: \"Pa' que tengás dónde volver\".»",
    bonus: true,
  },
  maru_1: {
    id: "maru_1",
    owner: "maru",
    title: "Maru · El aeropuerto",
    stripSrc: "assets/recuerdos/maru_1.png",
    caption: "«El aeropuerto. Mi mamá llorando detrás del cristal.»",
    front: "«El aeropuerto. Mi mamá llorando detrás del cristal.»",
    back: "«Que fui capaz de irme.»",
  },
  maru_2: {
    id: "maru_2",
    owner: "maru",
    title: "Maru · La primera Navidad",
    stripSrc: "assets/recuerdos/maru_2.png",
    caption: "«La primera Navidad sola, con una arepa de supermercado.»",
    front: "«La primera Navidad sola, con una arepa de supermercado.»",
    back: "«Que aprendí a hacer arepas de verdad. Y a invitar.»",
  },
  maru_3: {
    id: "maru_3",
    owner: "maru",
    title: "Maru · El acento",
    stripSrc: "assets/recuerdos/maru_3.png",
    caption: "«Una profe que no entendía mi acento.»",
    front: "«Una profe que no entendía mi acento.»",
    back: "«Que mi forma de hablar es mía.»",
  },
  maru_4: {
    id: "maru_4",
    owner: "maru",
    title: "Maru · La videollamada",
    stripSrc: "assets/recuerdos/maru_4.png",
    caption: "«La videollamada en la que la abuela no me reconoció un momento.»",
    front: "«La videollamada en la que la abuela no me reconoció un momento.»",
    back: "«Que la abrazo más fuerte cuando sí.»",
  },
  maru_5: {
    id: "maru_5",
    owner: "maru",
    title: "Maru · Un domingo entero",
    stripSrc: "assets/recuerdos/maru_5.png",
    caption: "«Un domingo entero sin hablar con nadie.»",
    front: "«Un domingo entero sin hablar con nadie.»",
    back: "«Que me encontré con alguien: conmigo.»",
  },
};

export const MARU_SHARD_IDS = ["maru_1", "maru_2", "maru_3", "maru_4", "maru_5"] as const;
export const DANI_RECUERDO_IDS = ["dani_1", "dani_2", "dani_3"] as const;
