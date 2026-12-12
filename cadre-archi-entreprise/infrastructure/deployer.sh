#!/usr/bin/env bash
# Tout déployer d'un coup : construction, proxy, stacks des clients, boucle du spawner et hub (ces deux derniers en arrière-plan).
#   ./deployer.sh                   construit, puis démarre tout
#   ./deployer.sh --sans-construire démarre tout sans reconstruire les images (spawner et hub, eux, sont toujours recompilés)
#   ./deployer.sh statut            ce qui tourne
#   ./deployer.sh arreter           arrête la boucle du spawner et le hub (les stacks des clients et le proxy restent en marche)
# Journaux : infrastructure/journaux/veiller.log et hub.log (tail -f pour les suivre).
set -euo pipefail
ICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
JOURNAUX="$ICI/journaux"
mkdir -p "$JOURNAUX"

tourne() { [ -f "$JOURNAUX/$1.pid" ] && kill -0 "$(cat "$JOURNAUX/$1.pid")" 2>/dev/null; }
lancer() {   # lancer <nom> <commande...> : en arrière-plan, journal et pid dans journaux/
  local nom="$1"; shift
  if tourne "$nom"; then echo "  $nom tourne déjà (pid $(cat "$JOURNAUX/$nom.pid"))"; return; fi
  nohup "$@" >>"$JOURNAUX/$nom.log" 2>&1 &
  echo $! >"$JOURNAUX/$nom.pid"
  echo "  $nom lancé (pid $!, journal : journaux/$nom.log)"
}
tuer_arbre() {   # tue un processus et tous ses descendants (npm → sh → node)
  local enfant; for enfant in $(pgrep -P "$1" 2>/dev/null); do tuer_arbre "$enfant"; done
  kill "$1" 2>/dev/null || true
}
arreter() {
  for nom in veiller hub; do
    if tourne "$nom"; then
      local pid; pid="$(cat "$JOURNAUX/$nom.pid")"
      tuer_arbre "$pid"
      echo "  $nom arrêté"
    else echo "  $nom ne tournait pas"; fi
    rm -f "$JOURNAUX/$nom.pid"
  done
}
statut() {
  for nom in veiller hub; do
    if tourne "$nom"; then echo "  $nom : en marche (pid $(cat "$JOURNAUX/$nom.pid"))"; else echo "  $nom : arrêté"; fi
  done
  echo "  stacks :"; docker compose ls
}

case "${1:-}" in
  arreter) arreter; exit 0 ;;
  statut) statut; exit 0 ;;
  ""|--sans-construire) ;;
  *) echo "Usage : ./deployer.sh [--sans-construire|statut|arreter]" >&2; exit 1 ;;
esac

for f in spawner/.env hub/.env; do
  [ -f "$ICI/$f" ] || { echo "Fichier manquant : infrastructure/$f (modèle : $f.exemple). Voir README § 5." >&2; exit 1; }
done
docker info >/dev/null 2>&1 || { echo "Docker ne répond pas : lancer Docker Desktop." >&2; exit 1; }

if [ -f "$ICI/VERSION" ]; then
  echo "== 1/4 Paquet d'installation $(cat "$ICI/VERSION") : rien à construire (images tirées de GHCR)"
elif [ "${1:-}" != "--sans-construire" ]; then
  echo "== 1/4 Construction"; "$ICI/construire.sh"
else
  echo "== 1/4 Construction : images sautées, spawner et hub seulement"; "$ICI/construire.sh" --outils
fi
echo "== 2/4 Proxy";  "$ICI/proxy.sh"
echo "== 3/4 Clients"
if ! "$ICI/spawner.sh" appliquer-tout; then
  echo "Attention : au moins un client n'a pas pu être appliqué (voir ci-dessus). Le reste démarre quand même." >&2
fi
"$ICI/spawner.sh" etat || true
echo "== 4/4 Boucle du spawner et hub"
lancer veiller "$ICI/spawner.sh" veiller
lancer hub "$ICI/hub.sh"
sleep 3
tourne hub || { echo "Le hub s'est arrêté : voir journaux/hub.log" >&2; tail -20 "$JOURNAUX/hub.log" >&2; exit 1; }
echo
echo "Tout est lancé. Hub : http://localhost:3100   ·   Arrêter : ./deployer.sh arreter   ·   État : ./deployer.sh statut"
