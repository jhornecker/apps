# MVP-E01-F02 · Docker compose et service de rendu

**Epic** : MVP-E01 · Socle technique  
**Lot** : MVP  
**Chaîne d'agents** : LLD court → dev-back → audit  
**Parallélisable** : oui (worktree)  
**Dépend de** : MVP-E01-F01  
**Référence spec** : Architecture applicative

## Story

En tant qu'administrateur, je veux démarrer la stack (api, front, rendu-python) avec un volume pour le référentiel, afin de déployer l'outil en une commande.

## Critères d'acceptation

- [ ] `docker compose up` démarre api, front et rendu-python
- [ ] Le référentiel est un volume monté ; le supprimer puis le remonter ne perd aucune donnée
- [ ] rendu-python n'écoute que sur le réseau interne
- [ ] Images non root, minimales

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/MVP-E01-F02.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
