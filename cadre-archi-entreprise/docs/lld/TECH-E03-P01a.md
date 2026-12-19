# LLD court · TECH-E03-P01a · Socle Playwright et filet vert

Préalable de TECH-E03 (`backlog/technique/E03-machines-a-etats/EPIC.md`, § « Préalable ») : figer en Playwright les parcours qui passent aujourd'hui, avant toute ligne de la refonte. Ce lot ne corrige rien : il fige l'existant. P01b (scénarios cibles en `test.fail()`) et P01c (budget) suivent.

## 1. Où vit la suite : un paquet `packages/e2e`

- **Paquet à part plutôt que dans `packages/front`** : la suite joue l'application **entière** (BFF, API, rendu Python, assistant), pas le front seul ; elle ne doit importer **aucun** paquet de Cadre (règle dependency-cruiser `e2e-boite-noire`) ; ses dépendances (`@playwright/test`, navigateur) ne doivent pas entrer dans l'image du front ; ses fichiers `*.spec.ts` restent hors de la collecte Vitest (`*.test.ts`).
- Arborescence :

```
packages/e2e/
  playwright.config.ts   Chromium seul, baseURL http://localhost:3000 (CADRE_E2E_PORT), workers 1, aucun nouvel essai,
                         traces et captures à l'échec, rapport HTML (packages/e2e/rapport)
  outillage/
    environnement.ts     ports, chemins, variables de l'API et du BFF (émetteur d'essai, groupes par rôle)
    pile.ts              globalSetup : faux services, rendu Python, front construit, session Architecte enregistrée
    jeu.ts               rechargerJeu() : copie du jeu de référence, API relancée dessus
    factices.ts          AssistantFactice HTTP (compatible OpenAI) et miroir endoflife
    processus.ts         lancement, attente, arrêt des processus
    test.ts              `test` des parcours : fixture automatique → rechargerJeu() à chaque nouveau fichier
    lancer-pile.ts       `pnpm --filter @cadre/e2e pile` : la pile seule, pour écrire un parcours à la main
  parcours/<parcours>.spec.ts   un fichier par parcours métier
  tests/*.test.ts        tests Vitest de l'outillage (script du faux modèle)
```

## 2. Session de test sans IdP (BFF)

- `packages/front/server/bff/session-essai.ts` ; routes `server/routes/auth/essai/{session.get, jwks.get, .well-known/openid-configuration.get}.ts` ; composition dans `server/utils/bff.ts` (`useSessionEssai`, même magasin de sessions que le BFF) ; contrôle au démarrage dans `plugins/demarrage.ts`.
- `CADRE_SESSION_ESSAI=actif` : le BFF joue son propre émetteur OIDC sous `<url publique>/auth/essai` (clé ES256 tirée au démarrage, en mémoire). `GET /auth/essai/session?role=architecte` signe un jeton d'accès (`sub` `essai.architecte`, groupe `cadre-essai-architecte`, audience `CADRE_OIDC_AUDIENCE`) et pose la session comme un retour d'IdP. Le navigateur ne voit aucun jeton.
- **Refus** : démarrage refusé si `NODE_ENV=production` ou si l'URL publique n'est pas `http://localhost|127.0.0.1` ; 404 sur `/auth/essai/*` sans la variable. Tests : `packages/front/tests/server/session-essai.test.ts`. Documenté dans `docs/conventions/securite.md`.
- **Aucun changement d'API** : l'API pointe `CADRE_OIDC_ISSUER` sur l'émetteur d'essai et vérifie le jeton comme un autre. Le rôle Architecte porte l'administration (« Admin » dans le menu).

## 3. Jeu de données rechargé avant chaque fichier

- `rechargerJeu()` (appelé par la fixture automatique `jeuDuFichier` de `outillage/test.ts` au premier test de chaque fichier ; un `beforeAll` qui ouvre une page appelle d'abord `assurerJeuDuFichier`) : arrêt de l'API précédente (fichier pid), copie de `seeds/referentiel` dans un dossier neuf, API relancée depuis ses sources (`node --import tsx`, comme `pnpm dev`) avec `CADRE_REFERENTIEL`, index, conversations, lots, traces et préparation sous ce dossier. Environ 2 s par fichier.
- Les fichiers partagent une API : `workers: 1`. Les tests d'un même fichier s'enchaînent sur le même jeu (`describe.serial` quand l'un s'appuie sur l'autre).
- **Après la bascule SQLite** (TECH-E03 S0x), `rechargerJeu()` appellera `pnpm jdd:charger seeds/referentiel` : seul ce fichier change, pas les parcours.

## 4. Dépendances externes remplacées

| Dépendance | Remplacement | Pourquoi ainsi |
| --- | --- | --- |
| IdP | Session d'essai du BFF | aucune saisie d'identifiant, l'API vérifie un vrai jeton signé |
| Modèle de l'assistant | **AssistantFactice HTTP** : faux fournisseur compatible OpenAI (`CADRE_ASSISTANT_URL=http://127.0.0.1:<port>/v1`), réponses scriptées d'après le dernier message | aucune modification de la composition de l'API (`main.ts`) ni du code applicatif ; l'adaptateur `openai` et toute la chaîne des outils du chat restent ceux de production ; aucun appel à un vrai modèle |
| endoflife.date | Miroir factice (`CADRE_ENDOFLIFE_URL`, http local permis par la configuration) | aucun appel sortant, produits connus fixes |
| Rendu pptx | Service Python réel, lancé par la pile | les exports sont vérifiés pour de vrai |

Extensions : `CADRE_EXTENSIONS=architecture,capacite,budget` (comme les postes des passes de test).

## 5. Règles d'écriture des parcours

- `import { expect, test } from '../outillage/test.ts'` ; sélecteurs `getByRole`, `getByLabel`, `getByText` ; jamais de classe CSS ni d'attente fixe.
- Un parcours entre au filet s'il passe deux fois de suite à l'identique ; sinon il est listé pour P01b avec sa raison, sans correction de l'application.
- Règle de la refonte : un parcours du filet ne se réécrit que sur décision du porteur (changement de comportement).

## 6. Commandes et CI

- `pnpm e2e` (racine) : construit le front (`nuxt build`) puis joue la suite. Poste où `pnpm dev` occupe 3000 : `CADRE_E2E_PORT=3100 pnpm e2e` (autres ports : `CADRE_E2E_PORT_API`, `_FACTICES`, `_RENDU` ; dossier : `CADRE_E2E_DOSSIER` ; sorties : `CADRE_E2E_SORTIE`). Le service de rendu prend `services/rendu-python/.venv` s'il existe (`CADRE_E2E_PYTHON` sinon).
- CI : `.github/workflows/cadre-e2e.yml`, sur `epic/**` et `lot/**` (push et PR) : installation, Python du rendu, Chromium, `pnpm e2e`, rapport HTML et traces en artefact, journaux des services en cas d'échec.
