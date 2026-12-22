# Portafolio · Felipe Vesga

Web del portafolio 2026 (concepto «Felipe TV»: la web es un canal; cada proyecto, un canal).

- `npm run dev` → http://localhost:4321/portafolio/
- `bash scripts/deploy.sh` → compila y publica en GitHub Pages (rama `gh-pages`).

Stack: Astro · GSAP · Lenis · (Three.js en fases siguientes).
Contenido: `src/data/projects.ts` (proyectos ES/EN) y `src/data/i18n.ts` (textos).
Imágenes: `src/assets/projects/<slug>/` (hero, a, b, c…, full).

Tipografías: Inter (OFL) e Iosevka Charon (OFL) por Fontsource. **AM Futurismo** (Rian Hughes, Adobe Fonts):
en local se usa la fuente activada en Creative Cloud; para producción, crear un proyecto web en
Adobe Fonts y poner su ID en `.env` como `PUBLIC_TYPEKIT_ID=xxxxxxx`.
