# MVP-E09-F02 · Qualification depuis l'EDB

**Epic** : MVP-E09 · IA embarquée  
**Lot** : MVP  
**Chaîne d'agents** : refinement → architecte-lld → dev → audit  
**Parallélisable** : oui (worktree)  
**Dépend de** : MVP-E09-F01, MVP-E05-F02  
**Référence spec** : Écrans › 3. Initiatives › Assistant

## Story

En tant que porteur, je veux que l'assistant pré-remplisse les 10 questions à partir de l'EDB et de l'étude d'opportunité, afin de gagner du temps sur l'instruction.

## Critères d'acceptation

- [ ] Réponses proposées avec leur source, à valider une par une
- [ ] Contradictions entre documents signalées
- [ ] Documents traités comme données délimitées dans le prompt
- [ ] Prompt versionné par langue

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/MVP-E09-F02.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
