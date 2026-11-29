# MVP-E07-F02 · Composants du socle

**Epic** : MVP-E07 · Front : socle  
**Lot** : MVP  
**Chaîne d'agents** : dev-front → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : MVP-E07-F01  
**Référence spec** : conventions/front-nuxt.md

## Story

En tant que développeur, je veux des composants partagés (pastilles, liens d'ID, tableaux, cartes, onglets, états vides), afin que tous les écrans soient cohérents.

## Critères d'acceptation

- [ ] Pill avec couleurs de statut identiques dans tous les thèmes
- [ ] IdLink rend tout ID cité en lien vers sa fiche
- [ ] Tableau triable et filtrable
- [ ] EtatVide, Chargement, Erreur soignés

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/MVP-E07-F02.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
