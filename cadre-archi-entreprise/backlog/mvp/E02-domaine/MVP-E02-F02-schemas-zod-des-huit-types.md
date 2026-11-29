# MVP-E02-F02 · Schémas zod des huit types

**Epic** : MVP-E02 · Domaine  
**Lot** : MVP  
**Chaîne d'agents** : refinement → architecte-lld → dev → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : MVP-E02-F01  
**Référence spec** : Schémas YAML du MVP

## Story

En tant que développeur, je veux un schéma zod par type d'objet conforme aux schémas YAML de la spec, afin d'avoir une seule source de vérité pour les types, la validation et les formulaires.

## Critères d'acceptation

- [ ] Un schéma par type : regle, enjeu, gap, initiative, application, adr, revue, nc
- [ ] Les champs, énumérations et valeurs par défaut correspondent à la spec
- [ ] Types dérivés par z.infer, schémas JSON dérivés par z.toJSONSchema
- [ ] Les exemples YAML de la spec sont valides ; des exemples volontairement faux sont rejetés

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/MVP-E02-F02.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
