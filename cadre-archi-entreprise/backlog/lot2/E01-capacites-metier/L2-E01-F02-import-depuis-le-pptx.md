# L2-E01-F02 · Import depuis le pptx

**Epic** : L2-E01 · Capacités métier  
**Lot** : Lot 2  
**Chaîne d'agents** : refinement → architecte-lld → dev → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : L2-E01-F01, L2-E03-F01  
**Référence spec** : Écrans › 9 et 11

## Story

En tant qu'architecte, je veux extraire l'arborescence des capacités du pptx existant, puis la valider dans l'écran d'import.

## Critères d'acceptation

- [ ] Extraction par l'assistant
- [ ] Revue avant intégration

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/L2-E01-F02.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
