# MVP-E03-F04 · Observateur de fichiers

**Epic** : MVP-E03 · Stockage et index  
**Lot** : MVP  
**Chaîne d'agents** : dev-back → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : MVP-E03-F01, MVP-E03-F03  
**Référence spec** : Architecture › Stockage

## Story

En tant qu'architecte, je veux que les modifications faites directement dans les fichiers soient prises en compte, afin que l'index reste juste.

## Critères d'acceptation

- [ ] chokidar détecte création, modification, suppression
- [ ] L'index est mis à jour en moins de 2 s
- [ ] Un fichier invalide est signalé sans bloquer l'outil

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/MVP-E03-F04.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
