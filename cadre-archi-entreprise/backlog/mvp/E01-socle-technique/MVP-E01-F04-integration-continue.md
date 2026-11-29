# MVP-E01-F04 · Intégration continue

**Epic** : MVP-E01 · Socle technique  
**Lot** : MVP  
**Chaîne d'agents** : dev-back → audit  
**Parallélisable** : oui (worktree)  
**Dépend de** : MVP-E01-F01  
**Référence spec** : Conventions › tests

## Story

En tant que développeur, je veux que chaque branche passe lint, typecheck, tests, depcruise et pnpm audit, afin que rien ne soit fusionné sans vérification.

## Critères d'acceptation

- [ ] Pipeline CI exécutant les 5 vérifications
- [ ] Échec bloquant sur une vulnérabilité haute
- [ ] Le lockfile est obligatoire

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/MVP-E01-F04.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
