#!/usr/bin/env bash
# Compila y publica dist/ en la rama gh-pages del GitHub personal
# (felipevesga2003-blip). Usa el token de esa cuenta sin cambiar la cuenta activa de gh.
set -euo pipefail
cd "$(dirname "$0")/.."
npx astro build
TOKEN=$(gh auth token --user felipevesga2003-blip)
cd dist
rm -rf .git
git init -q -b gh-pages
git add -A
git commit -q -m "Publicar $(date '+%Y-%m-%d %H:%M')"
git push -q -f "https://x-access-token:${TOKEN}@github.com/felipevesga2003-blip/portafolio.git" gh-pages
rm -rf .git
echo "Publicado: https://felipevesga2003-blip.github.io/portafolio/"
