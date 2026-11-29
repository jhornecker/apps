#!/usr/bin/env sh
# Vérifie que le référentiel survit à la suppression et à la recréation des conteneurs.
set -eu
cd "$(dirname "$0")/.."
temoin="temoin-$(date +%s).md"

docker compose up -d --build --wait
docker compose exec -T api sh -c "echo 'id: TEMOIN' > /data/referentiel/$temoin"
docker compose down            # supprime les conteneurs, garde le volume nommé
docker compose up -d --wait
if docker compose exec -T api test -f "/data/referentiel/$temoin"; then
  docker compose exec -T api rm "/data/referentiel/$temoin"
  echo "OK : le référentiel a survécu à la recréation des conteneurs"
else
  echo "ÉCHEC : $temoin a disparu du référentiel" >&2
  exit 1
fi
