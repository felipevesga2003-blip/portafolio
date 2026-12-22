// @ts-check
import { defineConfig } from 'astro/config';

import sitemap from '@astrojs/sitemap';

// Mientras no haya dominio propio, la web vive en GitHub Pages:
// https://felipevesga2003-blip.github.io/portafolio/
// Con dominio: cambiar `site` y quitar `base`.
export default defineConfig({
  site: 'https://felipevesga2003-blip.github.io',
  base: '/portafolio',
  trailingSlash: 'always',
  build: { format: 'directory' },
  image: { responsiveStyles: false },
  integrations: [sitemap({ filter: (page) => /\/(es|en)\//.test(page) })],
});