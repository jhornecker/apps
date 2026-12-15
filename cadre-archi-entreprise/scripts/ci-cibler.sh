#!/usr/bin/env bash
# Décide ce que la CI doit lancer. Écrit des sorties « clé=valeur » dans $GITHUB_OUTPUT (ou sur la sortie standard).
# Usage : scripts/ci-cibler.sh <mode> <sha-de-base>
#   mode : « complet » (remontée vers develop-cadre, lancement manuel) ou « cible » (PR vers la branche commune).
#   sha-de-base : commit de comparaison (base de la PR). Vide ou introuvable => repli sur « complet ».
set -euo pipefail

MODE="${1:-cible}"
BASE="${2:-}"
SORTIE="${GITHUB_OUTPUT:-/dev/stdout}"
RACINE_DEPOT="$(git rev-parse --show-toplevel)"
DOSSIER="$(git rev-parse --show-prefix)"   # « cadre-archi-entreprise/ » depuis la racine du dépôt

emettre() { echo "$1=$2" >> "$SORTIE"; }

if [ "$MODE" = "cible" ] && { [ -z "$BASE" ] || ! git cat-file -e "${BASE}^{commit}" 2>/dev/null; }; then
  echo "Base de comparaison introuvable : repli sur la suite complète." >&2
  MODE=complet
fi

if [ "$MODE" = "complet" ]; then
  for k in code python infra images dependances; do emettre "$k" true; done
  emettre mode complet
  emettre base ""
  exit 0
fi

# Fichiers touchés, chemins relatifs à cadre-archi-entreprise/.
mapfile -t FICHIERS < <(git -C "$RACINE_DEPOT" diff --name-only --diff-filter=ACMRD "$BASE" HEAD -- "$DOSSIER" | sed "s#^${DOSSIER}##")
echo "Fichiers touchés : ${#FICHIERS[@]}" >&2

a_change() { # a_change <regex> : vrai si un fichier touché correspond
  printf '%s\n' "${FICHIERS[@]}" | grep -E "$1" >/dev/null   # sans -q : lit tout, pas de SIGPIPE (pipefail) sur une grosse liste
}

# Un changement de config globale invalide le ciblage : on repasse sur tout le code.
CODE_FORCE=false
WORKFLOW_TOUCHE=false
git -C "$RACINE_DEPOT" diff --name-only "$BASE" HEAD -- .github/workflows/cadre-ci.yml | grep -q . && WORKFLOW_TOUCHE=true
if [ "$WORKFLOW_TOUCHE" = true ] || a_change '^(eslint\.config\.js|vitest\.config\.ts|tsconfig\.base\.json|\.dependency-cruiser\.cjs|pnpm-workspace\.yaml|outillage/anciens-chemins-tests\.ts)'; then
  echo "Configuration globale ou workflow touché : lint, types et tests complets." >&2
  emettre mode complet-code
  CODE_FORCE=true
else
  emettre mode cible
fi

if [ "$CODE_FORCE" = true ]; then emettre code true; else a_change '^(packages/|outillage/|eslint\.config\.js|vitest\.config\.ts|tsconfig\.base\.json|package\.json|pnpm-lock\.yaml|pnpm-workspace\.yaml|\.dependency-cruiser\.cjs)' && emettre code true || emettre code false; fi
a_change '^services/rendu-python/'                          && emettre python true || emettre python false
a_change '^infrastructure/'                                  && emettre infra true  || emettre infra false
a_change '^(docker-compose.*\.yml|\.dockerignore|packages/[^/]+/Dockerfile|services/[^/]+/Dockerfile|infrastructure/construire\.sh)' && emettre images true || emettre images false
a_change '^(package\.json|pnpm-lock\.yaml|packages/[^/]+/package\.json|\.npmrc)' && emettre dependances true || emettre dependances false
emettre base "$BASE"
