# Montée de Nuxt 3 à Nuxt 4 (TECH-E01-F04, TECH-E02-F04)

**Statut** : faite (12 décembre 2026), Nuxt 3.21.11 → 4.7.1.
**Référence** : guide officiel « Upgrade Guide » de Nuxt 4 (nuxt.com/docs/4.x/getting-started/upgrade).

## 1. Ce qui ne bouge pas

- Aucune donnée chargée par `useAsyncData` ou `useFetch` dans le front : les changements de Nuxt 4 sur le chargement des données (références partagées, `data` à `undefined`, `shallowRef`, `pending`) ne nous touchent pas. Les appels passent par `useApi` et la porte `#porte`.
- `h3` reste en v1 (Nuxt 4 aussi) : le BFF (`server/`) ne change pas.
- `vue`, `vue-router` 5, `vue-i18n` : inchangés (Nuxt 4.7 tire déjà `vue-router` 5).
- Pas de `generate` en haut de la configuration, pas d'option expérimentale retirée, pas de `hid`/`vmid` dans `useHead`.

## 2. Changements faits

| Sujet | Nuxt 4 | Décision |
|---|---|---|
| Dossier source | `srcDir` = `app/` par défaut | Sources déplacées dans `packages/front/app/` (`assets`, `components`, `composables`, `i18n`, `layouts`, `locales`, `middleware`, `pages`, `plugins`, `utils`, `app.vue`, `error.vue`). Restent à la racine : `server/`, `tests/`, `scripts/`, `nuxt.config.ts`. L'alias `~` désigne `app/`. |
| Types | Projets TypeScript séparés (`tsconfig.app/server/shared/node.json`) ; l'ancien `.nuxt/tsconfig.json` ne couvre plus ni `server/` ni `tests/` | `tsconfig.json` à références + `tsconfig.tests.json` (tests et `app/`). `nuxt typecheck` lance `vue-tsc -b`. Sans ça, les tests et le BFF n'étaient plus vérifiés. |
| `noUncheckedIndexedAccess` | activé par défaut | Gardé. 7 corrections (OngletPlanning, `politiqueCsp` du BFF, 2 tests). |
| Carte d'import | `<script type="importmap">` en ligne, sans nonce | **Bloquée par notre CSP stricte : l'application ne se monterait pas.** `experimental.entryImportMap: false` : l'entrée est chargée par son chemin haché, comme en Nuxt 3. CSP inchangée. |
| Noms de composants | normalisés (`DossierNom`) | Sans effet : pas de `<KeepAlive>` filtré ni de `findComponent` par nom. |

Chemins mis à jour hors du front : tests de la maquette (`front/app/utils`, `front/app/locales`), scripts de génération de l'API (`generer-metamodele`, `generer-diagramme-adr`), commentaires de `carte-time-geometrie`.

## 3. Vérifications

- `pnpm audit --audit-level low` : **aucun avis** (les 11 alertes Nuxt 3 sont fermées).
- Types : `nuxt typecheck` propre (app, BFF, tests). Lint propre, dépendances (depcruise) propres.
- Tests front : 140 fichiers, 1 803 tests verts (dont 51 du BFF : session, CSRF, proxy, CSP). Maquette et application liés : 212 verts.
- Construction de production : page servie avec CSP à nonce ; seuls scripts : le script d'état (avec nonce), les données JSON (non exécutées), l'entrée par chemin. Montée dans Chromium sans erreur.
- En-têtes : `nosniff`, `Referrer-Policy`, CSP à nonce présents ; HSTS posé seulement derrière une adresse publique https (inchangé). Une écriture sans session est refusée (401).
- Image Docker du front construite (`packages/front/Dockerfile`).
- Maquette : construite et montée sans erreur. **Rendu comparé Nuxt 3 / Nuxt 4 sur 17 écrans : texte et pixels identiques.**

## 4. Pas vérifié ici

- Image Docker lancée et `docker compose up` : pas de démon Docker ici, à faire au prochain essai du porteur.
- Parcours de connexion OIDC réel (fournisseur d'identité), écriture avec jeton anti-CSRF et déconnexion sur la stack complète : à refaire au prochain essai du porteur (`docker compose up`, ou la stack multi-client).
- Avertissement de construction restant : `css.devSourcemap` déprécié (émis par Nuxt lui-même, sans effet).
