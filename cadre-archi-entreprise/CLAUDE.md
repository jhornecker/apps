# Cadre — règles du projet

Cadre est un outil d'animation de la démarche d'architecture : instruire les initiatives, faire trancher les décisions (ADR) en revue d'architecture, tracer la trajectoire vers la cible. La spécification du MVP est `docs/spec.md` ; pour ce qui a été ajouté depuis (roadmap, budget, adhérences), les specs d'epic et les conventions font foi. Les maquettes de référence sont dans `docs/maquettes/`.

## Stack

- Monorepo pnpm, TypeScript `strict` partout.
- `packages/domaine` et `packages/application` : TypeScript pur, aucune dépendance de framework.
- `packages/api` : Fastify (ou Hono), une route par use case.
- `packages/front` : Nuxt 4 + Vue 3 (sources dans `packages/front/app/`) (Composition API, `<script setup lang="ts">`), vue-i18n.
- `services/rendu-python` : python-pptx / python-docx, appelé par l'API.
- Stockage : répertoire de fichiers `.md` monté en volume + index SQLite dérivé (`better-sqlite3`).
- Tests : Vitest (TS), Playwright (parcours front), pytest (rendu).
- Livraison : `docker-compose` (api, front, rendu-python), un volume pour le référentiel.

## Règles non négociables

1. **Architecture hexagonale + clean** : les dépendances pointent vers le domaine. Détails : @docs/conventions/architecture.md
2. **Typage strict, une source de vérité par type** : schémas zod, ID typés, énumérations en codes neutres. Détails : @docs/conventions/typage.md
3. **Sécurité** : OIDC + BFF, aucun secret dans le dépôt, entrées validées, markdown assaini. Détails : @docs/conventions/securite.md
4. **Front Nuxt** : fidèle aux maquettes, aucun texte en dur, composants partagés. Détails : @docs/conventions/front-nuxt.md
5. **IA** : uniquement via le port `Assistant`, sorties en brouillon, tracées. Détails : @docs/conventions/ia.md
6. **Stockage** : fichiers `.md`, écriture atomique, historique, index dérivé. Détails : @docs/conventions/stockage.md
7. **Tests** : un test par use case avec adaptateurs en mémoire. Détails : @docs/conventions/tests.md

## Méthode de travail

- Une feature = un fichier dans `backlog/` ; chaque epic a sa spec d'epic qui lotit les features par 2 ou 3 : `docs/epics/<EPIC>.md` pour les lots MVP à 6, `backlog/ux/<EPIC>/EPIC.md` pour les epics UX. Le LLD (`docs/lld/<FEATURE>.md`) est exigé pour le domaine, les ports et la sécurité, sauf si la spec d'epic en tient lieu.
- Branches : `develop-cadre` ← `epic/<EPIC>-<slug>` ← `lot/<EPIC>-L<n>`. Les branches de lot et d'epic se poussent au fil de l'eau ; rien n'est fusionné dans `develop-cadre` sans validation du porteur. Un seul agent écrit sur une branche à la fois. Détails : @docs/conventions/branches.md
- Chaîne d'agents : `refinement` → `architecte-lld` → `dev-back` / `dev-front` → `audit`. Voir @docs/conventions/workflow.md
- Le domaine et les ports se font en séquence ; seuls les adaptateurs et les écrans se parallélisent (worktrees).
- Avant de terminer une tâche : `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` doivent passer.
- **Écrans** : une maquette HTML (`docs/maquettes/`) est validée par le porteur avant tout développement d'écran.
- **Décisions structurantes** (changement de schéma d'un type, règle de gestion) : depuis le 3 décembre 2026, plus d'ADR projet (décision du porteur). La décision s'écrit dans la feature ou l'`EPIC.md` du backlog, et dans la convention concernée (`typage.md`, `stockage.md`). Les ADR de `docs/adr/` restent valables pour ce qu'ils décrivent. `docs/spec.md` décrit le MVP et n'est plus tenu à jour : pour le modèle courant, les schémas zod et les conventions font foi ; à régulariser avant la mise en production.
- Réponses et commits concis ; commits en français, au présent (« Ajoute la commande DeciderADR »).

## Commandes

```bash
pnpm install
pnpm dev            # api + front en local (sans le service de rendu pptx/docx)
pnpm dev:rendu      # service Python de rendu sur 127.0.0.1:8000 (pip install -r services/rendu-python/requirements.txt au préalable)
# ou, en Docker (port publié pour l'API de `pnpm dev`) : docker compose -f docker-compose.yml -f docker-compose.dev-rendu.yml up -d rendu-python
pnpm test           # vitest sur tous les packages
pnpm typecheck
pnpm lint
pnpm depcruise      # règles de dépendances hexagonales
pnpm e2e            # filet Playwright (front construit, jeu fictif rechargé par fichier ; CADRE_E2E_PORT si 3000 est pris)
docker compose up   # stack complète
```
