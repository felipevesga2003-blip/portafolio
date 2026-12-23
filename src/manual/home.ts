/* Manual de marca · textos y selección de las secciones de la portada */
import type { Lang } from '../lib/paths';

type T = Record<Lang, string>;

/** Principios: reescritos a partir de «Mi enfoque» (no añaden afirmaciones nuevas). */
export const principles: { key: 'concept' | 'system' | 'layers' | 'grid'; title: T; text: T }[] = [
  {
    key: 'concept',
    title: { es: 'Concepto antes que plantilla', en: 'Concept before template' },
    text: {
      es: 'Antes de abrir un software busco la idea que sostiene todo el sistema visual.',
      en: 'Before opening any software I look for the idea that holds the whole visual system together.',
    },
  },
  {
    key: 'system',
    title: { es: 'Un sistema, no piezas sueltas', en: 'A system, not loose pieces' },
    text: {
      es: 'Un logo, una publicación y una pieza de campaña tienen que sentirse parte de la misma narrativa.',
      en: 'A logo, a post and a campaign piece should feel like part of the same story.',
    },
  },
  {
    key: 'layers',
    title: { es: 'Capas para quien mira dos veces', en: 'Layers for a second look' },
    text: {
      es: 'Diseño que funciona a primera vista y premia a quien se detiene a mirarlo otra vez.',
      en: 'Design that works at first sight and rewards whoever stops to look again.',
    },
  },
  {
    key: 'grid',
    title: { es: 'Rigor en la retícula', en: 'Rigour on the grid' },
    text: {
      es: 'Cuido la retícula, la tipografía y el color con el mismo rigor con el que cuido la idea.',
      en: 'I treat grid, type and colour with the same rigour as the idea.',
    },
  },
];

/** Galería de aplicaciones: [proyecto, imagen], alternando marcas. */
export const applications: [string, string][] = [
  ['mamacuchi', 'e'],
  ['serava-studio', 'b'],
  ['the-hub-dev', 'b'],
  ['tr3s-studio', 'b'],
  ['nowaste-kitchen', 'b'],
  ['mamacuchi', 'c'],
  ['serava-studio', 'c'],
  ['the-hub-dev', 'c'],
  ['nowaste-kitchen', 'a'],
  ['mamacuchi', 'f'],
  ['tr3s-studio', 'c'],
  ['serava-studio', 'a'],
];

export const homeCopy = {
  es: {
    principlesTitle: 'Cómo trabajo',
    appsTitle: 'Aplicaciones',
    appsLede: 'Las marcas fuera del archivo: empaques, señalética, papelería y espacios.',
    appsHint: 'Arrastra o desliza',
    prev: 'Anterior',
    next: 'Siguiente',
    uiTitle: 'Interfaces',
    uiLede: 'Una plataforma web para un cliente real y una app mobile-first de un proyecto académico.',
    threeTitle: '3D',
    logosTitle: 'Logotipos',
    logosLede: 'Una selección de marcas más pequeñas. La colección completa está en Behance.',
    logosLink: 'Ver el logofolio en Behance',
    open: 'Abrir capítulo',
    aboutTitle: 'Sobre mí',
    footer: 'Bogotá, Colombia',
  },
  en: {
    principlesTitle: 'How I work',
    appsTitle: 'In use',
    appsLede: 'The brands off the file: packaging, signage, stationery and spaces.',
    appsHint: 'Drag or swipe',
    prev: 'Previous',
    next: 'Next',
    uiTitle: 'Interfaces',
    uiLede: 'A web platform for a real client and a mobile-first app from an academic project.',
    threeTitle: '3D',
    logosTitle: 'Logos',
    logosLede: 'A selection of smaller brands. The full collection is on Behance.',
    logosLink: 'See the logofolio on Behance',
    open: 'Open chapter',
    aboutTitle: 'About',
    footer: 'Bogotá, Colombia',
  },
} satisfies Record<Lang, Record<string, string>>;
