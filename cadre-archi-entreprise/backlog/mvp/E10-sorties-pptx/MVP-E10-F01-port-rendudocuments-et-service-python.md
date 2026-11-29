# MVP-E10-F01 · Port RenduDocuments et service Python

**Epic** : MVP-E10 · Sorties pptx  
**Lot** : MVP  
**Chaîne d'agents** : LLD → dev-back → audit  
**Parallélisable** : oui (worktree)  
**Dépend de** : MVP-E01-F02  
**Référence spec** : Architecture › Ports

## Story

En tant que système, je veux un service de rendu python-pptx appelé par l'API, afin de produire des livrables aux couleurs du client.

## Critères d'acceptation

- [ ] Service HTTP interne, entrée JSON validée
- [ ] Gabarits pptx par langue et par client
- [ ] Tests pytest ouvrant le fichier généré

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/MVP-E10-F01.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
