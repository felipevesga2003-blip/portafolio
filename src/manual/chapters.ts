/** Dirección «El manual de marca»: cómo se ve cada capítulo.
 *  Los colores salen de las paletas oficiales (MARCAS.md). */
import type { Lang } from '../lib/paths';

export interface ChapterTheme {
  /** Fondo del pliego (color dominante de la marca). */
  bg: string;
  /** Texto y líneas de construcción sobre ese fondo. */
  fg: string;
  /** Acento para la guía del cursor y el punto de anclaje. */
  ac: string;
  /** Archivo de logo a usar sobre `bg` y si se recolorea a `fg`. */
  logo?: { file: string; recolor: boolean };
  kind: Record<Lang, string>;
}

const KIND = {
  brand: { es: 'Marca', en: 'Brand' },
  ui: { es: 'Interfaz', en: 'Interface' },
  app: { es: 'App', en: 'App' },
  three: { es: '3D', en: '3D' },
};

export const chapterTheme: Record<string, ChapterTheme> = {
  mamacuchi: { bg: '#E8C97A', fg: '#3B2A1A', ac: '#C8813A', logo: { file: 'logo.svg', recolor: true }, kind: KIND.brand },
  'serava-studio': { bg: '#1D1713', fg: '#DCD6CA', ac: '#876B4E', logo: { file: 'logo-light.svg', recolor: false }, kind: KIND.brand },
  'tr3s-studio': { bg: '#3544D5', fg: '#F4F3EE', ac: '#93D2BC', logo: { file: 'logo.svg', recolor: true }, kind: KIND.brand },
  'nowaste-kitchen': { bg: '#4B4C40', fg: '#F4F3EE', ac: '#FFE138', logo: { file: 'logo.svg', recolor: false }, kind: KIND.brand },
  'the-hub-dev': { bg: '#2E104D', fg: '#F2F0EF', ac: '#FF5C00', logo: { file: 'logo-light.svg', recolor: false }, kind: KIND.brand },
  'phi-project': { bg: '#3834B8', fg: '#FFFFFF', ac: '#9C98FF', logo: { file: 'logo-light.svg', recolor: false }, kind: KIND.ui },
  'nowaste-ux-ui': { bg: '#F3B44A', fg: '#101010', ac: '#101010', kind: KIND.app },
  'galeria-3d': { bg: '#161616', fg: '#F4F3EE', ac: '#C9B79C', kind: KIND.three },
};

export const manualCopy = {
  es: {
    h1: 'Diseño marcas que se sostienen como sistema.',
    lede: 'Diseñador de marca e interfaces en Bogotá. Cada identidad parte de un concepto y se prueba en logo, color, empaque, señalética y pantalla.',
    indexLabel: 'Índice de capítulos',
    open: 'Abrir capítulo',
    write: 'Escríbeme',
    measure: 'Medidas del logo',
    guide: 'Guía',
    copied: 'Copiado',
    copyHex: 'Copiar',
    index: 'Índice',
    concept: 'Concepto',
    construction: 'Construcción',
    constructionOriginal: 'Construcción original',
    constructionOriginalNote: 'Tal como está en el archivo de marca.',
    analysis: 'Medidas del logo',
    analysisNote: 'Medidas tomadas del vector final: caja, ejes y proporción. No es la construcción original.',
    color: 'Color',
    applications: 'Aplicaciones',
    nextChapter: 'Siguiente capítulo',
    prevChapter: 'Capítulo anterior',
    type: 'Tipo',
    services: 'Servicios',
  },
  en: {
    h1: 'I design brands that hold up as systems.',
    lede: 'Brand and interface designer in Bogotá. Every identity starts from a concept and is tested on logo, color, packaging, signage and screen.',
    indexLabel: 'Chapter index',
    open: 'Open chapter',
    write: 'Write to me',
    measure: 'Logo measurements',
    guide: 'Guide',
    copied: 'Copied',
    copyHex: 'Copy',
    index: 'Index',
    concept: 'Concept',
    construction: 'Construction',
    constructionOriginal: 'Original construction',
    constructionOriginalNote: 'As it appears in the brand file.',
    analysis: 'Logo measurements',
    analysisNote: 'Measurements taken from the final vector: box, axes and proportion. Not the original construction.',
    color: 'Color',
    applications: 'Applications',
    nextChapter: 'Next chapter',
    prevChapter: 'Previous chapter',
    type: 'Type',
    services: 'Services',
  },
} satisfies Record<Lang, unknown>;
