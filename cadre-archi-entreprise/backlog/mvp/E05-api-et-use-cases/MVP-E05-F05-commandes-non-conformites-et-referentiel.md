# MVP-E05-F05 · Commandes non-conformités et référentiel

**Epic** : MVP-E05 · API et use cases  
**Lot** : MVP  
**Chaîne d'agents** : LLD → dev-back → audit  
**Parallélisable** : oui (worktree)  
**Dépend de** : MVP-E05-F01  
**Référence spec** : Écrans › 6, 7, 8, 10

## Story

En tant qu'architecte, je veux gérer les NC, règles, gaps, enjeux et applications, afin de tenir le référentiel à jour.

## Critères d'acceptation

- [x] OuvrirNC, AccepterNCParDerogation, RattacherNCAGap, LeverNC
- [x] CreerRegle, ModifierRegle (par un architecte ou un ADR)
- [x] CreerGap, CreerEnjeu, MettreAJourApplication (dont TIME en simple champ)

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/MVP-E05-F05.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
