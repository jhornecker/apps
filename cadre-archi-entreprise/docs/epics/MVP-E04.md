# Spec d'epic — MVP-E04 · Sécurité et identité

**Branche d'epic** : `epic/MVP-E04-securite-et-identite` (depuis `develop-cadre`)
**Objectif** : connexion OIDC derrière un BFF (serveur Nuxt), session et échanges protégés, rôles issus des groupes de l'IdP et contrôlés **dans chaque use case**, secrets externalisés. Lève l'écart n°1 du bilan d'E03 (`Reindexer` et `restaurerVersion` sans contrôle de rôle, `auteur` fourni par l'appelant).
**Chaîne** : complète (refinement → LLD → dev-back → audit) pour la sécurité ; ici le LLD de chaque feature est la section « détail » du lot ci-dessous, la spec d'epic en tenant lieu (CLAUDE.md : « sauf si la spec d'epic en tient lieu »). Audit en fin de lot.

## Lotissement

| Lot | Branche | Features | Pourquoi ensemble |
| --- | --- | --- | --- |
| L1 | `lot/MVP-E04-L1` | F04 Configuration et secrets · F01 Connexion OIDC et BFF | F04 est le socle de F01 (la configuration OIDC et la clé de session sont des secrets) ; F01 consomme le port `Configuration` |
| L2 | `lot/MVP-E04-L2` | F02 Session, CSRF et en-têtes · F03 Rôles et contrôle d'accès | Les deux s'appuient sur F01 : F02 durcit le BFF et l'API, F03 relie l'identité vérifiée aux use cases |

L2 dérive de l'epic après fusion de L1.

## Décisions techniques

