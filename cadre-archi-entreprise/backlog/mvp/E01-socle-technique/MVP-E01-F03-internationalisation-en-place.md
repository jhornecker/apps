# MVP-E01-F03 · Internationalisation en place

**Epic** : MVP-E01 · Socle technique  
**Lot** : MVP  
**Chaîne d'agents** : dev-front → audit  
**Parallélisable** : oui (worktree)  
**Dépend de** : MVP-E01-F01  
**Référence spec** : Périmètre par phase › Socle

## Story

En tant que développeur, je veux vue-i18n configuré avec un fichier de langue français par rubrique, afin qu'aucun texte ne soit écrit en dur dès le premier écran.

## Critères d'acceptation

- [ ] vue-i18n configuré, langue fr par défaut
- [ ] Une règle de lint signale les textes en dur dans les templates
- [ ] Formatage des dates et nombres par Intl selon la langue
- [ ] Les codes neutres de statut ont leur libellé dans locales/fr

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/MVP-E01-F03.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
