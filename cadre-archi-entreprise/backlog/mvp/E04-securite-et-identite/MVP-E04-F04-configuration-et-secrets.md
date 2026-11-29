# MVP-E04-F04 · Configuration et secrets

**Epic** : MVP-E04 · Sécurité et identité  
**Lot** : MVP  
**Chaîne d'agents** : LLD → dev-back → audit  
**Parallélisable** : oui (worktree)  
**Dépend de** : MVP-E01-F01  
**Référence spec** : Architecture › Sécurité

## Story

En tant qu'administrateur, je veux que les secrets soient lus depuis l'environnement ou un vault, afin qu'aucun secret ne soit dans le dépôt ni dans le référentiel.

## Critères d'acceptation

- [x] Port Configuration, adaptateur variables d'environnement
- [x] Démarrage refusé si un secret obligatoire manque, avec un message clair
- [x] Aucun secret dans les logs
- [x] Point d'extension prêt pour un vault

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [x] LLD validé (spec d'epic MVP-E04 en tient lieu) (`docs/lld/MVP-E04-F04.md`) si la chaîne le prévoit
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
