// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// GitHub Pages: https://felipevesga2003-blip.github.io/portafolio/
// Las vistas previas de cada dirección se compilan con BASE=portafolio/v/<nombre>
// (sin barra inicial: Git Bash convierte «/…» en una ruta de Windows). Ver scripts/deploy-preview.sh.
// Con dominio propio: cambiar `site` y `base`.
const raw = process.env.BASE?.replace(/^.*?(portafolio)/, '$1').replace(/^\/+/, '');
const base = raw ? `/${raw}` : '/portafolio';

export default defineConfig({
  site: 'https://felipevesga2003-blip.github.io',
  base,
  trailingSlash: 'always',
  build: { format: 'directory' },
  image: { responsiveStyles: false },
  integrations: [sitemap({ filter: (page) => /\/(es|en)\//.test(page) })],
});
