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

- [ ] Flux Authorization Code + PKCE avec openid-client
- [ ] Les jetons restent côté serveur Nuxt ; le navigateur n'en voit aucun
- [ ] Déconnexion et expiration gérées
- [ ] IdP configurable (Entra ID, Keycloak)

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/MVP-E04-F01.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
