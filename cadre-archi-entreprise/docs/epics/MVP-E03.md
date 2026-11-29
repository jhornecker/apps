# Spec d'epic — MVP-E03 · Stockage et index

**Branche d'epic** : `epic/MVP-E03-stockage-et-index` (depuis `develop-cadre`)
**Objectif** : lire et écrire le référentiel en fichiers `.md` avec historique, et maintenir l'index SQLite dérivé, derrière les ports `DepotObjets` et `Index` de `@cadre/application`.
**Chaîne** : LLD court par feature (`docs/lld/<FEATURE>.md`) pour les adaptateurs, sauf F04 (dev-back direct) ; les deux ports sont figés en tête d'epic, en séquence. Audit en fin de lot.

## Lotissement

| Lot | Branche | Features | Pourquoi ensemble |
| --- | --- | --- | --- |
| L1 | `lot/MVP-E03-L1` | F01 Adaptateur fichiers .md · F03 Index SQLite | Deux adaptateurs indépendants sur deux ports : parallélisables en worktrees une fois les ports figés |
| L2 | `lot/MVP-E03-L2` | F02 Historique des versions · F04 Observateur de fichiers | Les deux s'appuient sur F01 ; F04 relie F01 à F03 et marque les versions « hors application » dans l'historique |

L2 dérive de l'epic après fusion de L1. Étape 0 (avant L1, sur la branche d'epic) : ports et contrat de test.

## Étape 0 — Ports (séquence)

- `DepotObjets` : `lire(id)`, `ecrire(objet, auteur)`, `supprimer(id, auteur)` (logique), `lister(type)`, `versions(id)`, `lireVersion(id, version)`. Entrées et sorties typées par le domaine, erreurs retournées en `Result`.
- `Index` : `indexer(objet)`, `retirer(id)`, `reconstruire(objets)`, `liensSortants(id)`, `liensEntrants(id)`, `lister(type, filtre)`, `rechercher(texte)`. `liensEntrants` implémente le `liensEntrants` du domaine (E02-F03).
- Suites de test de **contrat** par port, passées par l'adaptateur réel et par l'adaptateur en mémoire (`DepotObjetsMemoire`, `IndexMemoire`).
- Les ports vivent dans `packages/application`, sans import Node.

## Décisions techniques

| Sujet | Choix |
| --- | --- |
| YAML | Paquet `yaml`, schéma `core` : les dates restent du texte. Clés écrites dans l'ordre du schéma zod |
| Casse | Conversion `snake_case` ↔ `camelCase` **uniquement** dans l'adaptateur `fichiers` (dette notée en bilan d'E02) |
| Lecture | Le front matter est validé par le schéma zod du type ; un fichier invalide est une erreur de lecture typée, jamais une exception qui remonte |
| Chemins | Toujours `<racine>/<dossier du type>/<ID>.md`, dérivés d'un ID validé, puis vérifiés contenus sous la racine (`path.resolve`) |
| Écriture | Fichier temporaire dans le même dossier, `fsync`, `rename` ; copie de la version courante dans `_historique/<ID>/` **avant** l'écriture |
| Historique | `_historique/<ID>/<date ISO>-<utilisateur>.md` ; la date est tirée de `Horloge` (fixe en test) ; version « hors application » marquée par un suffixe de nom (`-hors-application`) |
| SQLite | `better-sqlite3`, SQLite ≥ 3.45 (JSONB) ; schéma de `stockage.md` à l'identique ; base en mémoire en test, fichier en production |
| Index | Jetable : reconstruction complète au démarrage et par `Reindexer`, cible < 2 s pour 1 000 objets (test de performance sur objets fictifs générés) |
| Observateur | `chokidar`, avec stabilisation d'écriture (`awaitWriteFinish`) ; les écritures de l'application sont ignorées par un jeu d'empreintes pour ne pas être comptées « hors application » |
| Erreurs | `ErreurStockage` dans `application` (domaine inchangé) : codes sans libellé `objet_introuvable`, `fichier_invalide`, `chemin_hors_racine`, `version_introuvable` ; libellés dans les fichiers de langue |
| Dépendances | `adaptateur-fichiers` et `adaptateur-sqlite` n'importent que `application`, `domaine` et leurs bibliothèques ; aucun import entre adaptateurs (la composition est dans `api`) |

