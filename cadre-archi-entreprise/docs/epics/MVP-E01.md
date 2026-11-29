# Spec d'epic — MVP-E01 · Socle technique

**Branche d'epic** : `epic/MVP-E01-socle-technique` (depuis `develop-cadre`)
**Objectif** : poser le monorepo, l'outillage, l'internationalisation, la livraison Docker et la CI, pour que chaque feature suivante soit vérifiée de la même façon.
**Chaîne** : pas de LLD par feature — cette spec d'epic en tient lieu (socle sans règle métier). Audit en fin de lot.

## Lotissement

| Lot | Branche | Features | Pourquoi ensemble |
| --- | --- | --- | --- |
| L1 | `lot/MVP-E01-L1` | MVP-E01-F01 Monorepo et outillage · MVP-E01-F03 Internationalisation | Le lint anti-texte-en-dur et la structure du front naissent avec le monorepo |
| L2 | `lot/MVP-E01-L2` | MVP-E01-F02 Docker compose et service de rendu · MVP-E01-F04 Intégration continue | Les deux industrialisent le build : les images sont construites par la CI |

L2 dérive de l'epic après fusion de L1.

## Décisions techniques

| Sujet | Choix |
| --- | --- |
| Runtime | Node 22, pnpm 10 (`packageManager` épinglé), lockfile commité |
| Langage | TypeScript 5 `strict` + `noUncheckedIndexedAccess`, ESM partout |
| Packages | `@cadre/domaine`, `@cadre/application`, `@cadre/adaptateur-<nom>`, `@cadre/api`, `@cadre/front`. Les packages TS exposent leurs sources (`exports: ./src/index.ts`) : pas de build interne |
| API | Fastify, route `GET /sante` ; bundle esbuild pour l'image |
| Front | Nuxt 3 + vue-i18n (plugin maison, pas de module `@nuxtjs/i18n`), messages fusionnés depuis `locales/fr/<rubrique>.json` |
| Lint | ESLint 9 (flat config) + typescript-eslint + eslint-plugin-vue ; `no-explicit-any`, `ban-ts-comment`, `no-non-null-assertion` (domaine, application) en erreur ; `vue/no-bare-strings-in-template` en erreur |
| Typecheck | `tsc --noEmit` par package ; `vue-tsc` (via `nuxi typecheck`) pour le front |
| Tests | Vitest (projets par package + `outillage/`), Vue Test Utils + happy-dom, pytest pour le rendu |
| Dépendances | dependency-cruiser, règles de `architecture.md` adaptées aux chemins `packages/*/src`, plus `front-sans-domaine`, `api-sans-front`, `pas-de-cycle` |
| Rendu | `services/rendu-python` : FastAPI + uvicorn, `GET /sante` ; python-pptx/docx arrivent en E10 |
| Docker | Images multi-étapes, utilisateur non root, `read_only`, `cap_drop: ALL`, `no-new-privileges` ; réseau `interne` (`internal: true`) pour api et rendu ; seul le front publie un port |
| CI | GitHub Actions à la racine du dépôt (`.github/workflows/cadre-ci.yml`), `working-directory: cadre-archi-entreprise` |

## Lot L1 — détail

### MVP-E01-F01 · Monorepo et outillage
- Arborescence de `architecture.md` : `packages/{domaine,application,api,front}`, `packages/adaptateurs/{fichiers,sqlite,assistant,rendu,applications,notification}`.
- Domaine : type `Result<T, E>` (`ok`, `err`) — premier élément partagé, utilisé par tous les use cases.
- Scripts racine : `lint`, `typecheck`, `test`, `depcruise`, `verifier` (les quatre).
- Preuves outillées (tests dans `outillage/`) : dependency-cruiser échoue sur un import interdit (fixtures) ; le lint refuse `any`.

### MVP-E01-F03 · Internationalisation
- vue-i18n, `fr` par défaut et repli ; un fichier par rubrique (`commun`, `navigation`, `statut`).
- `statut.json` : libellé de chaque code neutre des huit types (schémas YAML de la spec) ; clé `statut.<type>.<code>`.
- Composables `useI18nStatut` (libellé d'un statut, repli sur le code) et `useFormat` (dates ISO, échéances `AAAA`, `AAAA-Tn`, `AAAA-MM-JJ`, nombres, montants, pourcentages via `Intl`).
- Une date ISO `AAAA-MM-JJ` est lue en date locale (pas de décalage de fuseau).
- Tests : couverture des codes de statut ; toute clé `t('…')` du code existe dans `fr` ; lint qui signale un texte en dur.

## Lot L2 — détail

### MVP-E01-F02 · Docker compose et service de rendu
- `docker-compose.yml` : `api`, `front`, `rendu-python` ; volume nommé `referentiel` monté sur `/data/referentiel` (api).
- `rendu-python` et `api` sans port publié, sur le réseau interne uniquement.
- Script `scripts/verifier-volume.sh` : écrit un fichier dans le volume, recrée les conteneurs, vérifie sa présence.

### MVP-E01-F04 · Intégration continue
- Jobs : `verifications` (install `--frozen-lockfile`, lint, typecheck, test, depcruise, `pnpm audit --audit-level high`), `rendu-python` (pytest), `images` (`docker compose build`).
- Déclenchement : push et pull request sur `develop-cadre`, `epic/**`, `lot/**`, chemins `cadre-archi-entreprise/**`.
- Lockfile obligatoire : échec explicite s'il est absent.

## Critères de sortie de l'epic
- [x] `pnpm verifier` passe à la racine du projet
- [x] `pnpm audit --audit-level high` ne remonte rien
- [x] pytest du service de rendu passe
- [x] Images construites, stack démarrée, volume persistant vérifié (si Docker disponible)
- [x] Features E01 cochées dans le backlog

## Bilan
- Vérifié localement : `pnpm verifier` (27 tests, 0 violation de dépendances), `pnpm audit --audit-level high` propre, pytest (2 tests), stack Docker démarrée (3 conteneurs sains), volume persistant après `down`/`up`, api et rendu non publiés, rendu sans accès sortant, utilisateurs non root.
- Non vérifié : l'exécution du workflow GitHub Actions (premier passage au push).
- Vitest monté en 4+ pour corriger `tinypool` (critique) ; à réévaluer si un plugin se plaint.
- Build Docker derrière un proxy : secret optionnel `ca` (voir `docker-compose` et les Dockerfiles).
- Prochain epic : MVP-E02 · Domaine (séquence : F01 → F02 → F03 → F04).
