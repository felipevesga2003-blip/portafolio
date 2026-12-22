import type { ImageMetadata } from 'astro';
import type { Lang } from '../lib/paths';

type T = Record<Lang, string>;
export type Category = 'branding' | 'uxui' | '3d';

export interface Project {
  slug: string;
  n: string;
  title: string;
  /** Nombre en el índice (como en el Figma). */
  listName: string;
  /** Título en la ficha; `\n` = salto de línea. */
  heading: string;
  color: string;
  category: Category;
  tag: T;
  blurb: T;
  desc: T;
  /** Filas de imágenes bajo la cabecera; cada fila se reparte por proporción. */
  rows: string[][];
}

const files = import.meta.glob<ImageMetadata>('/src/assets/projects/*/*.jpg', {
  eager: true,
  import: 'default',
});

export function img(slug: string, key: string): ImageMetadata {
  const m = files[`/src/assets/projects/${slug}/${key}.jpg`];
  if (!m) throw new Error(`Falta la imagen ${slug}/${key}.jpg`);
  return m;
}

const NOWASTE_DESC: T = {
  es: 'Plataforma digital que conecta comercios con excedentes alimentarios y consumidores interesados en adquirir productos de calidad a bajo costo, promoviendo el consumo responsable y la reducción del desperdicio de alimentos.',
  en: 'A digital platform that connects businesses holding surplus food with people looking for quality products at a low cost, encouraging responsible consumption and less food waste.',
};

