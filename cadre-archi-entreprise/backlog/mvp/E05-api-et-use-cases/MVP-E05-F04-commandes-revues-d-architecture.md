# MVP-E05-F04 · Commandes revues d'architecture

**Epic** : MVP-E05 · API et use cases  
**Lot** : MVP  
**Chaîne d'agents** : refinement → architecte-lld → dev → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : MVP-E05-F03  
**Référence spec** : Écrans › 2. Revues d'architecture

## Story

En tant qu'architecte, je veux planifier une revue, proposer et valider l'ordre du jour, saisir les issues et clore la séance, afin d'animer les arbitrages.

## Critères d'acceptation

- [x] PlanifierRevue, ProposerOrdreDuJour, ValiderOrdreDuJour, CloreRevue
- [x] Ordre du jour proposé : ADR requis avant la revue, dérogations échues, NC majeures
- [x] Actions saisies avec responsable et échéance
- [x] Un sujet reporté deux fois est signalé

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/MVP-E05-F04.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
