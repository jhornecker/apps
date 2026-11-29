# MVP-E03-F03 · Index SQLite

**Epic** : MVP-E03 · Stockage et index  
**Lot** : MVP  
**Chaîne d'agents** : LLD → dev-back → audit  
**Parallélisable** : oui (worktree)  
**Dépend de** : MVP-E02-F03  
**Référence spec** : Modèle de données

## Story

En tant que système, je veux un index SQLite dérivé des fichiers (objets JSONB, liens, recherche plein texte), afin que les listes, fiches et vues soient instantanées.

## Critères d'acceptation

- [ ] Tables objets, liens, recherche (FTS5) conformes à la spec
- [ ] Colonne générée statut indexée
- [ ] Liens sortants et entrants d'un objet en deux requêtes
- [ ] Reconstruction complète au démarrage en moins de 2 s pour 1 000 objets
- [ ] Commande Reindexer

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/MVP-E03-F03.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
