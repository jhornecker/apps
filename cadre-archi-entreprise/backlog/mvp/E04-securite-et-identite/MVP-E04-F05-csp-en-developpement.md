# MVP-E04-F05 · CSP en développement

**Epic** : MVP-E04 · Sécurité et identité  
**Lot** : MVP  
**Chaîne d'agents** : dev → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : MVP-E04-F02  
**Référence spec** : Sécurité › En-têtes HTTP

## Story

En tant que développeur, je veux que le serveur de développement du front démarre avec une CSP compatible avec Nuxt et Vite, afin de pouvoir travailler sur l'application sans désactiver la sécurité de la production.

## Critères d'acceptation

- [ ] `nuxt dev` : l'état initial de Nuxt (`window.__NUXT__`) et les styles injectés par Vite ne sont plus bloqués ; l'application se monte et la connexion s'affiche
- [ ] Production : la CSP reste stricte (aucun `unsafe-inline` ni `unsafe-eval`), nonce par réponse, inchangée
- [ ] En développement, seuls `script-src`, `style-src`, `img-src`, `font-src` et `connect-src` s'assouplissent ; `object-src`, `base-uri`, `frame-ancestors` et les autres en-têtes ne changent pas
- [ ] Le mode développement ne dépend que de `import.meta.dev` (constante de build), jamais d'une variable d'environnement

## Règles métier

- Le plugin de nonce ne s'applique qu'en production ; le middleware de sécurité choisit la CSP.

## Cas limites

- Build de production lancé avec `NODE_ENV=development` : `import.meta.dev` est faux dans un build, la CSP stricte s'applique.

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
