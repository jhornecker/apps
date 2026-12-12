#!/usr/bin/env bash
# Spawner Cadre : pilote les stacks des clients (Docker). Lit spawner/.env (modèle : spawner/.env.exemple).
#   ./spawner.sh aide        liste des commandes
set -euo pipefail
ICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SPAWNER="$ICI/spawner"

aide() {
  cat <<'TXT'
Usage : ./spawner.sh <commande> [arguments]

Au quotidien
  veiller                      boucle du hub : traite les demandes du hub (laisser tourner dans un terminal)
  etat [<code>]                état des clients (santé des briques) ; sans code : tous
  liste                        stacks Docker en cours (docker compose ls)
  logs <code> [brique]         journaux en direct ; brique = api (défaut), front, rendu-python, mcp
  env <code>                   variables CADRE_* reçues par l'API du client (sans les secrets)

Cycle de vie d'un client
  creer <client.yaml> <secrets.enc.yaml>   crée et démarre un client (sans passer par le hub)
  appliquer <code>             ré-applique client.yaml (après une modif ou de nouvelles images) ; répare un 404 Traefik
  appliquer-tout               appliquer pour tous les clients
  arreter <code>               arrête la stack (données gardées)
  demarrer <code>              redémarre la stack
  sauvegarder <code>           archive le référentiel dans <registre>/sauvegardes/<code>/
  mettre-a-jour <code> <version>   change de version (images publiées sur GHCR seulement)
  supprimer <code>             IRRÉVERSIBLE : sauvegarde, confirmation, suppression

Installation
  construire                   compile le spawner (après un git pull)
  images                       = ./construire.sh (images Docker + spawner + hub)

Le proxy et le hub ont leurs propres scripts : ./proxy.sh et ./hub.sh
TXT
}

exiger_env() {
  if [ ! -f "$SPAWNER/.env" ]; then
    echo "Fichier manquant : $SPAWNER/.env" >&2
    echo "  cp $SPAWNER/.env.exemple $SPAWNER/.env  puis le compléter (chemins absolus)." >&2
    exit 1
  fi
}
construire() { (cd "$SPAWNER" && { [ -d node_modules ] || npm install; } && npm run build --silent); }
cli() {
  exiger_env
  [ -f "$SPAWNER/dist/cli.js" ] || construire
  node --env-file="$SPAWNER/.env" "$SPAWNER/dist/cli.js" "$@"
}
racine() { exiger_env; sed -n 's/^CADRE_SPAWNER_RACINE=//p' "$SPAWNER/.env" | tail -1; }
codes() { local r; r="$(racine)"; ls "$r/clients" 2>/dev/null || true; }
exiger_code() { if [ -z "${1:-}" ]; then echo "Code du client manquant. Clients : $(codes | tr '\n' ' ')" >&2; exit 1; fi; }

commande="${1:-aide}"; shift || true
case "$commande" in
  aide|-h|--help) aide ;;
  veiller) cli veiller "$@" ;;
  etat) cli etat "$@" --ecrire ;;
  liste) docker compose ls ;;
  logs) exiger_code "${1:-}"; docker logs -f --tail 200 "cadre-$1-${2:-api}-1" ;;
  env) exiger_code "${1:-}"; docker exec "cadre-$1-api-1" printenv | grep '^CADRE_' | grep -viE 'SECRET|CLE|JETON|MOT_DE_PASSE' | sort ;;
  creer)
    [ $# -eq 2 ] || { echo "Usage : ./spawner.sh creer <client.yaml> <secrets.enc.yaml>" >&2; exit 1; }
    cli creer "$1" --secrets "$2" ;;
  appliquer|arreter|demarrer|sauvegarder|supprimer) exiger_code "${1:-}"; cli "$commande" "$1" ;;
  appliquer-tout) echec=0; for c in $(codes); do echo "== $c"; cli appliquer "$c" || echec=1; done; exit $echec ;;
  mettre-a-jour) [ $# -eq 2 ] || { echo "Usage : ./spawner.sh mettre-a-jour <code> <version>" >&2; exit 1; }; cli mettre-a-jour "$1" "$2" ;;
  construire) construire ;;
  images) [ -f "$ICI/construire.sh" ] || { echo "Paquet d'installation : les images viennent de GHCR (pas de construction)." >&2; exit 1; }; "$ICI/construire.sh" ;;
  *) echo "Commande inconnue : $commande" >&2; aide; exit 1 ;;
esac
