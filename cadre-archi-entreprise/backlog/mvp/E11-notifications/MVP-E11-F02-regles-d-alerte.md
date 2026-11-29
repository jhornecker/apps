# MVP-E11-F02 · Règles d'alerte

**Epic** : MVP-E11 · Notifications  
**Lot** : MVP  
**Chaîne d'agents** : refinement → architecte-lld → dev → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : MVP-E11-F01, MVP-E05-F06  
**Référence spec** : Paramétrage › Notifications

## Story

En tant qu'architecte, je veux des alertes paramétrables, afin que personne n'oublie une décision ou une revue.

## Critères d'acceptation

- [ ] Trois règles MVP : ADR requis avant une revue (J-7), revue à J-X, dossier toujours incomplet à J-X
- [ ] Délais et destinataires par rôle paramétrables
- [ ] Résumé hebdomadaire optionnel
- [ ] Chaque utilisateur peut couper ses alertes

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/MVP-E11-F02.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
