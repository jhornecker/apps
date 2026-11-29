# MVP-E05-F06 · Requêtes et vues nommées

**Epic** : MVP-E05 · API et use cases  
**Lot** : MVP  
**Chaîne d'agents** : LLD → dev-back → audit  
**Parallélisable** : oui (worktree)  
**Dépend de** : MVP-E05-F01  
**Référence spec** : Modèle de données › Navigation

## Story

En tant qu'utilisateur, je veux des listes, des fiches et des vues de pilotage, afin de trouver et suivre l'information.

## Critères d'acceptation

- [ ] LireFiche (objet + voisins selon la configuration d'affichage)
- [ ] ListerObjets avec filtres
- [ ] Flash, MatriceGaps, AdrEnAttente, Rechercher
- [ ] Requêtes en lecture seule sur l'index

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/MVP-E05-F06.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
