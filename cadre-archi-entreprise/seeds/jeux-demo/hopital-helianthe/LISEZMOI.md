# Export du référentiel Cadre

Archive générée le 2026-12-13T15:00:00.000Z par seeds. Format `cadre-export`, version 1.

Cette archive se lit **sans Cadre** : ce sont des fichiers texte (markdown avec un en-tête YAML, et YAML) rangés comme le répertoire du référentiel.

## Contenu

- `initiatives/`, `decisions/`, `regles/`, `gaps/`, `enjeux/`, `capacites/`, `applications/`, `nc/`, `instances/`, `exercices/`, `technologies/`, `evaluations/` : un fichier `.md` par objet (en-tête YAML, puis corps markdown). Les liens sont dans l'en-tête de l'objet source.
- `cliches/` : les snapshots d'exercice budgétaire (écrits une fois, jamais modifiés).
- `_historique/<ID>/` : les versions antérieures de chaque objet, une par écriture.
- `_corbeille/` : les objets supprimés (suppression logique).
- `documents/<ID>/` : les pièces jointes des objets.
- `parametrage/` : portefeuilles, origines et réglages (YAML, JSON), hors journal des visites du Flash (donnée personnelle).
- `manifeste.yaml` : date, version du format, nombre d'objets par type, et l'empreinte SHA-256 de chaque fichier (vérifiable avec `sha256sum`).

Ce que l'archive ne contient **pas** : l'index de recherche (dérivé, reconstruit par l'outil), les conversations du chat (par utilisateur, hors référentiel), les traces de l'assistant, la zone de préparation des imports, le journal des migrations, ni aucun secret ou paramètre de déploiement.

## Inventaire

- Objets : 138 (initiatives : 19, décisions : 17, snapshots (clichés) : 0, voir le manifeste pour le détail).
- Versions d'historique : 0. Pièces jointes : 0.
- Fichiers écartés pour un nom hors de l'alphabet admis : 0.

## Restaurer

Extraire l'archive, puis pointer la variable `CADRE_REFERENTIEL` de l'outil sur le dossier extrait (copier le répertoire suffit). L'index se reconstruit au démarrage. Si l'archive vient d'une version plus ancienne de l'outil, lancer `pnpm migrer <répertoire>` avant de démarrer.
