# Portafolio · Felipe Vesga

Web del portafolio 2026 (concepto «Felipe TV»: la web es un canal; cada proyecto, un canal).

- `npm run dev` → http://localhost:4321/portafolio/
- `bash scripts/deploy.sh` → compila y publica en GitHub Pages (rama `gh-pages`).

Stack: Astro · GSAP · Lenis · (Three.js en fases siguientes).
Contenido: `src/data/projects.ts` (proyectos ES/EN) y `src/data/i18n.ts` (textos).
Imágenes: `src/assets/projects/<slug>/` (hero, a, b, c…, full).

Tipografías: Inter (OFL) e Iosevka Charon (OFL) por Fontsource. **AM Futurismo** (Alessandro Bombieri / CAST,
Adobe Fonts) por el proyecto web «Portafolio» (kit `brr1kiy`). Ojo: su «Ñ» no trae virgulilla; en titulares
usar `<span class="ntilde">N</span>`.

Proyectos: el orden de `projects` define el número de canal. `behance` añade el botón al caso completo y
`gallery: true` cambia las filas por la galería arrastrable.

Teclado: ← → canal, 1–8 ir al canal, 0 guía, ↑↑↓↓←→←→BA señal perdida.
