# Stockage et index

## Référentiel : un répertoire de fichiers `.md`

- Un fichier par objet : en-tête YAML (front matter) + corps markdown.
- Un dossier par type : `initiatives/`, `adr/`, `regles/`, `gaps/`, `enjeux/`, `applications/`, `nc/`, `revues/` (lot 2 : `capacites/`).
- `documents/<ID>/` pour les pièces jointes, `parametrage/` pour schémas d'affichage, thèmes, notifications, prompts.
- **Pas de Git** dans le référentiel.

## Écriture

- **Atomique** : écrire un fichier temporaire dans le même dossier, puis `rename`.
- Avant chaque écriture, copier la version courante dans `_historique/<ID>/<date ISO>-<utilisateur>.md`.
- Les fichiers modifiés hors application sont détectés par un observateur (`chokidar`) : l'index est mis à jour et l'historique marque la version « hors application ». En cas d'écritures simultanées, la dernière gagne ; l'autre reste dans l'historique.
- L'ordre des clés YAML est stable (ordre du schéma) pour des fichiers lisibles et comparables.

## Liens, commentaires, pièces jointes

- Les liens sont dans l'en-tête de l'objet **source**, sous `liens`.
- Les commentaires sont dans l'en-tête de l'objet, sous `commentaires`.
- Les pièces jointes restent sur disque ; l'objet les référence sous `pieces_jointes`.

## Index SQLite (dérivé, jetable)

```sql
CREATE TABLE objets (id TEXT PRIMARY KEY, type TEXT NOT NULL, data BLOB NOT NULL, path TEXT NOT NULL, maj TEXT NOT NULL);
CREATE TABLE liens (source TEXT NOT NULL, cible TEXT NOT NULL, type TEXT NOT NULL, data BLOB,
                    PRIMARY KEY (source, cible, type));
CREATE INDEX liens_cible ON liens(cible, type);
ALTER TABLE objets ADD COLUMN statut TEXT GENERATED ALWAYS AS (data ->> '$.statut') VIRTUAL;
CREATE INDEX objets_type_statut ON objets(type, statut);
CREATE VIRTUAL TABLE recherche USING fts5(id, titre, corps);
```

- `data` en **JSONB** (SQLite ≥ 3.45) : tout l'en-tête sauf `liens`.
- Un champ filtré souvent devient une colonne générée, sans migration des données.
- L'index se reconstruit entièrement au démarrage et via la commande `Reindexer` ; il n'est jamais la source de vérité.
- Navigation : fiche = objet + voisins directs (liens sortants et entrants) ; parcours longs uniquement dans des vues nommées (Flash, matrice des gaps, ADR en attente).
