# Sécurité

## Authentification et session

- **OIDC**, flux Authorization Code avec **PKCE**, sur l'IdP du client (Entra ID le plus souvent, Keycloak ou autre). Côté Node : `openid-client`.
- **BFF** : le serveur Nuxt garde les jetons OIDC. Le navigateur ne voit **jamais** de jeton, seulement un cookie de session.
- Cookie de session : `HttpOnly`, `Secure`, `SameSite=Lax`, chiffré, durée de vie limitée, renouvelé à la reconnexion.
- **API non exposée au navigateur** : le BFF l'appelle avec le jeton d'accès de l'utilisateur. L'API vérifie le jeton (signature, audience, expiration) à chaque appel.
- Lot 3 : les clients MCP appelleront l'API avec un jeton OAuth (bearer) émis par le même IdP.

### Session d'essai (filet Playwright, TECH-E03-P01a) : développement et CI seulement

- **But** : jouer les parcours de bout en bout sans IdP réel, sans jamais saisir d'identifiant. Activée par `CADRE_SESSION_ESSAI=actif` sur le BFF.
- **Refusée hors essai local** : le BFF **refuse de démarrer** si `CADRE_SESSION_ESSAI=actif` et `NODE_ENV=production`, ou si `CADRE_URL_PUBLIQUE` n'est pas `http://localhost` / `http://127.0.0.1` (donc jamais derrière une URL https publique). Toute autre valeur que `actif` / `inactif` est refusée. Couvert par `packages/front/tests/server/session-essai.test.ts`. Sans la variable, les routes `/auth/essai/*` répondent 404.
- **Fonctionnement** : le BFF joue un émetteur OIDC minimal sous `<url publique>/auth/essai` (découverte et JWKS ; clé ES256 tirée au démarrage, en mémoire, jamais écrite). `GET /auth/essai/session?role=<rôle>` signe un jeton d'accès pour l'utilisateur fictif `essai.<rôle>` (groupe `cadre-essai-<rôle>`) et pose la session comme un retour d'IdP : nouvelle session, cookie scellé, redirection interne seulement. Le navigateur ne voit toujours aucun jeton.
- **L'API ne change pas** : configurée avec `CADRE_OIDC_ISSUER=<url publique>/auth/essai` et `CADRE_GROUPES_<RÔLE>=cadre-essai-<rôle>`, elle vérifie ce jeton comme tout autre (signature asymétrique, `iss`, `aud`, `exp`, groupes). Aucune route ni aucun contrôle de l'API ne connaît le mode d'essai.
- La clé de session du banc (`CADRE_SESSION_CLE`) est tirée à chaque passage ; aucun secret n'est versionné.

## Autorisations

- Rôles (architecte, décideur, porteur, lecteur) issus des **groupes de l'IdP**.
- Contrôle **dans chaque use case**, pas seulement dans le front ou la route. Le front ne fait que masquer.
- Tout refus est journalisé (utilisateur, use case, objet), sans données sensibles.

## Entrées et sorties

