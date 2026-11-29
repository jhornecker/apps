# MVP-E01-F01 · Monorepo et outillage

**Epic** : MVP-E01 · Socle technique  
**Lot** : MVP  
**Chaîne d'agents** : LLD court → dev-back → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : aucune  
**Référence spec** : Architecture applicative › Arborescence

## Story

En tant que développeur, je veux un monorepo pnpm TypeScript strict avec lint, typecheck, tests et règles de dépendances, afin que chaque feature soit vérifiée de la même façon.

## Critères d'acceptation

- [x] Les packages domaine, application, adaptateurs/*, api, front existent et compilent
- [x] `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm depcruise` fonctionnent à la racine
- [x] dependency-cruiser applique les règles de docs/conventions/architecture.md et échoue sur un import interdit
- [x] TypeScript en mode strict, `any` interdit par le lint

## Règles métier

- Spec d'epic `docs/epics/MVP-E01.md` (lot L1) en tient lieu de LLD.
- Domaine : `Result<T, E>` partagé (`ok`, `err`, `estOk`, `estErr`, `mapResult`).
- Règles dependency-cruiser : `domaine-pur`, `application-sans-infra`, `application-sans-node`, `adaptateurs-isoles`, `api-sans-front`, `front-sans-domaine`, `pas-de-cycle`.

## Cas limites

- Import d'un module Node (`fs`) depuis l'application : refusé (`application-sans-node`).
- Les règles sont prouvées par des fixtures (`outillage/tests/fixtures/depcruise`), pas seulement par l'absence de violation.
- Le lint échoue aussi sur un avertissement (`--max-warnings 0`).

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [x] LLD validé (`docs/lld/MVP-E01-F01.md`) si la chaîne le prévoit
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
