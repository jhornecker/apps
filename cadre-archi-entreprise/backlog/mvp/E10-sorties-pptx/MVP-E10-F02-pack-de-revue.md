# MVP-E10-F02 · Pack de revue

**Epic** : MVP-E10 · Sorties pptx  
**Lot** : MVP  
**Chaîne d'agents** : dev-back → audit  
**Parallélisable** : oui (worktree)  
**Dépend de** : MVP-E10-F01, MVP-E05-F04  
**Référence spec** : Écrans › 2. Revues

## Story

En tant qu'architecte, je veux générer le pack d'une revue (ordre du jour + une slide par ADR), afin de l'envoyer avant la séance.

## Critères d'acceptation

- [ ] Généré depuis la fiche séance
- [ ] Joint à la revue dans ses pièces jointes

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/MVP-E10-F02.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
