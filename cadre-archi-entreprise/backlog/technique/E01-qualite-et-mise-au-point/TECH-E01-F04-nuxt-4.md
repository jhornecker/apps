# TECH-E01-F04 · Montée de Nuxt 3 à Nuxt 4

**Epic** : TECH-E01 · Qualité, dette technique et mise au point  
**Périmètre** : Cœur (front, BFF)  
**Chaîne d'agents** : refinement → architecte-lld → dev-front → audit  
**Parallélisable** : non  
**Dépend de** : — (à faire la semaine du 7 décembre 2026, échéance de l'acceptation de risque : 31 janvier 2027)  
**Référence** : `docs/conventions/securite.md` § acceptation de risque Nuxt 3 ; `docs/bilan-global-lots-4-6.md` § 5

## Story

En tant que responsable de la sécurité de la solution, je veux migrer le front vers Nuxt 4, afin de fermer les alertes `pnpm audit` qui n'ont pas de correctif sur la branche 3.

## Contexte

11 alertes restent (3 faibles, 8 modérées, aucune haute ni critique), toutes sur `nuxt`, `@nuxt/nitro-server`, `@nuxt/schema` et `@nuxt/vite-builder`. Les correctifs n'existent qu'en Nuxt 4. Parmi elles, une divulgation du message des erreurs non gérées (applicable en production) ; les mesures compensatoires sont décrites dans `securite.md`.

## Critères d'acceptation

- [ ] Note de migration (changements de structure, dossier `app/`, `compatibilityVersion`, vue-i18n, Nitro) écrite avant tout code
- [ ] `pnpm audit` : plus aucune alerte `nuxt*` ; l'acceptation de risque de `securite.md` est soldée et datée
- [ ] Le BFF (session OIDC, CSRF, proxy) fonctionne : parcours de connexion, appel d'une écriture avec jeton anti-CSRF, déconnexion, rôles
- [ ] En-têtes de sécurité conservés : CSP avec nonce en production (seul `nuxt dev` assouplit), HSTS, `nosniff`, `Referrer-Policy`, CORS fermé
- [ ] Gate complet vert ; tests front sans modification de fond ; `docker compose up` démarre la stack complète
- [ ] Rendu comparé avant/après sur les écrans principaux (voir F05) : aucune régression visuelle

## Risques

- Les tests front montent des composants avec des *stubs* (`useParametrage`, `useExtensions`) : surveiller les changements de résolution automatique des imports.
- La migration touche la chaîne de build ; faire la montée sur une branche dédiée et ne fusionner qu'après F05 partielle (connexion, une écriture, un export).

## Questions ouvertes

- Faire de cette feature un epic à part si le découpage en lots s'impose (note de migration, BFF, tests, Docker).
