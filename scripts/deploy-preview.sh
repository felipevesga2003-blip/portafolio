#!/usr/bin/env bash
# Publica una vista previa de una dirección en GitHub Pages sin tocar la web principal:
#   bash scripts/deploy-preview.sh manual   →  https://felipevesga2003-blip.github.io/portafolio/v/manual/
set -euo pipefail
NAME="${1:?Uso: deploy-preview.sh <nombre>}"
cd "$(dirname "$0")/.."
OUT="dist-preview-$NAME"
BASE="/portafolio/v/$NAME" npx astro build --outDir "$OUT"
TOKEN=$(gh auth token --user felipevesga2003-blip)
REMOTE="https://x-access-token:${TOKEN}@github.com/felipevesga2003-blip/portafolio.git"
TMP=$(mktemp -d)
git clone -q --depth 1 --branch gh-pages "$REMOTE" "$TMP"
rm -rf "$TMP/v/$NAME"
mkdir -p "$TMP/v/$NAME"
cp -r "$OUT"/. "$TMP/v/$NAME/"
touch "$TMP/.nojekyll"
cd "$TMP"
git add -A
git -c user.name="$(git -C "$OLDPWD" config user.name)" -c user.email="$(git -C "$OLDPWD" config user.email)" commit -q -m "Vista previa $NAME $(date '+%Y-%m-%d %H:%M')" || echo "sin cambios"
git push -q "$REMOTE" gh-pages
cd - >/dev/null
rm -rf "$TMP" "$OUT"
echo "Publicado: https://felipevesga2003-blip.github.io/portafolio/v/$NAME/"
