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
if [ -f dist/cadre-hub.mjs ]; then
  # Paquet d'installation (VM sans clone) : hub déjà empaqueté ; version des images = celle du paquet, sauf réglage dans .env.
  if ! grep -q '^CADRE_HUB_VERSION_CIBLE=' .env && [ -f ../VERSION ]; then export CADRE_HUB_VERSION_CIBLE="$(cat ../VERSION)"; fi
  case "${1:-demarrer}" in
    demarrer) exec node --env-file=.env dist/cadre-hub.mjs ;;
    diagnostic) shift; exec node --env-file=.env dist/cadre-hub-diagnostic.mjs "$@" ;;
    *) echo "Usage : ./hub.sh [demarrer|diagnostic <client_id> [domaine]]" >&2; exit 1 ;;
  esac
fi
[ -d node_modules ] || npm install
case "${1:-demarrer}" in
  demarrer) npm run essai ;;
  diagnostic) shift; npm run diagnostic -- "$@" ;;
  *) echo "Usage : ./hub.sh [demarrer|diagnostic <client_id> [domaine]]" >&2; exit 1 ;;
esac
