/* Logofolio: marcas pequeñas que no tienen capítulo propio.
 * PENDIENTE: Felipe debe confirmar que los seis son trabajo suyo antes de publicar en la raíz. */
import type { ImageMetadata } from 'astro';
import { cleanSvg } from './projects';

const svgs = import.meta.glob<string>('/src/assets/logofolio/*.svg', { eager: true, query: '?raw', import: 'default' });
const pngs = import.meta.glob<ImageMetadata>('/src/assets/logofolio/*.png', { eager: true, import: 'default' });

export interface Logo {
  name: string;
  svg?: string;
  png?: ImageMetadata;
  /** Escala óptica: los logos compactos necesitan más tamaño para pesar igual. */
  scale?: number;
}

const entry = (name: string, file: string, scale = 1): Logo => {
  const key = `/src/assets/logofolio/${file}`;
  if (file.endsWith('.png')) {
    if (!pngs[key]) throw new Error(`Falta ${file}`);
    return { name, png: pngs[key], scale };
  }
  if (!svgs[key]) throw new Error(`Falta ${file}`);
  return { name, svg: cleanSvg(svgs[key]), scale };
};

export const logos: Logo[] = [
  entry('APEX Intel Agency', 'apex.svg'),
  entry('Diabetter', 'diabetter.svg'),
  entry('Sembrando Gigantes', 'sembrando-gigantes.svg'),
  entry('Mi Ciudad a Mordiscos', 'mi-ciudad-a-mordiscos.svg'),
  entry('Renew Car Wash', 'renew.png', 1.05),
  entry('SmartCup', 'smartcup.svg', 0.9),
];
