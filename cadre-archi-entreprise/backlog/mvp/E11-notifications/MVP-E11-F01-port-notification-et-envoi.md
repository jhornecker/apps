# MVP-E11-F01 · Port Notification et envoi

**Epic** : MVP-E11 · Notifications  
**Lot** : MVP  
**Chaîne d'agents** : LLD → dev-back → audit  
**Parallélisable** : oui (worktree)  
**Dépend de** : MVP-E04-F04  
**Référence spec** : Paramétrage › Notifications

## Story

En tant qu'administrateur, je veux envoyer des mails via Microsoft Graph ou SMTP, afin que les alertes partent du domaine du client.

## Critères d'acceptation

- [ ] Adaptateurs Graph et SMTP
- [ ] Gabarits de mail par langue
- [ ] Aucun contenu sensible au-delà du titre et du lien

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/MVP-E11-F01.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
