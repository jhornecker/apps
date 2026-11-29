# L2-E04-F01 · C1 et C2 à la demande

**Epic** : L2-E04 · Schémas et dossier d'architecture  
**Lot** : Lot 2  
**Chaîne d'agents** : refinement → architecte-lld → dev → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : aucune  
**Référence spec** : Applications › Fiche ; Initiatives › Schémas

## Story

En tant qu'architecte, je veux générer les schémas C1 et C2 d'une initiative en formes PowerPoint natives, stockés avec l'initiative et leur source.

## Critères d'acceptation

- [ ] Le LLM produit une structure JSON, le moteur Python dessine
- [ ] Source conservée, régénération possible

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/L2-E04-F01.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