export const projects: Project[] = [
  {
    slug: 'serava-studio',
    n: '01',
    title: 'serava studio',
    listName: 'serava studio',
    heading: 'serava studio',
    color: '#CCBC9C',
    category: 'branding',
    tag: { es: '[identidad visual]', en: '[visual identity]' },
    blurb: {
      es: 'Inmobiliaria moderna enfocada en el diseño funcional, la presentación premium de propiedades y la valorización.',
      en: 'A modern real-estate brand focused on functional design, premium property presentation and value growth.',
    },
    desc: {
      es: 'Plataforma dedicada a la comercialización de predios (casas, apartamentos y lotes) ofreciendo un acompañamiento integral y transparente durante todo el proceso. Además, cuenta con un servicio complementario de remodelación y revalorización de espacios, que permite potenciar el atractivo y el valor de cada propiedad.',
      en: 'A platform for selling property (houses, apartments and plots) that offers full, transparent support throughout the whole process. It also provides a complementary remodeling and revaluation service that boosts the appeal and value of every property.',
    },
    rows: [['a', 'b', 'c'], ['full']],
  },
  {
    slug: 'tr3s-studio',
    n: '02',
    title: 'TR3S studio',
    listName: 'TR3S studio',
    heading: 'TR3S studio',
    color: '#4C5CF4',
    category: 'branding',
    tag: { es: '[identidad visual]', en: '[visual identity]' },
    blurb: {
      es: 'Estudio de diseño enfocado en trabajos de branding, con una estética moderna y minimalista.',
      en: 'A design studio focused on branding work, with a modern, minimalist aesthetic.',
    },
    desc: {
      es: 'Estudio de diseño que construye marcas con propósito. No se limita a diseñar un logo atractivo; crea una identidad completa que cuente una historia y conecte emocionalmente con el público. Analiza el mercado y define una voz y un posicionamiento único para la empresa.',
      en: 'A design studio that builds brands with purpose. It doesn’t stop at an attractive logo: it creates a complete identity that tells a story and connects emotionally with its audience. It studies the market and defines a unique voice and positioning for each company.',
    },
    rows: [['a', 'b', 'c'], ['full']],
  },
  {
    slug: 'nowaste-kitchen',
    n: '03',
    title: 'NoWaste Kitchen',
    listName: 'No Waste Kitchen',
    heading: 'NoWaste\nKitchen',
    color: '#FACD2B',
    category: 'branding',
    tag: { es: '[identidad visual]', en: '[visual identity]' },
    blurb: {
      es: 'Un proyecto de conciencia social enfocado en reducir el desperdicio de alimentos.',
      en: 'A social-awareness project focused on reducing food waste.',
    },
    desc: NOWASTE_DESC,
    rows: [['a', 'b', 'c'], ['full']],
  },
  {
    slug: 'the-hub-dev',
    n: '04',
    title: 'The Hub Dev',
    listName: 'The Hub Dev',
    heading: 'The Hub Dev',
    color: '#8855D9',
    category: 'branding',
    tag: { es: '[identidad visual]', en: '[visual identity]' },
    blurb: {
      es: 'Estudio de desarrollo y programación que combina tecnología, innovación y una estética digital contemporánea.',
      en: 'A software studio that blends technology, innovation and a contemporary digital aesthetic.',
    },
    desc: {
      es: 'Estudio de desarrollo y programación enfocado en crear soluciones digitales modernas mediante una identidad visual tecnológica, minimalista y adaptable a diferentes entornos digitales.',
      en: 'A development studio focused on modern digital solutions, expressed through a technological, minimalist visual identity that adapts to any digital environment.',
    },
    rows: [['a', 'b', 'c'], ['full']],
  },
  {
    slug: 'phi-project',
    n: '05',
    title: 'PHI project',
    listName: 'PHI project UI',
    heading: 'PHI project',
    color: '#6D6ADD',
    category: 'uxui',
    tag: { es: '[interfaz de usuario]', en: '[user interface]' },
    blurb: {
      es: 'Experiencias de servicios GPS mediante interacciones intuitivas y una experiencia visual moderna.',
      en: 'GPS service experiences built on intuitive interactions and a modern visual language.',
    },
    desc: {
      es: 'Empresa de servicios de seguimiento mediante tecnología GPS, atendiendo tanto a empresas como a particulares. Su objetivo primordial fue desarrollar una plataforma accesible para que todas las personas puedan realizar el seguimiento de sus pertenencias de manera efectiva.',
      en: 'A GPS tracking company serving both businesses and individuals. The main goal was to build an accessible platform so anyone can keep track of their belongings effectively.',
    },
    rows: [['full']],
  },
  {
    slug: 'nowaste-ux-ui',
    n: '06',
    title: 'UX / UI NoWaste Kitchen',
    listName: 'No Waste UX / UI',
    heading: 'UX / UI\nNoWaste Kitchen',
    color: '#F3B44A',
    category: 'uxui',
    tag: {
      es: '[interfaz de usuario y diseño de experiencias]',
      en: '[user interface & experience design]',
    },
    blurb: {
      es: 'Una propuesta UX/UI mobile-first creada para ayudar a usuarios a reducir desperdicios de forma simple y dinámica.',
      en: 'A mobile-first UX/UI proposal that helps people cut food waste in a simple, dynamic way.',
    },
    desc: NOWASTE_DESC,
    rows: [['full']],
  },
  {
    slug: 'galeria-3d',
    n: '07',
    title: 'Galería 3D',
    listName: 'Galería 3D',
    heading: 'Galería 3D',
    color: '#27B355',
    category: '3d',
    tag: { es: '[producto y escenario]', en: '[product & environment]' },
    blurb: {
      es: 'Entornos y exploraciones visuales enfocadas en atmósfera, iluminación y narrativa.',
      en: 'Environments and visual explorations focused on atmosphere, lighting and narrative.',
    },
    desc: {
      es: 'Colección de productos y escenarios modelados en 3D con un enfoque visual cinematográfico y detallado, explorando materiales, iluminación, composición y atmósferas digitales. El proyecto reúne diferentes experimentos y renders creados para transmitir realismo, narrativa visual y una estética inmersiva aplicada tanto a objetos como a entornos digitales.',
      en: 'A collection of 3D-modeled products and environments with a cinematic, detailed approach, exploring materials, lighting, composition and digital atmospheres. It gathers experiments and renders made to convey realism, visual storytelling and an immersive aesthetic, applied to objects and environments alike.',
    },
    rows: [['a', 'b', 'c'], ['d', 'e'], ['full']],
  },
];

export const categoryLabel: Record<Category, string> = {
  branding: 'branding',
  uxui: 'ux/ui',
  '3d': '3d',
};
