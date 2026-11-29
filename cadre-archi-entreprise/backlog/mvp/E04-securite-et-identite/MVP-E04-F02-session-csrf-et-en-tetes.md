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

- [x] Cookie HttpOnly, Secure, SameSite=Lax, chiffré
- [x] Jeton anti-CSRF sur toutes les écritures
- [x] CSP, HSTS, nosniff, Referrer-Policy ; CORS fermé
- [x] Limitation de débit sur l'API

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [x] LLD validé (spec d'epic MVP-E04 en tient lieu) (`docs/lld/MVP-E04-F02.md`) si la chaîne le prévoit
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
