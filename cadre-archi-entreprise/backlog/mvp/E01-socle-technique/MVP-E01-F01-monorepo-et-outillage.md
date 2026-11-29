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

- [ ] Les packages domaine, application, adaptateurs/*, api, front existent et compilent
- [ ] `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm depcruise` fonctionnent à la racine
- [ ] dependency-cruiser applique les règles de docs/conventions/architecture.md et échoue sur un import interdit
- [ ] TypeScript en mode strict, `any` interdit par le lint

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/MVP-E01-F01.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
