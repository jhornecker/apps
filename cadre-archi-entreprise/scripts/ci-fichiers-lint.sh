#!/usr/bin/env bash
# Liste (un par ligne) les fichiers lintables touchés depuis <base>, relatifs à cadre-archi-entreprise/. Les supprimés sont exclus.
set -euo pipefail
BASE="$1"
DOSSIER="$(git rev-parse --show-prefix)"
git -C "$(git rev-parse --show-toplevel)" diff --name-only --diff-filter=ACMR "$BASE" HEAD -- "$DOSSIER" \
  | sed "s#^${DOSSIER}##" | grep -E '\.(ts|tsx|js|mjs|cjs|vue)$' || true
