# MVP-E03-F02 · Historique des versions

**Epic** : MVP-E03 · Stockage et index  
**Lot** : MVP  
**Chaîne d'agents** : LLD → dev-back → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : MVP-E03-F01  
**Référence spec** : Architecture › Stockage

## Story

En tant qu'architecte, je veux consulter, comparer et restaurer les versions d'un objet, afin de savoir qui a changé quoi et quand.

## Critères d'acceptation

- [ ] Avant chaque écriture, copie dans _historique/<ID>/<date>-<utilisateur>.md
- [ ] Requête listant les versions d'un objet
- [ ] Comparaison de deux versions
- [ ] Restauration d'une version (crée une nouvelle version)
- [ ] Modifications hors application détectées et marquées comme telles

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/MVP-E03-F02.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
