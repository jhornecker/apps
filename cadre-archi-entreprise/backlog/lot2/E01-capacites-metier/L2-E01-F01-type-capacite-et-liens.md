# L2-E01-F01 · Type capacité et liens

**Epic** : L2-E01 · Capacités métier  
**Lot** : Lot 2  
**Chaîne d'agents** : refinement → architecte-lld → dev → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : aucune  
**Référence spec** : Écrans › 9. Capacités métier

## Story

En tant qu'architecte, je veux un type capacité (domaine, capacité, sous-capacité) relié aux enjeux, gaps et applications.

## Critères d'acceptation

- [ ] Schéma zod capacite, ID CAP
- [ ] Liens vise (enjeu → capacité), porte_sur (gap → capacité), sert (application → capacité)

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/L2-E01-F01.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
