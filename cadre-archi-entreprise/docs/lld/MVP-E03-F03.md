# LLD court — MVP-E03-F03 · Index SQLite

Implémente `Index` (`@cadre/application`) dans `packages/adaptateurs/sqlite` avec `better-sqlite3` (SQLite ≥ 3.45, JSONB), plus la commande `Reindexer` dans `application`.

## Schéma
Celui de `docs/conventions/stockage.md`, à l'identique : `objets` (colonne générée `statut`, index `objets_type_statut`), `liens` (clé source/cible/type, index `liens_cible`), `recherche` FTS5 (id, titre, corps).
- `data` = en-tête sans `liens` ni `corps` (JSONB, clés camelCase du domaine) ; `liens.data` = attributs du lien hors `type` et `cible`.
- `path` : fourni par la composition (`cheminDe(objet)`, défaut `<type>/<id>.md`) ; l'adaptateur n'importe pas l'adaptateur `fichiers`.
- `maj` = `modifieLe` de l'objet.
- Base jetable : `PRAGMA user_version` ; version différente → tables supprimées puis recréées.

## Comportement
- `indexer` : transaction (objet, liens, ligne FTS remplacés). `retirer` : supprime objet, liens sortants, ligne FTS.
- `reconstruire` : transaction unique, tout vidé puis réinséré.
- Liens sortants : une requête sur `liens` ; entrants : une requête sur `liens_cible` jointe à `objets` (type de la source).
- `rechercher` : chaque mot devient un préfixe FTS cité (`"mot"*`), ET logique ; aucune syntaxe FTS n'est transmise par l'utilisateur.
- `lister(type, {statut})` : sur `objets_type_statut`, triée par ID.

## Commande `Reindexer` (application)
Parcourt les huit types via `DepotObjets.lister`, appelle `Index.reconstruire`, retourne le nombre d'objets. Contrôle de rôle (administrateur) : à brancher avec le port `Identite` (hors epic).

## Tests
Contrat `Index` sur base en mémoire ; colonne `statut` générée et index utilisé (`EXPLAIN QUERY PLAN`) ; recherche avec caractères FTS hostiles ; reconstruction de 1 000 objets fictifs en moins de 2 s ; test de `Reindexer` avec adaptateurs en mémoire.
