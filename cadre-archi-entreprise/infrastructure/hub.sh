#!/usr/bin/env bash
# Hub des clients (http://localhost:3100). Lit hub/.env (modèle : hub/.env.exemple).
#   ./hub.sh              démarre le hub (Ctrl+C pour l'arrêter)
#   ./hub.sh diagnostic <client_id> [domaine]   vérifie les droits Graph du hub
set -euo pipefail
HUB="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/hub"
if [ ! -f "$HUB/.env" ]; then
  echo "Fichier manquant : $HUB/.env" >&2
  echo "  cp $HUB/.env.exemple $HUB/.env  puis le compléter (valeurs de l'appli « Cadre hub »)." >&2
  exit 1
fi
cd "$HUB"
[ -d node_modules ] || npm install
case "${1:-demarrer}" in
  demarrer) npm run essai ;;
  diagnostic) shift; npm run diagnostic -- "$@" ;;
  *) echo "Usage : ./hub.sh [demarrer|diagnostic <client_id> [domaine]]" >&2; exit 1 ;;
esac
