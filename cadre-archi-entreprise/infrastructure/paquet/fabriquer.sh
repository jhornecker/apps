#!/usr/bin/env bash
# Fabrique le paquet d'installation d'une VM, sans le code source de Cadre :
#   spawner et hub en un fichier JavaScript chacun (esbuild), chart Helm, scripts, exemples, README.
#   ./paquet/fabriquer.sh <version> [dossier-de-sortie]     (défaut : paquet/sortie/)
# Sortie : <sortie>/cadre-installation/ (arborescence du paquet) et cadre-installation-<version>.tar.gz (+ .sha256).
# Lancé par la CI (.github/workflows/cadre-publication.yml) ; se lance aussi à la main pour vérifier.
# Rien de secret n'entre dans le paquet : seuls les .env.exemple, jamais les .env.
set -euo pipefail
ICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
INFRA="$(cd "$ICI/.." && pwd)"
VERSION="${1:?Usage : ./paquet/fabriquer.sh <version> [dossier-de-sortie]}"
[[ "$VERSION" =~ ^[0-9A-Za-z][0-9A-Za-z._-]{0,63}$ ]] || { echo "Version invalide : $VERSION" >&2; exit 1; }
SORTIE="$(mkdir -p "${2:-$ICI/sortie}" && cd "${2:-$ICI/sortie}" && pwd)"
P="$SORTIE/cadre-installation"
ESBUILD="esbuild@0.24.2"

rm -rf "$P" && mkdir -p "$P/spawner/dist" "$P/hub/dist" "$P/k8s"
for d in spawner hub; do
  [ -d "$INFRA/$d/node_modules" ] || (cd "$INFRA/$d" && npm ci --silent)
done

# Les dépendances CommonJS (fastify, pino…) appellent require() : on le recrée dans la sortie ESM.
ENTETE='import { createRequire as __cadreRequire } from "node:module"; const require = __cadreRequire(import.meta.url);'
empaqueter() {   # empaqueter <dossier du paquet npm> <entrée> <sortie>
  (cd "$1" && npx --yes "$ESBUILD" "$2" --bundle --platform=node --target=node22 --format=esm \
    --banner:js="$ENTETE" --legal-comments=none --log-level=warning --outfile="$3")
}
echo "== Spawner"
# Garder dist/cli.js : le chart par défaut est cherché à ../../k8s/cadre depuis ce fichier, et les scripts l'attendent là.
empaqueter "$INFRA/spawner" src/cli.ts "$P/spawner/dist/cli.js"
echo "== Hub"
empaqueter "$INFRA/hub" src/serveur.ts "$P/hub/dist/cadre-hub.mjs"
empaqueter "$INFRA/hub" scripts/diagnostic-annuaire.ts "$P/hub/dist/cadre-hub-diagnostic.mjs"

echo "== Chart, scripts, exemples"
cp -R "$INFRA/k8s/cadre" "$P/k8s/cadre"
cp "$INFRA/k8s/README.md" "$INFRA/k8s/essai-isolation.sh" "$P/k8s/"
cp -R "$INFRA/exemples" "$P/exemples"
cp "$INFRA/spawner/.env.exemple" "$P/spawner/.env.exemple"
cp "$INFRA/hub/.env.exemple" "$P/hub/.env.exemple"
cp "$INFRA/deployer.sh" "$INFRA/spawner.sh" "$INFRA/proxy.sh" "$INFRA/hub.sh" "$P/"
cp "$INFRA/REFERENCE.md" "$P/"
cp "$ICI/README-VM.md" "$P/README.md"
cp "$INFRA/.gitignore" "$P/.gitignore"
echo "$VERSION" > "$P/VERSION"
chmod +x "$P"/*.sh "$P/k8s/essai-isolation.sh"

# Garde-fou : aucun fichier de secret ne doit partir.
if find "$P" \( -name '.env' -o -name '*.pem' -o -name '*.key' -o -name 'keys.txt' -o -name 'secrets.yaml' -o -name '*.dec.yaml' \) | grep -q .; then
  echo "Fichier sensible trouvé dans le paquet : arrêt." >&2; exit 1
fi

echo "== Archive"
ARCHIVE="cadre-installation-$VERSION.tar.gz"
(cd "$SORTIE" && tar -czf "$ARCHIVE" cadre-installation && sha256sum "$ARCHIVE" > "$ARCHIVE.sha256")
echo "Paquet : $SORTIE/$ARCHIVE"
