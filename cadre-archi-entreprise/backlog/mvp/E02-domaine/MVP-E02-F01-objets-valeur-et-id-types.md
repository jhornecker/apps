# MVP-E02-F01 · Objets valeur et ID typés

**Epic** : MVP-E02 · Domaine  
**Lot** : MVP  
**Chaîne d'agents** : refinement → architecte-lld → dev → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : MVP-E01-F01  
**Référence spec** : Schémas YAML du MVP ; conventions/typage.md

## Story

En tant que développeur, je veux des ID typés par préfixe et des objets valeur partagés, afin qu'un ID d'un type ne puisse pas être utilisé pour un autre.

## Critères d'acceptation

- [ ] ID typés pour INI, ADR, REG, G, ENJ, APP, REV, NC avec motif validé
- [ ] Un ID mal formé est refusé à la validation
- [ ] Aucun ID valide ne peut contenir `/` ou `..`
- [ ] Types Result et ErreurMetier disponibles

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/MVP-E02-F01.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
