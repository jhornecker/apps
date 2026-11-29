# MVP-E06-F02 · Import et revue

**Epic** : MVP-E06 · Import par gabarits  
**Lot** : MVP  
**Chaîne d'agents** : refinement → architecte-lld → dev → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : MVP-E06-F01, MVP-E05-F05  
**Référence spec** : Écrans › 11. Import et revue

## Story

En tant qu'architecte, je veux importer un gabarit, voir les objets proposés, les erreurs et les doublons, puis valider, afin d'initialiser le référentiel en confiance.

## Critères d'acceptation

- [x] Lecture en mode données seules (pas de formules, pas de macros)
- [x] Zone de préparation : rien n'est écrit avant validation
- [x] Erreurs de validation affichées par ligne
- [x] Doublons d'ID signalés
- [x] Intégration des objets validés uniquement

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [x] LLD validé (`docs/lld/MVP-E06-F02.md`) si la chaîne le prévoit
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
