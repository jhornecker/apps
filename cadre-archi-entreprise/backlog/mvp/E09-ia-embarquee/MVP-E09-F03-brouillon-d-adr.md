# MVP-E09-F03 · Brouillon d'ADR

**Epic** : MVP-E09 · IA embarquée  
**Lot** : MVP  
**Chaîne d'agents** : refinement → architecte-lld → dev → audit  
**Parallélisable** : oui (worktree)  
**Dépend de** : MVP-E09-F01, MVP-E05-F03  
**Référence spec** : Écrans › 5. Décisions / ADR

## Story

En tant qu'architecte, je veux que l'assistant rédige un brouillon d'ADR à partir de l'initiative et des règles en écart, afin de produire vite un dossier de décision.

## Critères d'acceptation

- [ ] En-tête, ID et liens remplis par le code, corps rédigé par l'IA
- [ ] ADR créé en statut brouillon avec genere_par: assistant
- [ ] Validation humaine obligatoire avant proposé

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/MVP-E09-F03.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
