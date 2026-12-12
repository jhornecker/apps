#!/usr/bin/env bash
# Proxy Traefik partagé (seul exposé, ports 80/443) : route chaque nom de domaine vers le front du bon client.
#   ./proxy.sh            démarre ou relance le proxy
#   ./proxy.sh logs       journaux en direct
#   ./proxy.sh arreter    arrête le proxy (plus aucun client joignable)
set -euo pipefail
ICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
case "${1:-demarrer}" in
  demarrer) [ -f "$ICI/spawner/dist/cli.js" ] || "$ICI/spawner.sh" construire
            [ -f "$ICI/spawner/.env" ] || { echo "Fichier manquant : $ICI/spawner/.env (modèle : spawner/.env.exemple)" >&2; exit 1; }
            node --env-file="$ICI/spawner/.env" "$ICI/spawner/dist/cli.js" proxy ;;
  logs) docker logs -f --tail 200 cadre-proxy-traefik-1 ;;
  arreter) docker stop cadre-proxy-traefik-1 ;;
  *) echo "Usage : ./proxy.sh [demarrer|logs|arreter]" >&2; exit 1 ;;
esac
