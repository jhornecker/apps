# MVP-E06-F01 · Gabarits xlsx

**Epic** : MVP-E06 · Import par gabarits  
**Lot** : MVP  
**Chaîne d'agents** : dev-back → audit  
**Parallélisable** : oui (worktree)  
**Dépend de** : MVP-E02-F02  
**Référence spec** : Écrans › 11. Import et revue

## Story

En tant qu'architecte, je veux des gabarits xlsx documentés pour chaque type importable, afin de préparer mes données existantes.

## Critères d'acceptation

- [x] Un gabarit par type : règles, gaps + enjeux, initiatives, applications
- [x] Colonnes alignées sur les schémas, codes neutres listés
- [x] Gabarits rangés par langue

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [x] LLD validé (`docs/lld/MVP-E06-F01.md`) si la chaîne le prévoit
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
