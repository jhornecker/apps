# MVP-E05-F02 · Commandes initiatives

**Epic** : MVP-E05 · API et use cases  
**Lot** : MVP  
**Chaîne d'agents** : refinement → architecte-lld → dev → audit  
**Parallélisable** : oui (worktree)  
**Dépend de** : MVP-E05-F01  
**Référence spec** : Écrans › 3. Initiatives

## Story

En tant que porteur ou architecte, je veux créer, qualifier, lier, évaluer et faire avancer une initiative, afin de l'instruire jusqu'à la décision.

## Critères d'acceptation

- [ ] CreerInitiative, RepondreQualification, LierInitiative, EvaluerRegle, ClasserInitiative, ChangerEtapeInitiative, JoindreDocument
- [ ] Valeur (coût, nature, valeur attendue, horizon) saisissable
- [ ] ChangerEtapeInitiative refuse le passage si un ADR bloquant n'est pas tranché

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/MVP-E05-F02.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
