import type { ImageMetadata } from 'astro';
import type { Lang } from '../lib/paths';

type T = Record<Lang, string>;
export type Category = 'branding' | 'uxui' | '3d';

interface ProjectData {
  slug: string;
  title: string;
  /** Nombre en la guía de canales (como en el Figma). */
  listName: string;
  /** Título en la ficha; `\n` = salto de línea. */
  heading: string;
  /** Subtítulo opcional bajo el título (p. ej. «panadería artesanal»). */
  sub?: T;
  color: string;
  category: Category;
  tag: T;
  blurb: T;
  /** Admite **énfasis** (negrita itálica). */
  desc: T;
  /** Filas de imágenes bajo la cabecera; cada fila se reparte por proporción. */
  rows: string[][];
  /** Texto alternativo por imagen: [es, en]. */
  alt: Record<string, [string, string]>;
  /** Caso completo en Behance. */
  behance?: string;
  /** Galería arrastrable en vez de filas. */
  gallery?: boolean;
  /** Cliente real, proyecto académico o personal (nunca presentar uno como otro). */
  status: Status;
  /** Servicios entregados. */
  services: T[];
  /** Paleta oficial de la marca (fuente en MARCAS.md). `name` vacío si el manual no lo nombra. */
  palette: Swatch[];
  /** Archivos en src/assets/brands/<brand>/ */
  brand?: {
    dir: string;
    logo: string;
    logoLight?: string;
    construction?: { file: string; kind: 'original' | 'analysis' };
  };
}

export type Status = 'client' | 'academic' | 'personal';
export interface Swatch {
  hex: string;
  name?: T;
}

