# MVP-E02-F04 · Cycles de vie et règles de cohérence

**Epic** : MVP-E02 · Domaine  
**Lot** : MVP  
**Chaîne d'agents** : refinement → architecte-lld → dev → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : MVP-E02-F03  
**Référence spec** : Schémas YAML du MVP › cohérences ; conventions/architecture.md › Règles de gestion

## Story

En tant qu'architecte, je veux que les transitions de statut et les règles de cohérence soient garanties par le domaine, afin que le référentiel reste juste quoi qu'il arrive.

## Critères d'acceptation

- [ ] Transitions autorisées par type, toute autre refusée
- [ ] Initiative non décidable tant qu'un ADR bloquant est proposé
- [ ] NC acceptée seulement si ciblée par un lien accepte d'un ADR accepté
- [ ] NC en remédiation seulement avec un lien remediee_par
- [ ] Initiative transitoire seulement avec classement_echeance
- [ ] Complétude calculée mais jamais bloquante

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/MVP-E02-F04.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
