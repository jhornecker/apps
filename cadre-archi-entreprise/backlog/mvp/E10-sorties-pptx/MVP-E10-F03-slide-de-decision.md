# MVP-E10-F03 · Slide de décision

**Epic** : MVP-E10 · Sorties pptx  
**Lot** : MVP  
**Chaîne d'agents** : dev-back → audit  
**Parallélisable** : oui (worktree)  
**Dépend de** : MVP-E10-F01, MVP-E05-F03  
**Référence spec** : Écrans › 5. Décisions / ADR

## Story

En tant qu'architecte, je veux générer la slide d'un ADR, afin de le présenter en comité.

## Critères d'acceptation

- [ ] Contexte, options, décision proposée, conséquences, règles en écart

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/MVP-E10-F03.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