## Hypothèses à valider (la spec ne les tranche pas)

1. **Écritures simultanées** (validé) : dernière arrivée gagne, comme avec une base de données ; l'autre version est conservée dans l'historique. Pas de verrou, pas de détection de conflit en MVP.
2. **Utilisateur dans le nom d'historique** : identifiant de l'`Identite`, assaini (lettres, chiffres, `.`, `-`, `_`) ; tout autre caractère devient `_`.
3. **Suppression** (validé : logique) : l'objet est déplacé dans `_corbeille/<dossier du type>/<ID>.md`, retiré de l'index, et son historique reste lisible ; recréer le même ID est permis. La suppression physique est reportée (hors epic).
4. **Restauration** : crée une nouvelle version (écriture normale) ; ne rejoue pas les règles de cohérence cross-objets, seulement le schéma du type.
5. **Comparaison de deux versions** : différence champ par champ sur l'en-tête, puis différence ligne à ligne sur le corps ; pas de rendu visuel dans cette epic (front, plus tard).
6. **Fichier invalide au démarrage** : ignoré par l'index, signalé dans une liste d'anomalies lisible par l'API ; jamais bloquant.
7. **Colonne générée** : seul `statut` est indexé (spec) ; d'autres colonnes seront ajoutées sans migration quand une vue en aura besoin.
8. **Pièces jointes** : hors périmètre de l'epic (aucun accès à `documents/` ici) ; le chemin est déjà validé par le domaine.

## Lot L1 — détail

### MVP-E03-F01 · Adaptateur fichiers .md
- Un dossier par type, un fichier par objet nommé par son ID ; corps markdown séparé de l'en-tête.
- Aller-retour sans perte sur les huit exemples YAML de la spec (fixtures de E02).
- Écriture atomique testée (crash simulé entre temporaire et rename : l'ancien fichier reste intact).
- Chemins : tentatives `..`, `/`, ID invalide refusées.

### MVP-E03-F03 · Index SQLite
- Tables `objets`, `liens`, `recherche` (FTS5), colonne générée `statut`, index `liens_cible` et `objets_type_statut`.
- `data` = en-tête sans `liens` (JSONB) ; liens dans leur table, clé (source, cible, type).
- Liens sortants et entrants d'un objet : une requête chacun.
- `Reindexer` : reconstruction complète, performance mesurée.

## Lot L2 — détail

### MVP-E03-F02 · Historique des versions
- Copie avant chaque écriture, liste, comparaison, restauration.
- Détection d'une modification hors application : à la lecture d'une version courante dont l'empreinte diffère de la dernière écriture connue, une version « hors application » est créée dans l'historique.

### MVP-E03-F04 · Observateur de fichiers
- Création, modification, suppression détectées ; index à jour en < 2 s.
- Fichier invalide signalé (anomalie), sans bloquer l'observateur ni l'outil.
- Écritures propres à l'application ignorées.

## Critères de sortie de l'epic
- [ ] `pnpm verifier` passe ; dependency-cruiser confirme l'isolation des deux adaptateurs
- [ ] Les deux ports ont leurs adaptateurs réels et en mémoire, passant la même suite de contrat
- [ ] Les huit exemples de la spec font l'aller-retour fichier sans perte (ordre des clés stable)
- [ ] Écriture atomique et confinement des chemins testés (cas hostiles inclus)
- [ ] Reconstruction de l'index de 1 000 objets en moins de 2 s
- [ ] Modification hors application détectée, indexée et marquée dans l'historique en moins de 2 s
- [ ] Un fichier invalide ne bloque ni le démarrage ni l'observateur

## Bilan
_À remplir à la clôture._
