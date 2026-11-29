# L2-E03-F01 · Extraction et zone de préparation

**Epic** : L2-E03 · Import de documents par IA  
**Lot** : Lot 2  
**Chaîne d'agents** : refinement → architecte-lld → dev → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : aucune  
**Référence spec** : Écrans › 11. Import et revue

## Story

En tant qu'architecte, je veux déposer pptx, docx, pdf, md et obtenir des objets proposés avec doublons, contradictions et liens supposés.

## Critères d'acceptation

- [ ] Objets proposés en zone de préparation
- [ ] Signaux de l'agent : doublon, contradiction, lien supposé
- [ ] Arbitrage par ADR depuis la revue d'import

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/L2-E03-F01.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
