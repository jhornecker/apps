# MVP-E07-F03 · Fiche générique et configuration d'affichage

**Epic** : MVP-E07 · Front : socle  
**Lot** : MVP  
**Chaîne d'agents** : LLD → dev-front → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : MVP-E07-F02, MVP-E05-F06  
**Référence spec** : Navigation générale › Schéma type des rubriques

## Story

En tant que développeur, je veux une fiche générique pilotée par une configuration par type, afin de ne pas coder chaque relation à la main.

## Critères d'acceptation

- [ ] Bandeau, onglets, sections de liens selon la configuration
- [ ] Liens entrants affichés en « cité par »
- [ ] Onglets Commentaires, Documents, Historique communs à tous les types
- [ ] Rendu markdown assaini

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/MVP-E07-F03.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
