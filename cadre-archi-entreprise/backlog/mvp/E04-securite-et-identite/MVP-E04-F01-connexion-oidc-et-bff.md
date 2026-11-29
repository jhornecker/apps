# MVP-E04-F01 · Connexion OIDC et BFF

**Epic** : MVP-E04 · Sécurité et identité  
**Lot** : MVP  
**Chaîne d'agents** : refinement → architecte-lld → dev → audit  
**Parallélisable** : oui (worktree)  
**Dépend de** : MVP-E01-F01  
**Référence spec** : Architecture › Sécurité ; conventions/securite.md

## Story

En tant qu'utilisateur, je veux me connecter avec le compte de mon entreprise, afin d'accéder à l'outil sans mot de passe supplémentaire.

## Critères d'acceptation

- [x] Flux Authorization Code + PKCE avec openid-client
- [x] Les jetons restent côté serveur Nuxt ; le navigateur n'en voit aucun
- [x] Déconnexion et expiration gérées
- [x] IdP configurable (Entra ID, Keycloak)

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [x] LLD validé (spec d'epic MVP-E04 en tient lieu) (`docs/lld/MVP-E04-F01.md`) si la chaîne le prévoit
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
