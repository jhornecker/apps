# MVP-E05-F01 · Squelette de l'API

**Epic** : MVP-E05 · API et use cases  
**Lot** : MVP  
**Chaîne d'agents** : LLD → dev-back → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : MVP-E04-F01, MVP-E03-F03  
**Référence spec** : Architecture applicative

## Story

En tant que développeur, je veux une API Fastify ou Hono où chaque route appelle un use case, afin qu'aucune logique métier ne vive dans les routes.

## Critères d'acceptation

- [x] Composition des adaptateurs au démarrage
- [x] Validation zod des entrées et sorties
- [x] Vérification du jeton d'accès sur chaque appel
- [x] Erreurs métier traduites en réponses HTTP cohérentes

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/MVP-E05-F01.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
