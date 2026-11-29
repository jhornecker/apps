# MVP-E05-F03 · Commandes ADR

**Epic** : MVP-E05 · API et use cases  
**Lot** : MVP  
**Chaîne d'agents** : refinement → architecte-lld → dev → audit  
**Parallélisable** : oui (worktree)  
**Dépend de** : MVP-E05-F01  
**Référence spec** : Écrans › 5. Décisions / ADR

## Story

En tant qu'architecte, je veux rédiger, proposer, inscrire en revue et faire décider un ADR, afin de tracer chaque arbitrage.

## Critères d'acceptation

- [ ] ProposerADR, InscrireADRARevue, DeciderADR, RemplacerADR
- [ ] Attributs bloquant et requis_avant sur le lien decide_pour
- [ ] Issue portée par le lien inscrit_a
- [ ] Un ADR accepté qui agit sur une règle crée une nouvelle version de la règle

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/MVP-E05-F03.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