export interface Project extends ProjectData {
  /** Número de orden (01, 02…), según la lista. */
  n: string;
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

export const altText = (p: Project, key: string, lang: Lang) => {
  const a = p.alt[key];
  return a ? a[lang === 'es' ? 0 : 1] : p.title;
};

/** Texto con **énfasis** → HTML seguro. */
export function richText(s: string): string {
  const esc = s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return esc.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
}

const NOWASTE_DESC: T = {
  es: 'Plataforma digital que conecta comercios con excedentes alimentarios y consumidores interesados en adquirir productos de calidad a bajo costo, promoviendo el consumo responsable y la reducción del desperdicio de alimentos.',
  en: 'A digital platform that connects businesses holding surplus food with people looking for quality products at a low cost, encouraging responsible consumption and less food waste.',
};

const list: ProjectData[] = [
  {
    slug: 'mamacuchi',
    title: 'MamaCuchi',
    listName: 'MamaCuchi',
    heading: 'MamaCuchi',
    sub: { es: 'panadería artesanal', en: 'artisan bakery' },
    color: '#E8C97A',
    category: 'branding',
    status: 'client',
    services: [{ es: 'Identidad visual', en: 'Visual identity' }, { es: 'Empaques', en: 'Packaging' }, { es: 'Señalética', en: 'Signage' }, { es: 'Uniformes', en: 'Uniforms' }, { es: 'Propuesta de espacio', en: 'Space proposal' }],
    palette: [{ hex: '#E8C97A', name: { es: 'Miel', en: 'Honey' } }, { hex: '#C8813A', name: { es: 'Terracota', en: 'Terracotta' } }, { hex: '#3B2A1A', name: { es: 'Cacao', en: 'Cocoa' } }, { hex: '#F5EDD8', name: { es: 'Crema', en: 'Cream' } }, { hex: '#A0856A', name: { es: 'Arena', en: 'Sand' } }],
    brand: { dir: 'mamacuchi', logo: 'logo.svg' },
    tag: { es: '[identidad visual]', en: '[visual identity]' },
    blurb: {
      es: 'Panadería artesanal: marca, empaques, señalética y espacio con el sabor de lo hecho a mano.',
      en: 'Artisan bakery: brand, packaging, signage and space with the taste of handmade.',
    },
    desc: {
      es: 'El concepto era **«el sabor de lo hecho a mano»**. Antes de diseñar nada, me tomé en cuenta qué hace especial a un pan de masa madre: **el tiempo, el trabajo manual, los ingredientes reales**. Ninguna de esas cosas se explica con palabras, tenían que sentirse. De ahí definí tres ideas que debía transmitir toda la marca: **artesanal, tradicional y cercana**. Cada decisión visual (color, textura, trazo) se probó contra esas tres palabras antes de darla por buena. A partir de ahí desarrollé el sistema completo: logo, señalética y uniformes, y también el diseño de los empaques de productos y una propuesta para el espacio físico del local, para que la calidez de la marca en papel se sintiera igual al entrar a comprar el pan.',
      en: 'The concept was **“the taste of handmade”**. Before designing anything, I looked at what makes sourdough bread special: **time, handwork, real ingredients**. None of that can be explained in words; it had to be felt. From there I defined three ideas the whole brand had to convey: **artisanal, traditional and warm**. Every visual decision (color, texture, stroke) was tested against those three words before it was approved. Then I built the complete system: logo, signage and uniforms, plus the product packaging and a proposal for the shop itself, so the warmth of the brand on paper would feel the same when you walk in to buy bread.',
    },
    rows: [['a', 'b'], ['c', 'd'], ['e', 'f'], ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7'], ['full']],
    alt: {
      m1: ['Vaso de café humeante de MamaCuchi junto a un pan', 'Steaming MamaCuchi coffee cup next to bread'],
      m2: ['Bolsa kraft de MamaCuchi con panes sobre madera', 'MamaCuchi kraft bag with loaves on wood'],
      m3: ['Pan de chocolate sobre servilleta kraft de MamaCuchi', 'Chocolate bread on a MamaCuchi kraft napkin'],
      m4: ['Vitrina de la panadería de noche con el logo de MamaCuchi', 'Bakery window at night with the MamaCuchi logo'],
      m5: ['Afiche «Trae tu taza» de MamaCuchi', 'MamaCuchi “Bring your cup” poster'],
      m6: ['Tablero de identidad de marca de MamaCuchi', 'MamaCuchi brand identity board'],
      m7: ['Baguette en bolsa de papel de MamaCuchi', 'Baguette in a MamaCuchi paper bag'],
      hero: ['Fachada nocturna de la panadería MamaCuchi con la vitrina iluminada', 'MamaCuchi bakery storefront at night with a lit window'],
      a: ['Patrón de panes ilustrados sobre amarillo con el logo de MamaCuchi', 'Illustrated bread pattern on yellow with the MamaCuchi logo'],
      b: ['Panes envueltos en papel con el sello de MamaCuchi', 'Loaves wrapped in paper with the MamaCuchi seal'],
      c: ['Letrero de baños de la panadería sobre un muro de ladrillo', 'Restroom sign of the bakery on a brick wall'],
      d: ['Vaso de papel con el patrón y el logo de MamaCuchi', 'Paper cup with the MamaCuchi pattern and logo'],
      e: ['Cajas de pan con ventana y la marca MamaCuchi', 'Windowed bread boxes branded MamaCuchi'],
      f: ['Póster «Pan de masa madre» en la panadería', '“Sourdough bread” poster inside the bakery'],
      full: ['Pan de masa madre junto al papel de envoltura con el patrón de la marca', 'Sourdough loaf next to wrapping paper with the brand pattern'],
    },
    behance: 'https://www.behance.net/gallery/254243947/Mamacuchi-Panaderia-Artesanal',
  },
  {
    slug: 'serava-studio',
    title: 'serava studio',
    listName: 'serava studio',
    heading: 'serava studio',
    color: '#CCBC9C',
    category: 'branding',
    status: 'client',
    services: [{ es: 'Identidad visual', en: 'Visual identity' }, { es: 'Versiones de color', en: 'Color versions' }, { es: 'Patrón', en: 'Pattern' }],
    palette: [{ hex: '#1D1713' }, { hex: '#CCBC9C' }, { hex: '#876B4E' }, { hex: '#DCD6CA' }, { hex: '#313008' }, { hex: '#7D864E' }],
    brand: { dir: 'serava', logo: 'logo.svg', logoLight: 'logo-light.svg', construction: { file: 'construccion.svg', kind: 'original' } },
    tag: { es: '[identidad visual]', en: '[visual identity]' },
    blurb: {
      es: 'Inmobiliaria moderna enfocada en el diseño funcional, la presentación premium de propiedades y la valorización.',
      en: 'A modern real-estate brand focused on functional design, premium property presentation and value growth.',
    },
    desc: {
      es: 'Plataforma dedicada a la comercialización de predios (casas, apartamentos y lotes) ofreciendo un acompañamiento integral y transparente durante todo el proceso. Además, cuenta con un servicio complementario de remodelación y revalorización de espacios, que permite potenciar el atractivo y el valor de cada propiedad.',
      en: 'A platform for selling property (houses, apartments and plots) that offers full, transparent support throughout the whole process. It also provides a complementary remodeling and revaluation service that boosts the appeal and value of every property.',
    },
    rows: [['a', 'b', 'c'], ['m1', 'm2', 'm3', 'm4', 'm5', 'm6'], ['full']],
    alt: {
      m1: ['Portada del manual de identidad de serava studio', 'Cover of the serava studio identity manual'],
      m2: ['Lámina de construcción del isotipo de serava', 'serava symbol construction spread'],
      m3: ['Variaciones del logotipo de serava studio', 'serava studio logo variations'],
      m4: ['Paleta de color de serava studio: café umbral, roble seco, beige natural, marfil cálido', 'serava studio colour palette'],
      m5: ['Tipografía principal Mont en el manual de serava', 'Mont, the primary typeface in the serava manual'],
      m6: ['Patrón de la S de serava en tono roble', 'serava S pattern in oak tone'],
      hero: ['Logotipo de serava studio sobre textura café', 'serava studio logo on a brown texture'],
      a: ['Tubo de planos con el logo de serava studio', 'Blueprint tube with the serava studio logo'],
      b: ['Isotipo de serava en relieve sobre un muro de concreto', 'serava symbol in relief on a concrete wall'],
      c: ['Libro con el logo de serava studio en tapa dorada', 'Book with the serava studio logo on a gold cover'],
      full: ['Presentación de serava studio en la pantalla de un escenario', 'serava studio presentation on a stage screen'],
    },
    behance: 'https://www.behance.net/gallery/249441145/Serava-Studio-Real-estate-branding',
  },
  {
    slug: 'tr3s-studio',
    title: 'TR3S studio',
    listName: 'TR3S studio',
    heading: 'TR3S studio',
    color: '#4C5CF4',
    category: 'branding',
    status: 'client',
    services: [{ es: 'Identidad visual', en: 'Visual identity' }, { es: 'Sistema de símbolo', en: 'Symbol system' }],
    palette: [{ hex: '#3544D5' }, { hex: '#1D4A4A' }, { hex: '#F47B57' }, { hex: '#93D2BC' }, { hex: '#089295' }],
    brand: { dir: 'tr3s', logo: 'logo.svg' },
    tag: { es: '[identidad visual]', en: '[visual identity]' },
    blurb: {
      es: 'Estudio de diseño enfocado en trabajos de branding, con una estética moderna y minimalista.',
      en: 'A design studio focused on branding work, with a modern, minimalist aesthetic.',
    },
    desc: {
      es: 'Estudio de diseño que construye marcas con propósito. No se limita a diseñar un logo atractivo; crea una identidad completa que cuente una historia y conecte emocionalmente con el público. Analiza el mercado y define una voz y un posicionamiento único para la empresa.',
      en: 'A design studio that builds brands with purpose. It doesn’t stop at an attractive logo: it creates a complete identity that tells a story and connects emotionally with its audience. It studies the market and defines a unique voice and positioning for each company.',
    },
    rows: [['a', 'b', 'c'], ['m1', 'm2', 'm3', 'm4', 'm5'], ['full']],
    alt: {
      m1: ['Afiche de TR3S Studio con dados sobre un muro de concreto', 'TR3S Studio poster with dice on a concrete wall'],
      m2: ['Fachada nocturna de TR3S Studio con el dado azul', 'TR3S Studio façade at night with the blue die'],
      m3: ['Portada del portafolio de servicios de TR3S Studio', 'Cover of the TR3S Studio services portfolio'],
      m4: ['Índice del portafolio de servicios con el patrón hexagonal', 'Services portfolio index with the hexagon pattern'],
      m5: ['Lámina azul de TR3S Studio con el dado', 'TR3S Studio blue spread with the die'],
      hero: ['Logotipo de TR3S studio con un dado azul sobre patrón hexagonal', 'TR3S studio logo with a blue die on a hexagon pattern'],
      a: ['Logo de TR3S studio en blanco sobre azul', 'TR3S studio logo in white on blue'],
      b: ['Papelería de TR3S studio: hojas, sobres y tarjetas', 'TR3S studio stationery: letterheads, envelopes and cards'],
      c: ['Cuaderno con la marca TR3S studio', 'Notebook branded TR3S studio'],
      full: ['Letrero iluminado de TR3S studio en la fachada del estudio', 'Lit TR3S studio sign on the studio façade'],
    },
  },
  {
    slug: 'nowaste-kitchen',
    title: 'NoWaste Kitchen',
    listName: 'No Waste Kitchen',
    heading: 'NoWaste\nKitchen',
    color: '#FACD2B',
    category: 'branding',
    status: 'academic',
    services: [{ es: 'Identidad visual', en: 'Visual identity' }, { es: 'Aplicaciones', en: 'Applications' }],
    palette: [{ hex: '#FFE138' }, { hex: '#BA7F11' }, { hex: '#4B4C40' }, { hex: '#1DBF47' }],
    brand: { dir: 'nowaste', logo: 'logo.svg' },
    tag: { es: '[identidad visual]', en: '[visual identity]' },
    blurb: {
      es: 'Un proyecto de conciencia social enfocado en reducir el desperdicio de alimentos.',
      en: 'A social-awareness project focused on reducing food waste.',
    },
    desc: NOWASTE_DESC,
    rows: [['a', 'b', 'c'], ['m1', 'm2', 'm3'], ['full']],
    alt: {
      m1: ['Bolsa kraft de NoWaste Kitchen con el logo de la cáscara', 'NoWaste Kitchen kraft bag with the peel logo'],
      m2: ['Fachada moderna de NoWaste Kitchen', 'Modern NoWaste Kitchen façade'],
      m3: ['Mujer caminando con una bolsa de NoWaste Kitchen', 'Woman walking with a NoWaste Kitchen bag'],
      hero: ['Póster de NoWaste Kitchen en un muro de concreto', 'NoWaste Kitchen poster on a concrete wall'],
      a: ['Caja de entrega amarilla de NoWaste Kit', 'Yellow NoWaste Kit delivery box'],
      b: ['Repartidor en bicicleta con la maleta de NoWaste Kitchen', 'Bike courier carrying a NoWaste Kitchen bag'],
      c: ['Camión de reparto con la marca NoWaste Kitchen', 'Delivery truck branded NoWaste Kitchen'],
      full: ['Valla publicitaria de NoWaste Kitchen', 'NoWaste Kitchen billboard'],
    },
  },
  {
    slug: 'the-hub-dev',
    title: 'The Hub Dev',
    listName: 'The Hub Dev',
    heading: 'The Hub Dev',
    color: '#8855D9',
    category: 'branding',
    status: 'client',
    services: [{ es: 'Identidad visual', en: 'Visual identity' }, { es: 'Construcción', en: 'Construction' }, { es: 'Variantes', en: 'Variants' }],
    palette: [{ hex: '#2E104D', name: { es: 'Morado profundo', en: 'Deep purple' } }, { hex: '#FF5C00', name: { es: 'Naranja', en: 'Orange' } }, { hex: '#F2F0EF', name: { es: 'Blanco hueso', en: 'Off-white' } }, { hex: '#171717', name: { es: 'Gris oscuro', en: 'Dark gray' } }],
    brand: { dir: 'hubdev', logo: 'logo.svg', logoLight: 'logo-light.svg', construction: { file: 'construccion.png', kind: 'original' } },
    tag: { es: '[identidad visual]', en: '[visual identity]' },
    blurb: {
      es: 'Estudio de desarrollo y programación que combina tecnología, innovación y una estética digital contemporánea.',
      en: 'A software studio that blends technology, innovation and a contemporary digital aesthetic.',
    },
    desc: {
      es: 'Estudio de desarrollo y programación enfocado en crear soluciones digitales modernas mediante una identidad visual tecnológica, minimalista y adaptable a diferentes entornos digitales.',
      en: 'A development studio focused on modern digital solutions, expressed through a technological, minimalist visual identity that adapts to any digital environment.',
    },
    rows: [['a', 'b', 'c'], ['m1', 'm2'], ['full']],
    alt: {
      m1: ['Valla de The Hub Dev en una estación de metro', 'The Hub Dev billboard in a metro station'],
      m2: ['Página de inicio de la web de The Hub Dev', 'The Hub Dev website landing page'],
      hero: ['Póster vertical de The Hub Dev', 'Vertical The Hub Dev poster'],
      a: ['Cuaderno y taza con el logo de The Hub Dev', 'Notebook and mug with the The Hub Dev logo'],
      b: ['Letrero de The Hub Dev en una fachada de ladrillo', 'The Hub Dev sign on a brick façade'],
      c: ['Credencial con la marca The Hub Dev', 'ID badge branded The Hub Dev'],
      full: ['Letrero de The Hub Dev en una oficina', 'The Hub Dev sign inside an office'],
    },
    behance: 'https://www.behance.net/gallery/213606959/The-hub-dev-Branding',
  },
  {
    slug: 'phi-project',
    title: 'PHI project',
    listName: 'PHI project UI',
    heading: 'PHI project',
    color: '#6D6ADD',
    category: 'uxui',
    status: 'client',
    services: [{ es: 'Diseño de interfaz web', en: 'Web interface design' }, { es: 'Experiencia de usuario', en: 'User experience' }],
    palette: [{ hex: '#3834B8' }, { hex: '#6460EC' }, { hex: '#3048AC' }, { hex: '#F4F4F4' }],
    brand: { dir: 'phi', logo: 'logo-light.svg', logoLight: 'logo-light.svg' },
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
    alt: {
      hero: ['Mano sosteniendo un celular con la app de PHI project', 'Hand holding a phone with the PHI project app'],
      full: ['Laptop con la web del servicio GPS de PHI project', 'Laptop showing the PHI project GPS service website'],
    },
    behance: 'https://www.behance.net/gallery/187389603/PHI-Poject-Branding-UX-UI',
  },
  {
    slug: 'nowaste-ux-ui',
    title: 'UX / UI NoWaste Kitchen',
    listName: 'No Waste UX / UI',
    heading: 'UX / UI\nNoWaste Kitchen',
    color: '#F3B44A',
    category: 'uxui',
    status: 'academic',
    services: [{ es: 'App móvil', en: 'Mobile app' }, { es: 'Experiencia de usuario', en: 'User experience' }],
    palette: [{ hex: '#F3B44A' }, { hex: '#101010' }, { hex: '#FFFFFF' }],
    brand: { dir: 'nowaste', logo: 'logo.svg' },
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
    alt: {
      hero: ['Mano sosteniendo un celular con la app de NoWaste Kitchen', 'Hand holding a phone with the NoWaste Kitchen app'],
      full: ['Pantallas de la app NoWaste Kitchen sobre fondo amarillo', 'NoWaste Kitchen app screens on a yellow background'],
    },
  },
  {
    slug: 'galeria-3d',
    title: 'Galería 3D',
    listName: 'Galería 3D',
    heading: 'Galería 3D',
    color: '#27B355',
    category: '3d',
    status: 'personal',
    services: [{ es: 'Modelado 3D', en: '3D modeling' }, { es: 'Iluminación y render', en: 'Lighting and rendering' }],
    palette: [],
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
    gallery: true,
    alt: {
      hero: ['Render de una botella de whisky y un vaso con hielo', 'Render of a whisky bottle and a glass with ice'],
      a: ['Modelo 3D en arcilla de la botella y el vaso', 'Clay 3D model of the bottle and glass'],
      b: ['Render de un control de videojuego con cable', 'Render of a corded game controller'],
      c: ['Escena nocturna de una casa iluminada', 'Night scene of a lit house'],
      d: ['Detalle nocturno de vegetación junto a una casa', 'Night detail of plants beside a house'],
      e: ['Calle nocturna con una casa y un carro antiguo', 'Night street with a house and a vintage car'],
      full: ['Cabaña nevada con un carro cubierto de nieve', 'Snowy cabin with a snow-covered car'],
    },
  },
];

export const projects: Project[] = list.map((p, i) => ({ ...p, n: String(i + 1).padStart(2, '0') }));

export const categoryLabel: Record<Category, string> = {
  branding: 'branding',
  uxui: 'ux/ui',
  '3d': '3d',
};

/** Otros trabajos publicados en Behance que no tienen ficha propia. */
export const behanceExtra = [{ title: 'Logofolio', url: 'https://www.behance.net/gallery/123686957/Logofolio' }];

/** SVG de marca en línea (para animar la construcción y recolorear con CSS).
 *  Los estilos internos (.cls-1…) se pasan a atributos para que no choquen entre SVG. */
const brandSvgs = import.meta.glob<string>('/src/assets/brands/*/*.svg', { eager: true, query: '?raw', import: 'default' });
export function brandSvg(dir: string, file: string): string {
  const s = brandSvgs[`/src/assets/brands/${dir}/${file}`];
  if (!s) throw new Error(`Falta el SVG de marca ${dir}/${file}`);
  return cleanSvg(s);
}

/** Limpia un SVG para insertarlo en línea junto a otros: estilos internos a atributos,
 *  sin ids ni tamaño fijo. */
export function cleanSvg(raw: string): string {
  let s = raw;
  // reglas tipo «.cls-1, .cls-2 { fill: none; }»: cada clase del grupo recibe la declaración
  const rules: Record<string, string> = {};
  const css = s.match(/<style[^>]*>([\s\S]*?)<\/style>/)?.[1] ?? '';
  for (const m of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    const decl = m[2].replace(/\s+/g, ' ').trim().replace(/;$/, '');
    for (const sel of m[1].split(',')) {
      const cls = sel.trim().match(/^\.([\w-]+)$/)?.[1];
      if (cls) rules[cls] = rules[cls] ? `${rules[cls]};${decl}` : decl;
    }
  }
  s = s
    .replace(/<\?xml[^>]*>/, '')
    .replace(/<style[\s\S]*?<\/style>/g, '')
    .replace(/<defs>\s*<\/defs>/g, '')
    .replace(/\sclass="([^"]+)"/g, (_, cls: string) => {
      const st = cls.split(/\s+/).map((c) => rules[c] ?? '').filter(Boolean).join(';');
      return st ? ` style="${st}"` : '';
    })
    .replace(/\s(id|data-name)="[^"]*"/g, '')
    .replace(/<svg([^>]*?)\s(?:width|height)="[^"]*"/g, '<svg$1')
    .replace(/<svg([^>]*?)\s(?:width|height)="[^"]*"/g, '<svg$1');
  return s.trim();
}

/** Imágenes rasterizadas de marca (construcciones que dependen de recortes del PDF). */
const brandPngs = import.meta.glob<ImageMetadata>('/src/assets/brands/*/*.png', { eager: true, import: 'default' });
export function brandPng(dir: string, file: string): ImageMetadata {
  const m = brandPngs[`/src/assets/brands/${dir}/${file}`];
  if (!m) throw new Error(`Falta la imagen de marca ${dir}/${file}`);
  return m;
}

/** viewBox [x, y, w, h] del SVG de marca. */
export function brandViewBox(dir: string, file: string): [number, number, number, number] {
  const m = brandSvg(dir, file).match(/viewBox="([^"]+)"/);
  if (!m) throw new Error(`Sin viewBox: ${dir}/${file}`);
  const v = m[1].trim().split(/[\s,]+/).map(Number);
  return [v[0], v[1], v[2], v[3]];
}

export const statusLabel: Record<Status, T> = {
  client: { es: 'Cliente real', en: 'Real client' },
  academic: { es: 'Proyecto académico', en: 'Academic project' },
  personal: { es: 'Proyecto personal', en: 'Personal project' },
};
