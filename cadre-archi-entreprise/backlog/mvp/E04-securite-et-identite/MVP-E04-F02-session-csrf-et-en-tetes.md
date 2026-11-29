# MVP-E04-F02 · Session, CSRF et en-têtes

**Epic** : MVP-E04 · Sécurité et identité  
**Lot** : MVP  
**Chaîne d'agents** : refinement → architecte-lld → dev → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : MVP-E04-F01  
**Référence spec** : conventions/securite.md

## Story

En tant que RSSI, je veux une session et des échanges protégés, afin que l'outil passe une revue de sécurité.

## Critères d'acceptation

- [ ] Cookie HttpOnly, Secure, SameSite=Lax, chiffré
- [ ] Jeton anti-CSRF sur toutes les écritures
- [ ] CSP, HSTS, nosniff, Referrer-Policy ; CORS fermé
- [ ] Limitation de débit sur l'API

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/MVP-E04-F02.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
