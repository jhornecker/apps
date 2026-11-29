# L2-E04-F02 · Dossier d'architecture complet

**Epic** : L2-E04 · Schémas et dossier d'architecture  
**Lot** : Lot 2  
**Chaîne d'agents** : LLD → dev-back → audit  
**Parallélisable** : oui (worktree)  
**Dépend de** : L2-E04-F01  
**Référence spec** : Écrans › 3. Initiatives

## Story

En tant qu'architecte, je veux générer le dossier complet d'une initiative en pptx ou Word.

## Critères d'acceptation

- [ ] Faits injectés, narration par l'IA
- [ ] Photographie datée avec version

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/L2-E04-F02.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