| Sujet | Choix |
| --- | --- |
| Rôle (domaine) | `Role` = schéma zod `architecte \| decideur \| porteur \| lecteur` (codes neutres), dans `domaine`. La matrice action → rôles est dans `application` (`securite/permissions.ts`) : c'est une règle d'application, pas de cohérence des objets |
| Identité (port) | `Identite.utilisateur()` retourne l'`Utilisateur` courant (`id`, `roles`) ou `undefined`. Une instance **par requête** : l'API en construit une après vérification du jeton, puis compose les use cases avec elle. Adaptateurs : OIDC (jeton vérifié), mémoire (tests) |
| Contrôle d'accès | Helper `autoriser(deps, action, objet?)` appelé en première ligne de chaque use case. Erreurs `non_authentifie` et `non_autorise` (déjà au domaine) retournées en `Result`. `auteur` n'est plus un paramètre : il est l'ID de l'utilisateur courant |
| Journal des refus | Port `JournalAcces.refus({ utilisateur, usecase, objet })` ; l'adaptateur de l'API écrit une ligne JSON. Jamais de jeton, de groupe, de nom ni de contenu d'objet |
| Configuration (port) | `Configuration.lire(cle)` asynchrone (un vault est asynchrone). Adaptateur variables d'environnement ; `ConfigurationComposee` chaîne des sources (point d'extension vault : une source de plus, sans toucher au reste). `lireParametres` valide un lot de clés et retourne **toutes** les anomalies d'un coup |
| Secrets | Valeur enveloppée dans `Secret` : `toString`, `toJSON` et l'inspection Node renvoient `[secret]` ; `reveler()` est le seul accès. Les messages d'erreur citent le **nom** de la clé, jamais sa valeur |
| Démarrage | L'API et le BFF refusent de démarrer (exception au démarrage, code de sortie 1) avec la liste des clés manquantes ou invalides |
| Variables | Préfixe `CADRE_` partagé API/BFF : `CADRE_URL_PUBLIQUE`, `CADRE_OIDC_ISSUER`, `CADRE_OIDC_CLIENT_ID`, `CADRE_OIDC_CLIENT_SECRET` (secret), `CADRE_OIDC_SCOPES`, `CADRE_OIDC_AUDIENCE`, `CADRE_OIDC_CLAIM_GROUPES`, `CADRE_GROUPES_ARCHITECTE\|DECIDEUR\|PORTEUR\|LECTEUR` (listes séparées par des virgules), `CADRE_SESSION_CLE` (secret, ≥ 32 caractères), `CADRE_SESSION_DUREE`. Modèle dans `.env.exemple` |
| BFF | Nuxt serveur (Nitro). Logique pure et testable dans `packages/front/server/bff/` (openid-client v6, PKCE S256, `state`, `nonce`), routes Nitro minces dans `server/routes/auth/` et `server/api/` (proxy). Le front n'importe aucun paquet `@cadre/*` |
| Session | Cookie `cadre_session` : `HttpOnly`, `Secure` (hors développement local), `SameSite=Lax`, `Path=/`, **chiffré** AES-256-GCM (clé dérivée de `CADRE_SESSION_CLE`). Il ne contient qu'un identifiant de session et une échéance ; **les jetons restent dans un magasin côté serveur** (`MagasinSessions`, mémoire en MVP : les sessions ne survivent pas à un redémarrage, reconnexion transparente via l'IdP) |
| Expiration | Durée de session bornée (`CADRE_SESSION_DUREE`, 8 h par défaut). Jeton d'accès renouvelé avec le jeton de rafraîchissement s'il existe ; sinon, ou en cas d'échec, session détruite et `401` |
| CSRF | Jeton aléatoire lié à la session, lu par le front via `GET /auth/session`, renvoyé en en-tête `X-CSRF-Token` sur toute écriture (`POST`, `PUT`, `PATCH`, `DELETE`). Comparaison à temps constant. Contrôle en plus de l'en-tête `Origin` quand il est présent |
| API | Fastify. Un hook `onRequest` exige `Authorization: Bearer` sur toute route hors `/sante`, vérifie le jeton (`jose` : signature via JWKS de l'émetteur, `iss`, `aud`, `exp`), mappe les groupes en rôles, attache l'`Identite` à la requête. Aucun jeton dans les logs |
| En-têtes | CSP stricte (`default-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'none'`), HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin`, `Permissions-Policy` fermée, sur le BFF et sur l'API (CSP `default-src 'none'`) |
| CORS | Fermé : aucun en-tête `Access-Control-*` n'est jamais émis ; une requête avec `Origin` étranger vers le BFF est refusée en écriture |
| Débit | `@fastify/rate-limit` côté API, clé = utilisateur (sinon IP), limite générale paramétrable ; limite plus stricte exposée en helper pour les routes LLM et import (les routes arrivent dans d'autres epics) |
| Dépendances | Nouvel adaptateur `packages/adaptateurs/configuration` (variables d'environnement) ; `packages/adaptateurs/identite` (jeton OIDC → `Identite`). Aucun import entre adaptateurs ; la composition est dans `api` |

## Hypothèses à valider (la spec ne les tranche pas)

1. **Administrateur** : la spec n'a que quatre rôles. `Reindexer` est réservé à l'`architecte` ; `ConfigurerTheme` et `ConfigurerConnecteur` aussi (epics suivants).
2. **Rôles multiples** : un utilisateur dans plusieurs groupes cumule les rôles (union des droits) ; sans groupe reconnu, il n'a **aucun rôle** et tout use case refuse (y compris la lecture).
3. **Droits de lecture** : tout rôle reconnu peut lire (historique, comparaison). Écriture : la matrice de `permissions.ts` ; pour les objets métier, les commandes de E05 la complèteront (un test vérifie que chaque action déclarée a au moins un rôle).
4. **Jeton d'accès portant les groupes** : l'IdP est configuré pour émettre la revendication de groupes dans le **jeton d'accès** (Entra : « groups » ou rôles d'application ; Keycloak : mapper de groupes). Sinon aucun rôle, donc accès refusé (échec sûr). Au-delà du seuil de groupes d'Entra (jeton avec revendication de dépassement), même résultat : à traiter par rôles d'application.
5. **Sessions en mémoire** en MVP (un seul conteneur front). Un magasin partagé (fichier ou Redis) se branche derrière `MagasinSessions`.
6. **Pas de mode « local »** : le spec cite un adaptateur `Identite` « local » ; en MVP, le développement local utilise Keycloak en conteneur ou un IdP de test. L'adaptateur mémoire sert aux tests uniquement.

## Lot L1 — détail

### MVP-E04-F04 · Configuration et secrets
- `application` : ports `Configuration`, `Secret`, `lireParametres`, `ConfigurationMemoire` ; tests : clés manquantes toutes listées, valeur invalide, défaut appliqué, secret masqué (`String`, `JSON.stringify`, `util.inspect`), source de secours.
- `adaptateurs/configuration` : `ConfigurationEnv` (lit `process.env` injecté), `ConfigurationComposee` ; contrat de test commun avec la version mémoire.
- `api` : `lireConfiguration` devient asynchrone et passe par le port ; message de démarrage clair ; tests sur les cas manquant/invalide et sur l'absence de valeur de secret dans le message.
- `.env.exemple` (sans valeur sensible) ; `docker-compose` : secrets passés par variables d'environnement ou `env_file` hors dépôt.

### MVP-E04-F01 · Connexion OIDC et BFF
- `front/server/bff/oidc.ts` : découverte, URL d'autorisation (PKCE S256, `state`, `nonce`), échange du code, renouvellement, URL de déconnexion (fin de session IdP si l'IdP l'expose), au-dessus d'`openid-client` v6 ; testé contre un faux IdP en mémoire (module `openid-client` simulé par une interface `ClientOidc` injectée).
- `routes/auth/connexion.get.ts` → redirection ; `routes/auth/retour.get.ts` → échange, création de session, redirection vers l'URL demandée (relative uniquement, anti open-redirect) ; `routes/auth/deconnexion.post.ts` ; `routes/auth/session.get.ts` → `{ connecte, utilisateur?, csrf? }`.
- Aucun jeton dans une réponse ni dans un cookie lisible : test qui parcourt les réponses de chaque route.
- Proxy `server/api/[...chemin].ts` : relaie vers `apiUrl` avec `Authorization: Bearer`, retire `Cookie` et `Authorization` entrants, ne suit pas les redirections.

## Lot L2 — détail

### MVP-E04-F02 · Session, CSRF et en-têtes
- Cookie scellé (AES-256-GCM, 12 octets d'IV aléatoires, étiquette d'authentification), altération détectée, expiration.
- Contrôle CSRF dans le proxy ; en-têtes de sécurité en middleware Nitro et hook Fastify ; limitation de débit.
- Tests : cookie altéré refusé, écriture sans jeton CSRF → 403, avec mauvais jeton → 403, `Origin` étranger → 403, lecture sans jeton → autorisée ; en-têtes présents sur toutes les réponses ; aucun `Access-Control-*` ; 429 après dépassement.

### MVP-E04-F03 · Rôles et contrôle d'accès
- Domaine : `Role`. Application : ports `Identite`, `JournalAcces` ; `permissions.ts` ; `autoriser`. Adaptateur `identite` : vérification du jeton (`jose`), mappage groupes → rôles. API : hook d'authentification et composition par requête.
- Use cases existants mis à jour : `Reindexer`, `listerVersions`, `comparerVersions`, `restaurerVersion` (plus de paramètre `auteur`).
- **Test de refus pour chaque commande** : tableau paramétré (commande × rôle) ; un test de garde échoue si un use case exporté de `application` ne figure pas dans la matrice.

## Critères de sortie de l'epic
- [x] `pnpm verifier` passe ; dependency-cruiser confirme l'isolation des nouveaux adaptateurs
- [x] Le démarrage de l'API et du BFF est refusé, avec message clair, si un secret obligatoire manque ; aucun secret dans un message, un log ou une sérialisation
- [x] Le navigateur ne reçoit jamais de jeton (test sur chaque route d'authentification)
- [x] Cookie `HttpOnly`/`Secure`/`SameSite=Lax`, chiffré ; altération et expiration refusées
- [x] Écriture sans jeton CSRF refusée ; en-têtes de sécurité présents ; CORS fermé ; limitation de débit active
- [x] Jeton invalide (signature, émetteur, audience, expiration) refusé par l'API ; rôles issus des groupes
- [x] Chaque use case contrôle le rôle ; refus journalisés sans donnée sensible ; test de refus par commande

## Bilan
- `pnpm verifier` : 482 tests, 0 violation (application sans Node, adaptateurs `configuration` et `identite` isolés). Build Nuxt validé ; le BFF sans configuration s'arrête avec la liste des paramètres manquants (code 1).
- Audit L1 + L2 (indépendant, lecture seule) : « à reprendre » → corrigés : redirection post-connexion (tabulation et caractères de contrôle), limitation des jetons invalides par IP avant vérification, nonce CSP limité aux blocs émis par Nuxt, corps et délai du proxy bornés, session détruite sur 401 de l'API, document de découverte comparé à l'émetteur et délai du fetch. **Les corrections n'ont pas été ré-auditées** (tests ajoutés pour chacune).
- Écart levé : `Reindexer` et `restaurerVersion` contrôlent le rôle ; `auteur` vient de l'identité (écart n°1 du bilan d'E03).
- **Dette / écarts assumés**
  1. Jeton d'accès : pas de contrôle du type `at+jwt` ni de `azp` ; si l'audience égale le client_id, un ID token serait accepté. À durcir avec l'IdP réel.
  2. Renouvellement du jeton non sérialisé par session (refresh à rotation : deux requêtes concurrentes peuvent déconnecter) ; le refresh token n'est pas révoqué à la déconnexion.
  3. Les en-têtes de sécurité dépendent d'un middleware Nitro : à vérifier sur les assets statiques en conteneur ; pas de limite de débit sur `/auth/connexion` ni de préfixe `__Host-` du cookie.
  4. Sessions en mémoire (perdues au redémarrage du BFF).
  5. Composition des use cases par requête (`identite` + `journalAccesJson`) à câbler avec les routes de E05 ; `/moi` est la seule route authentifiée.
  6. Aucun écran de connexion : le front E07 appellera `/auth/connexion`, `/auth/session` et `useApi`.
- Prochain epic : MVP-E05 · API et use cases.

## Lot L3 (correctifs de démarrage du front, ajoutés après la fusion de l'epic)
- **F05 · CSP en développement** : `nuxt dev` injecte des scripts et styles en ligne (état `window.__NUXT__`, Vite) que la CSP stricte bloquait : l'application ne se montait pas (« Cannot create proxy with a non-object »). Le middleware de sécurité pose en développement une CSP assouplie (`script-src` et `style-src` avec `'unsafe-inline'`, `connect-src` avec `ws:`), uniquement sous `import.meta.dev` ; la production garde la CSP à nonce, testée inchangée.
- **F06 · Connexion en échec sans boucle** : quand l'IdP était injoignable, `/auth/connexion` répondait 500, la page d'erreur de Nuxt se rendait avec le layout principal, qui relançait la connexion, et ainsi de suite. Le BFF redirige maintenant vers `/connexion-impossible` (journal : code d'erreur seul) et le layout s'arrête après une tentative en moins de 20 s.
- Vérifié dans Chromium contre `nuxt dev` avec un IdP volontairement injoignable : 0 erreur CSP, l'application se monte, atterrit sur « Connexion impossible » et ne boucle plus. **Non vérifié** : le parcours complet avec un vrai IdP (Entra).
- **Audit du lot L3 (indépendant)** : fusion possible après corrections, appliquées : la CSP de développement est construite à partir de celle de la production en ne remplaçant que cinq directives (`form-action 'self'` manquait) ; `'unsafe-eval'` retiré et WebSocket limité à `ws://localhost:*` et `ws://127.0.0.1:*` (revérifié dans Chromium) ; cause journalisée contrainte à un code sûr ou « inconnue » (erreur non-Error, code objet ou trop long) ; `securite.md` mentionne l'exception `import.meta.dev`. Restent : la logique `sessionStorage` du layout et la page « Connexion impossible » ne sont testées que par la fonction pure et par navigateur ; les échecs de `/auth/retour` renvoient encore du JSON brut au navigateur ; une boucle avec saisie humaine à l'IdP de plus de 20 s n'est pas détectée.

## Lot L4 (diagnostic de la connexion refusée)
- **F07 · Diagnostic d'un échec d'échange du code** : `/auth/retour` répondait 401 `connexion_refusee` sans rien journaliser, ce qui rendait indiscernables un secret client erroné, une URI de redirection inconnue et un scope refusé. Le BFF journalise maintenant une ligne `{"evenement":"connexion_refusee","cause":…,"erreur":…,"aadsts":…}` : code `openid-client`, code OAuth (`invalid_client`…) et code Microsoft `AADSTSxxxxx` extraits par motif strict ; jamais le message, l'URL ni le secret (test avec un message piégé). **Lot non audité, non fusionné** : à auditer avant la fusion dans l'epic.
- **F08 · Diagnostic des jetons (développement)** : un 401 de l'API ne dit pas pourquoi (émetteur v1 au lieu de v2, audience, signature, expiration, rôle absent). `CADRE_DEBUG_JETON=1` fait journaliser par l'API, pour chaque jeton, le résultat, la raison exacte de `jose` (`ERR_JWT_CLAIM_VALIDATION_FAILED` + revendication en cause, `ERR_JWT_EXPIRED`…), l'en-tête (`alg`, `kid`, `typ`), une liste blanche de revendications **décodées sans signature** (`iss`, `aud`, `sub`, `oid`, `tid`, `ver`, `azp`, `scp`, `roles`, dates, et la revendication des rôles configurée) et ce qui était attendu. **Jamais le jeton, ni nom ni adresse** (tests). Ignoré dès que `NODE_ENV=production` ; un diagnostic qui lève ne change jamais la décision d'accès. À retirer ou laisser éteint une fois la configuration d'Entra validée.
- **F09 · Un seul `.env` en développement** : le front ne lisait que son propre dossier, alors que l'API lit désormais le `.env` de la racine. Les deux processus de `pnpm dev` ne voyaient donc pas la même configuration. Symptôme : `CADRE_OIDC_SCOPES` ignoré par le BFF, l'URL d'autorisation partait avec `scope=openid profile email` (sans l'étendue de l'API), le jeton obtenu était destiné à Microsoft Graph, l'API le refusait en 401, le BFF détruisait la session et renvoyait vers l'IdP. Le script `dev` du front passe maintenant `--dotenv=../../.env` (sans effet si le fichier n'existe pas ; les variables déjà exportées restent prioritaires). Vérifié : l'URL d'autorisation contient bien `api://…/access_as_user`.

## Jeu de données de démonstration (seeds)
- **F10 · Seeds** : `seeds/referentiel/` contient 80 objets fictifs (dix par type, entreprise imaginaire « Distrinova »), cohérents entre eux, **produits** par `packages/api/scripts/generer-seeds.ts` (validation par les schémas et les règles de cohérence du domaine ; `pnpm seeds:generer`). `seeds/appliquer.sh` les copie dans le référentiel **une seule fois** (jamais d'écrasement ; `CADRE_SEEDS=0` désactive). Le service `seeds` de `docker-compose.yml` (sans réseau) tourne avant l'API ; `pnpm seeds` fait la même chose en développement local. Tests : relecture par l'adaptateur de fichiers réel (dix objets par type, aucune anomalie, liens et cohérence), requêtes de l'application et alertes E11 sur ces données, API servant les huit types avec l'index SQLite réel, non-dérive entre fichiers versionnés et générateur.
- **Non vérifié** : le démarrage réel de `docker compose up` (pas de daemon dans l'environnement de développement de la session) ; en particulier l'écriture du conteneur `seeds` (utilisateur `node`) dans le volume. **Lot non audité.**
