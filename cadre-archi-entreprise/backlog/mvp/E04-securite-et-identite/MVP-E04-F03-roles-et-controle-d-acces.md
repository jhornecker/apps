# MVP-E04-F03 · Rôles et contrôle d'accès

**Epic** : MVP-E04 · Sécurité et identité  
**Lot** : MVP  
**Chaîne d'agents** : refinement → architecte-lld → dev → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : MVP-E04-F01, MVP-E02-F04  
**Référence spec** : Navigation générale › Rôles

## Story

En tant qu'administrateur, je veux que les droits dépendent des groupes de l'IdP et soient vérifiés dans chaque use case, afin qu'aucun contournement par l'API ne soit possible.

## Critères d'acceptation

- [ ] Rôles architecte, décideur, porteur, lecteur issus des groupes
- [ ] Port Identite et contrôle dans chaque use case
- [ ] Refus journalisés sans données sensibles
- [ ] Tests de refus pour chaque commande

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/MVP-E04-F03.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
