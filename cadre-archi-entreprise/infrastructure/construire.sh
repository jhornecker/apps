#!/usr/bin/env bash
# Construit tout ce qu'il faut après un git pull : les 4 images Docker (tag « local »), le spawner et le hub.
#   ./construire.sh             construit tout
#   ./construire.sh --appliquer construit tout, puis recrée les stacks des clients avec les nouvelles images
#   ./construire.sh --outils    spawner et hub seulement (quelques secondes, sans les images)
# Les images se construisent depuis cadre-archi-entreprise/ (un cran au-dessus de ce dossier).
set -euo pipefail
ICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEPOT="$(cd "$ICI/.." && pwd)"

if [ "${1:-}" != "--outils" ]; then
  echo "== Images Docker (depuis $DEPOT)"
  cd "$DEPOT"
  docker build -t ghcr.io/jhornecker/cadre-api:local   -f packages/api/Dockerfile .
  docker build -t ghcr.io/jhornecker/cadre-front:local -f packages/front/Dockerfile .
  docker build -t ghcr.io/jhornecker/cadre-mcp:local   -f packages/mcp/Dockerfile .
  docker build -t ghcr.io/jhornecker/cadre-rendu:local services/rendu-python
fi

echo "== Spawner"
cd "$ICI/spawner" && npm install --silent && npm run build --silent
echo "== Hub"
cd "$ICI/hub" && npm install --silent

if [ "${1:-}" = "--appliquer" ]; then
  echo "== Application aux clients"
  "$ICI/spawner.sh" appliquer-tout
elif [ "${1:-}" != "--outils" ]; then
  echo "Fini. Pour passer les clients sur les nouvelles images : ./spawner.sh appliquer-tout"
fi