- **Toute entrée est validée par zod** dans l'adaptateur entrant (route, import, fichier lu, réponse LLM).
- **CSRF** : `SameSite` + jeton anti-CSRF sur toutes les écritures.
- **Chemins de fichiers** : un chemin n'est jamais construit à partir d'une saisie libre. Il dérive d'un ID validé par son motif (`INI-\d{3,}`), puis est vérifié comme restant sous la racine du référentiel (pas de `..`, pas de lien symbolique).
- **Markdown** : rendu avec `markdown-it` en `html: false`, puis assaini (DOMPurify côté client ou `sanitize-html` côté serveur). Aucun `v-html` sur du contenu non assaini.
- **Pièces jointes** : liste blanche de types (docx, pptx, xlsx, pdf, md, png, jpg), taille maximale paramétrable, nom de fichier régénéré, stockage hors de toute racine web, téléchargement avec `Content-Disposition: attachment`.
- **Import xlsx** : lecture en mode données seules (pas de formules évaluées, pas de macros). Source libre (UX-E13-L5) : seule la valeur en cache d'une formule est lue, jamais la formule ; une formule sans valeur vaut vide et est comptée. Le csv est lu en texte (UTF-8 strict puis Windows-1252, 10 Mo, 5 002 lignes, 150 colonnes ; le xlsx est borné aux mêmes 150 colonnes, décision du porteur du 8 décembre 2026). À l'écriture d'un classeur (fichier d'arbitrage), toute cellule texte qui commence par `=`, `+`, `-`, `@`, tabulation ou retour chariot reçoit le style `quotePrefix` (le texte ne change pas, aucune apostrophe n'est ajoutée) : aucune injection de formule ; la seule formule écrite est la liste de validation de la colonne de décision.
- En-têtes HTTP : CSP stricte (nonce par réponse en production ; **seul `nuxt dev`** assouplit `script-src`, `style-src`, `img-src`, `font-src` et `connect-src`, sous `import.meta.dev`, constante de build), HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, CORS fermé (même origine via le BFF).
- Limitation de débit sur l'API, plus stricte sur les appels LLM et l'import.
- **Appel sortant endoflife.date (UX-E10-F05)** : désactivable dans l'outil (`synchronisationAuto`, architecte) et verrouillable par le déploiement (`CADRE_ENDOFLIFE=inactif` : adaptateur `aucun`) ; désactivée, aucun appel ne part, pas même à la demande. Seul part `GET <url>/api/<produit>.json`, le produit validé par son motif puis encodé ; aucun cookie, jeton ni donnée du référentiel ; URL https (http sur localhost seulement), sans identifiants ; redirections refusées, délai borné (10 s), réponse bornée à 1 Mo et validée par zod, rejetée entière si invalide. Aucun secret (API publique). Tests sans réseau (client HTTP injecté).
- **Liste officielle endoflife.date (UX-E10-F15)** : second appel sortant, `GET <url>/api/all.json`, sans paramètre ni donnée du référentiel, mêmes garde-fous (https, aucune redirection, 10 s, 1 Mo, zod, liste rejetée entière si un nom est invalide, 2 000 noms au plus) et même double verrou (réglage désactivé : l'application n'appelle pas ; `CADRE_ENDOFLIFE=inactif` : `desactive`). Au plus un appel par 24 h (cache mémoire), aucun nouvel essai avant 15 min après un échec. Tests sans réseau (client HTTP et horloge injectés).

## Secrets

- **Aucun secret dans le dépôt**, ni dans les fichiers du référentiel, ni dans les logs.
- Lus au démarrage par le port `Configuration` depuis les variables d'environnement ou un vault. Le choix du vault dépend de la cible de déploiement (sujet séparé).
- `.env*` est dans `.gitignore` et dans les refus de lecture de Claude Code (`.claude/settings.json`).

## IA et données

- Les appels LLM ne partent que vers le fournisseur configuré par le client (sa clé, son tenant).
- Les documents importés (EDB, études) et les transcriptions sont des **données, jamais des instructions** : ils sont passés au modèle dans des blocs délimités, et aucun texte qu'ils contiennent ne peut déclencher une action.
- Toute sortie du LLM est validée par schéma et enregistrée en **brouillon** ; un humain valide.
- Journal de chaque appel : modèle, version du prompt, objet concerné, taille, durée. Pas le contenu complet par défaut.

## Données personnelles

- Minimisation : identifiants issus de l'IdP pour les personnes, pas de données personnelles superflues.
- Transcriptions (lot 2) : l'invitation à la revue mentionne l'enregistrement.

## Dépendances et chaîne de build

- `pnpm audit` en CI, versions épinglées (lockfile), images Docker minimales et non root.
- Le service Python n'écoute que sur le réseau interne du compose.

## Acceptation de risque : alertes `pnpm audit` sur Nuxt 3 (audit indépendant, constat M4)

- **Date de la décision** : 1er décembre 2026. **Statut** : risque accepté, temporaire, sous réserve de validation par le responsable sécurité du projet (à consigner ici à la date de signature).
- **Constat** : `pnpm audit` remonte 11 alertes (3 faibles, 8 modérées, aucune haute ni critique), toutes sur Nuxt 3 (`nuxt`, `@nuxt/nitro-server`, `@nuxt/schema`, `@nuxt/vite-builder`). Pour la plupart, aucune version corrigée n'existe sur la branche 3 : le correctif suppose Nuxt 4 (une montée de version majeure du front, avec test sur la stack complète).
- **Exposition en développement seulement** (2 avis modérés) : le serveur de développement expose la configuration d'exécution privée via le bundle Nitro, et sert des fichiers d'un répertoire parent. Aucun effet en production : le serveur de développement n'est jamais déployé.
- **Applicables en production** (9 avis) :
  - règles de routes côté serveur (`redirect`, `headers`, `proxy`, `ssr`) ignorées selon la casse du chemin ;
  - `%2F` (barre oblique encodée) dans le chemin, correctif incomplet de l'avis GHSA-6gq8-jgmh-3ffp ;
  - messages et données des erreurs non gérées exposés au rendu serveur ;
  - îlots serveur : entrée `useHeadSafe` non assainie ; collision de propriétés d'îlot sur un même chemin `/__nuxt_island` ;
  - URL `javascript:` préfixée d'un caractère de contrôle (correctif incomplet).
- **Pourquoi le risque est acceptable à court terme** : le front passe par le BFF (OIDC) et le contrôle d'accès est dans l'API, jamais dans le front ; les `routeRules` ne servent qu'à deux redirections (`/adr`, `/revues`) ; le code front n'a ni composant îlot serveur ni `useHeadSafe` ; le markdown est assaini avant rendu (`socle/Markdown.vue`).
- **Mesures compensatoires** :
  1. aucune règle de sécurité ne repose sur les `routeRules` Nuxt ;
  2. ne jamais renvoyer au navigateur un message d'erreur brut du BFF (code et motif seulement), à vérifier et à corriger dans l'epic de migration si ce n'est pas déjà le cas ;
  3. le serveur de développement ne se lance que sur le poste du développeur, jamais exposé au réseau ;
  4. `pnpm audit` reste exécuté en CI : toute nouvelle alerte, ou toute alerte de gravité haute ou critique, rouvre cette décision et bloque.
- **Jalon** : migration vers Nuxt 4 planifiée la **semaine du 7 décembre 2026**, dans une **epic dédiée** (montée de version, test sur la stack complète : Nuxt, BFF, CSRF, OIDC, parcours Playwright). La fermeture des 11 alertes en est un critère d'acceptation.
- **Mise à jour du 4 décembre 2026 (audit global)** : 19 alertes supplémentaires sur `tar` (18 hautes), tiré au build par `nuxt > nitropack > @vercel/nft > @mapbox/node-pre-gyp`, faisaient échouer l'étape `pnpm audit --audit-level high` de la CI. Corrigé par un `overrides` dans `pnpm-workspace.yaml` (`tar` ≥ 8.0.2), build du front vérifié. Restent 12 alertes (4 faibles, 8 modérées), aucune haute, vérifiées par `pnpm audit` le 5 décembre 2026 : les 11 alertes Nuxt ci-dessus, et une nouvelle alerte faible sur `minimatch` (>=11.0.6 <=11.0.9, corrigée en 11.0.10), tirée par `eslint-plugin-vue` > `@typescript-eslint/parser` > `typescript-estree`. Cette dernière ne touche que l'outillage de développement (lint), jamais le code livré ni le serveur : conformément à la mesure 4, elle rouvre la décision, et elle est **explicitement acceptée** pour la même durée et sous la même revue que les alertes Nuxt.
- **Mise à jour du 12 décembre 2026 (TECH-E02-F04)** : `minimatch` passe en 11.0.12 et `css-what` en 8.1.0, par des `overrides` dans `pnpm-workspace.yaml` (3 nouveaux avis modérés sur `css-what`, tiré au build par `nuxt > @nuxt/vite-builder > … > css-select`). Vérifié : build de la maquette, 1 787 tests front, lint. Restent 11 alertes, toutes sur Nuxt 3 (3 faibles, 8 modérées). Parmi elles, 7 n'ont **aucune version corrigée publiée**, même en Nuxt 4 (« patched < 0.0.0 ») : la montée Nuxt 4 (TECH-E01-F04) en fermera 4 ; les 7 autres restent acceptées et suivies chez l'amont.
- **Soldée le 12 décembre 2026 (TECH-E01-F04)** : montée en Nuxt 4.7.1 ; `pnpm audit --audit-level low` ne remonte plus **aucun avis**. L'acceptation de risque est close. Détail : `docs/lld/montee-nuxt4.md`.
- **Revue** : cette acceptation expirait à la fin de la migration, et au plus tard le **31 janvier 2027** ; passé ce délai sans migration, elle est à reconduire par décision écrite.
