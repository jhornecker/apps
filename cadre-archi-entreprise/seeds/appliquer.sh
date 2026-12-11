#!/usr/bin/env sh
# Copie le jeu de données fictif de démonstration dans le référentiel, UNE SEULE FOIS.
# Usage : appliquer.sh <dossier-source> <dossier-référentiel>
#  - si le référentiel contient déjà quoi que ce soit, rien n'est copié (jamais d'écrasement) ;
#  - CADRE_SEEDS=0 désactive l'opération (à fixer en production).
set -eu

source="${1:?source manquante}"
destination="${2:?destination manquante}"

if [ "${CADRE_SEEDS:-1}" = "0" ]; then
  echo "seeds : désactivés (CADRE_SEEDS=0)"
  exit 0
fi
if [ ! -d "$source" ]; then
  echo "seeds : dossier source introuvable : $source" >&2
  exit 1
fi

mkdir -p "$destination"
# « Peuplé » = au moins un objet (.md). Un fichier écrit seul par l'API (ex. parametrage/synchronisation-technologies.yaml)
# ne doit pas empêcher la copie des seeds.
if [ -n "$(find "$destination" -name '*.md' -print -quit)" ]; then
  echo "seeds : référentiel déjà peuplé, rien à faire ($destination)"
  exit 0
fi

cp -R "$source"/. "$destination"/
echo "seeds : $(find "$destination" -name '*.md' | wc -l | tr -d ' ') objets copiés dans $destination"
