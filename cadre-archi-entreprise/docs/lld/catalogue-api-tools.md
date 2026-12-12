# LLD — Catalogue d'API et catalogue de tools commun

**Base** : `epic/UX-E05-refonte-adherences` (commit `50c12d03`) · **PR** : vers `epic/UX-E05-refonte-adherences`, documentation seulement · **Date** : 12 décembre 2026 · **Statut : ouverte, questions au porteur au § 10.** Aucun code avant la fin de la remise d'équerre (TECH-E02) et le feu vert du porteur.

**Epic** : [UX-E18](../../backlog/ux/E18-catalogue-api-tools/EPIC.md) · **Annexe** : [état des lieux des droits, route par route](catalogue-api-tools-annexe-droits.md)

Données : tous les exemples sont fictifs. Aucun nom de client.

## Ce qui n'est pas vérifié

- **Génération de l'OpenAPI** : non essayée. `z.toJSONSchema` (zod 4.6.7) est déjà utilisé par le chat et le MCP sur des schémas d'entrée ; il n'a pas été passé sur les 335 schémas d'entrée et de sortie. Certains schémas (transformations, `z.custom`, dates) peuvent sortir en « n'importe quoi » (`unrepresentable: 'any'`) : à mesurer à l'étape C1.
- **Simulation générique des commandes** (§ 5.3) : c'est le pari technique de la conception. Non prototypé. Une étape d'essai est prévue avant d'en dépendre.
- **Swagger UI sous la CSP stricte du front** : non essayé.
- **Droits** : la colonne « propriété » de l'annexe est déduite du code ; quatre cas seulement ont été essayés.
- Le serveur MCP de lecture n'a pas été lancé pendant cette étude (lecture du code seulement).

## 0. En bref

- **Le catalogue d'API** est la seule vérité. Chaque route de l'API se décrit elle-même au moment où elle s'enregistre : nom, nature (lecture, aperçu ou commande), schéma d'entrée, schéma de sortie, action de droits, résumé. L'OpenAPI 3.1 est **généré** de ce registre ; une copie versionnée (`docs/api/openapi.json`) et un test empêchent toute dérive. Une page **Swagger UI** dans Cadre (architecte) affiche le catalogue et permet d'essayer les appels avec ses propres droits.
- **Le catalogue de tools** est une projection du catalogue d'API : un tool = une route, décrite pour un modèle. Il remplace les trois listes actuelles (périmètre MCP, lots MCP, registre et catalogue de saisie du chat). Ce que l'API sait faire, un tool peut le faire, sauf exclusion écrite.
- **Un seul chemin** : un tool s'exécute en appelant la route de l'API, avec le jeton de l'utilisateur. Les droits, la validation, les limites et le journal sont ceux de l'API. L'assistant de Cadre n'appelle plus les fonctions métier : il passe par le serveur MCP, avec la provenance **Assistant**.
- **Provenance prouvée**, jamais déclarée : `interface` (le front, par le BFF), `assistant` (jeton interne court émis par l'API pour un tour de chat), `autre` (Claude, Copilot… par le MCP). Au départ, `autre` est en **lecture seule** ; l'API le refuse elle-même (403).
- **Les écritures de l'assistant** restent confirmées par l'utilisateur : le tool demande une **simulation** à l'API, la carte du chat montre le résultat, et la confirmation exécute la commande. C'est le même geste que la validation d'un lot d'écriture.
- **État des lieux des droits** : 335 routes, toutes protégées par jeton, et chaque cas d'usage contrôle son rôle. **Trois trous confirmés** (un porteur agit sur l'initiative d'un autre porteur) et un quatrième lu dans le code. Aucun filtrage par portefeuille aujourd'hui (décidé, non codé).

## 1. Inventaire de l'existant

### 1.1 L'API

| Élément | Où | État |
| --- | --- | --- |
| Serveur | `packages/api/src/serveur.ts` | Fastify 5. Hook d'authentification sur toutes les routes sauf `/sante`. |
| Routes | `routes.ts` + 11 fichiers `routes-*.ts`, `chat.ts` | **335 routes** (115 GET, 217 POST, 1 PUT, 1 PATCH, 1 DELETE). |
| Aides | `routes-aide.ts` | `commande()` (POST `/commandes/<nom>`) et `lecture()` (GET) : entrée validée par zod, cas d'usage composé pour l'identité de la requête, sortie validée par zod, extensions inactives masquées. **320 routes** passent par ces deux aides. |
| Routes « brutes » | `chat.ts`, `routes.ts`, `routes-idees.ts`, `routes-personnes.ts`, `routes-enjeux-tags.ts`, `serveur.ts` | **15 routes** écrites à la main (fichiers binaires, flux du chat, personnes, périmètres, `/moi`, `/sante`). |
| Erreurs | `erreurs.ts` | Traduction unique des codes métier en statuts HTTP. `non_authentifie` → **401**, `non_autorise` → **403** (c'est déjà le cas aujourd'hui), `objet_introuvable` → 404, conflits → 409. |
| Documentation | — | **Aucune** : pas d'OpenAPI, pas de Swagger. Les schémas zod existent mais restent dans le code. |
| Maquette | `packages/maquette/src/routeur.ts` | Un « faux Fastify » du navigateur reçoit les **mêmes** enregistrements de routes et les rejoue sans réseau. Tout ce que l'on ajoute aux aides doit continuer à marcher là. |

Deux particularités comptent pour la suite :

- **17 lectures passent par POST** : les exports (`/commandes/exporterSlide*`, `exporterRoadmap`, `exporterNotationParc`, `telechargerSchemaEvaluation`, `/exports/liste`). On ne peut donc pas déduire « lecture » de la méthode HTTP : la nature doit être écrite.
- Les sorties sont **toujours** validées par un schéma zod : on a déjà, route par route, la matière d'un OpenAPI complet.

### 1.2 Les droits

Détail route par route : [annexe](catalogue-api-tools-annexe-droits.md). Synthèse :

| Constat | Détail |
| --- | --- |
| Toutes les routes exigent un jeton | Sauf `/sante`. 401 sinon. |
| Les droits sont dans les cas d'usage | `autoriser(deps, action)` en première ligne (après le contrôle du format de l'identifiant pour 37 d'entre eux). Mesuré sur les 333 cas d'usage : **chacun contrôle l'action qui porte son nom**, aucun n'est sans contrôle. |
| Matrice | `PERMISSIONS` : 342 actions. Rôles : architecte, décideur, porteur, lecteur, responsable de la production. |
| Répartition des routes | tous les rôles : 114 · architecte seul : 119 · architecte + porteur : 43 · architecte + décideur : 21 · architecte + décideur + porteur : 14 · connectés même sans rôle (idéation) : 12 · responsable de la production : 4 · décideur seul : 3 · architecte + responsable de la production : 2 · sans action (`/sante`, `/moi`, `/parametrage/personnes/acces`) : 3. |
| Propriété | « Le porteur seulement sur ses initiatives » est contrôlé dans le cas d'usage, au cas par cas (`roleSurObjet`, `droitSurInitiative`, `SIENNES`…). Il n'y a pas de règle commune. |
| Portefeuille | **Aucun filtrage par portefeuille** : tout rôle lit tout (114 routes « tous »). Décision du porteur du 12 décembre (modification et détail filtrés, roadmap complète) : **non codée**, TECH-E02-F05 étape 2. |
| Actions sans route | `comparerVersions`, `restaurerVersion`, `consulterConnaissance`, `demanderValidationLot`, `expirerIdees` (planificateur), et les actions propres au chat (`proposerModification`, `remplirDepuisSource`, `proposerMasse`, `preparerMasseSource`, `importerCollecte`). |

**Trous de droits trouvés** (un porteur agit sur l'initiative d'un autre porteur) :

| Commande | Rôles | Constat | Vérifié |
| --- | --- | --- | --- |
| `repondreQualification` | A P | Aucun contrôle de propriété. | **Essayé** : 200 pour un porteur qui n'est ni porteur ni créateur de l'initiative. |
| `renseignerValeur` | A P | Aucun contrôle de propriété. | **Essayé** : 200, coût modifié. |
| `joindreDocument` | A P | Aucun contrôle de propriété, et **aucun contrôle de type** : un porteur peut joindre un document à tout objet existant (application, décision…). | **Essayé** sur une initiative : 200. Le cas « autre type d'objet » est lu dans le code. |
| `qualifierDepuisEdb` | A P | Aucun contrôle de propriété ; écrit la qualification proposée par le modèle et consomme un appel au modèle. | Lu dans le code, non essayé. |

Pour comparaison, `modifierObjet` et `noterValeur` refusent bien (403, essayés).

**Petites incohérences** (sans risque immédiat) :

- `accesPersonnes` (`GET /parametrage/personnes/acces`) n'appelle pas `autoriser` ; il ne rend qu'un booléen « l'écran est ouvert pour vous ». Acceptable, mais ce sera la seule route du catalogue sans action : à marquer explicitement.
- Le fichier `backlog/technique/E02-remise-d-equerre/TECH-E02-F05-droits-portefeuille.md` décrit encore `TOUS = ROLES` ; l'étape 1 est déjà faite (`ROLES_LECTURE_GENERALE`).

### 1.3 Le serveur MCP

| Élément | Où | État |
| --- | --- | --- |
| Lecture | `packages/mcp` (processus séparé) | Outils pris dans le registre du chat (`application/src/chat/registre.ts`, marqués `mcp`), bornés par `perimetre.ts` à **initiatives et décisions** (`PERIMETRE_V1`) : 12 outils au plus, `lire_schema` exclu. Dépôt en lecture seule, **index propre rafraîchi toutes les 60 s**. Audience OIDC distincte (`CADRE_MCP_AUDIENCE`). |
| Écriture | `mcp/src/outils-ecriture.ts`, `api/src/mcp-ecriture.ts` | `preparer_lot`, `etat_lot`, `appliquer_lot`, montés **dans le processus de l'API** si `CADRE_MCP_ECRITURE=actif`, scope `cadre.ecriture`. V1 : applications et initiatives seulement (`domaine/src/lot-ecriture.ts`). Validation toujours dans la page Cadre. |
| Exécution | `mcp/src/composition.ts` | Le MCP **compose les cas d'usage lui-même** (avec des adaptateurs inertes) : il n'appelle pas l'API. Les droits sont donc les mêmes, mais ni la validation des routes, ni les limites de l'API, ni son journal ne s'appliquent. |
| Public | décision du 12 décembre, 9 h | Le MCP public reste **en lecture seule**. |

### 1.4 L'assistant (chat)

| Élément | Où | État |
| --- | --- | --- |
| Registre | `application/src/chat/registre.ts` | 13 outils de lecture (rechercher, fiche, listes, Flash, matrices, carte des capacités, ADR en attente, jurisprudence, schéma, versions, connaissance). Les rôles viennent de `PERMISSIONS`. |
| Outils propres au chat | `chat/outils-*.ts`, `chat/source/` | `proposer_creation` (7 types), `proposer_modification`, `proposer_masse`, `preparer_masse_source`, `remplir_depuis_source`, `lire_tableau`, `decrire_type`, `poser_question`. |
| Catalogue de saisie | `domaine/src/catalogue-saisie.ts` | Les **12 commandes** par lesquelles l'assistant peut écrire (`modifierObjet`, `modifierRegle`, `mettreAJourApplication`, `definirPriorite`, `noterValeur`, trois commandes budget, `definirStatutBudget`, `changerStatut`, `modifierLot`, `changerStatutLot`) et leurs champs. |
| Exécution | `application/src/composition.ts` | Le chat tourne **dans le processus de l'API** et appelle les cas d'usage **directement**, composés pour l'utilisateur connecté. Les écritures attendent la confirmation de l'utilisateur (carte). |

### 1.5 Ce qui diverge

| Ce que l'API sait faire | Assistant | MCP lecture | MCP écriture |
| --- | --- | --- | --- |
| 115 lectures GET + 17 lectures POST | 13 lectures | 12 lectures, initiatives et décisions seulement | — |
| ~200 commandes | 12 commandes de saisie + 7 créations | — | 2 types (applications, initiatives) |
| Exemple : lier une initiative à des capacités (`lierInitiative`, `gererLien`) | **non** | non | non |
| Exemple : lots, dépendances, budget de campagne, enjeux et résultats clés | partiel (lots, budget) | non | non |

Chaque nouvelle fonction de Cadre demande aujourd'hui trois ajouts à la main pour être visible des modèles. C'est ce que la cible supprime.

## 2. Modèle cible

```
                 ┌─────────────────────── API Cadre (seule vérité) ───────────────────────┐
  front ── BFF ──┤ hook : jeton → identité + PROVENANCE                                   │
                 │ catalogue d'API (registre) ── OpenAPI 3.1 ── /catalogue/openapi.json   │
  assistant ─────┤ routes : entrée zod → droits (cas d'usage) → sortie zod                │
  (jeton interne)│ règle de provenance : « autre » = lecture seule                        │
                 └──────────────────────────────▲─────────────────────────────────────────┘
                                                │ appel de la route, avec le jeton de l'appelant
                 ┌──────────────────────────────┴─────────────────┐
                 │ serveur MCP (dans le processus de l'API)       │
                 │ catalogue de tools = projection du catalogue    │
  Claude, ───────┤ tools/list filtré par rôle + provenance          │
  Copilot…       └────────────────────────────────────────────────┘
```

### 2.1 Le registre du catalogue d'API

Une entrée par route, écrite **au même endroit que la route** (dans l'appel à `commande()` ou `lecture()`), pour qu'elle ne puisse pas être oubliée :

```ts
// packages/api/src/catalogue.ts (nouveau) — forme indicative
type EntreeCatalogue = {
  readonly operation: string            // nom stable : 'creerInitiative', 'lireFiche'…
  readonly methode: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  readonly chemin: string               // '/commandes/creerInitiative', '/objets/:id'
  readonly nature: 'lecture' | 'apercu' | 'commande'
  readonly action: Action | null        // action de PERMISSIONS ; null seulement pour /sante, /moi, accesPersonnes
  readonly domaine: string              // regroupement Swagger : 'initiatives', 'budget', 'adherences'…
  readonly resume: string               // une phrase, en français
  readonly entree: z.ZodType            // le schéma déjà utilisé par la route
  readonly sortie: z.ZodType | 'fichier' | 'flux'
  readonly outil?: DescriptionOutil | false   // § 3 ; false = jamais exposé à un modèle
}
```

- `commande()` et `lecture()` reçoivent un objet `meta` (`nature`, `domaine`, `resume`, `outil`) en plus de ce qu'elles ont déjà. Le nom, la méthode, le chemin, l'action et les schémas sont **déjà** dans leurs arguments : rien n'est recopié.
- Une troisième aide, `routeDecrite()`, sert aux 15 routes brutes (fichiers, flux, personnes) : elle enregistre l'entrée puis délègue à Fastify.
- L'action est vérifiée **au démarrage** : elle doit exister dans `PERMISSIONS`.
- La **nature** est écrite, pas déduite : un export en POST est une `lecture`. `apercu` = calcule sans écrire (prévisualisations existantes, simulation).

Le registre est une donnée pure (pas de Fastify) : le faux routeur de la maquette l'alimente de la même façon.

### 2.2 L'OpenAPI et Swagger UI

- **Génération** : `genererOpenApi(catalogue, extensions)` produit un document OpenAPI **3.1** (compatible JSON Schema 2020-12, la cible par défaut de `z.toJSONSchema`). Entrée en `io: 'input'`, sortie en `io: 'output'`. Les erreurs sont décrites une fois (`components.responses` : 400, 401, 403, 404, 409, 413, 429) avec leur code neutre. Chaque opération porte `x-cadre-nature`, `x-cadre-action` et `x-cadre-roles` (tirés de `PERMISSIONS`).
- **Pas de `@fastify/swagger`** : il construit l'OpenAPI à partir des schémas attachés aux routes Fastify (validation ajv). Les routes de Cadre valident avec zod, et la maquette n'exécute pas Fastify : attacher des schémas à Fastify ferait une deuxième validation et une deuxième source. Un générateur d'environ 150 lignes sur le registre est plus simple et reste la seule vérité.
- **Route** : `GET /catalogue/openapi.json`, nature `lecture`, nouvelle action `lireCatalogueApi`. Le document est **filtré par extension active** (comme les sorties).
- **Swagger UI** : une page du front, **Paramétrage › Catalogue d'API**, qui affiche `swagger-ui-dist` (Apache-2.0, version 5.x) sur ce document. L'API n'étant jamais exposée au navigateur (règle du BFF), la page est servie par le front et « Essayer » passe par le BFF : on essaie **avec ses propres droits**, comme dans l'application. `@fastify/swagger-ui` n'a donc pas sa place non plus.
- **Copie versionnée et test de non-dérive** : `docs/api/openapi.json` est régénéré par `pnpm catalogue:api`. Un test compare le document généré à la copie : toute route ajoutée, retirée ou dont le schéma change fait échouer le test tant que la copie n'est pas régénérée (on voit la différence dans la PR).
- **Trois autres tests** : toute route Fastify a une entrée au catalogue (et l'inverse) ; toute entrée a une action connue de `PERMISSIONS` (sauf les trois exceptions nommées) ; l'annexe des droits (`docs/api/droits.md`) est **générée** du catalogue et comparée de même. L'état des lieux de l'annexe actuelle devient ainsi un document tenu à jour automatiquement.

### 2.3 La provenance

La provenance dit **par quel canal** arrive l'appel. Elle est calculée par le hook d'authentification à partir du jeton, jamais lue dans un en-tête ou un argument.

| Provenance | Preuve | Droits |
| --- | --- | --- |
| `interface` | Jeton OIDC d'audience `CADRE_OIDC_AUDIENCE` (celui que le BFF garde). | Rôle de l'utilisateur. |
| `assistant` | **Jeton interne** signé par l'API (clé tenue par l'API seule), émis au début d'un tour de chat : `sub` = utilisateur, rôles recopiés de son jeton, `aud = cadre-assistant`, identifiant de conversation, durée de vie 5 minutes. Jamais remis au navigateur ni au modèle. | Rôle de l'utilisateur, **toutes** les natures (les commandes restent confirmées, § 5). |
| `autre` | Jeton OIDC d'audience `CADRE_MCP_AUDIENCE` (Claude, Copilot… par le MCP). | Rôle de l'utilisateur **et** natures permises à `autre` : au départ `lecture` seulement. |

Règle dans l'API, après l'authentification et avant le cas d'usage : si la nature de l'entrée du catalogue n'est pas permise à la provenance, **403** `provenance_non_permise` (journalisé). Le réglage `CADRE_PROVENANCE_AUTRE` (`lecture` par défaut, puis `apercu`, `tout`) permettra d'ouvrir plus tard, client par client, sans changer de code (« le serveur permettra tout »).

Défense en profondeur : pour une provenance `autre` en lecture seule, la route compose aussi les cas d'usage avec `DepotLectureSeule` (celui du MCP actuel). Même si une route était mal classée, rien ne s'écrirait.

« Pas de fichier à déposer » (porteur, 12 décembre) : les routes de dépôt (`joindreDocument`, `deposerFichierChat`, `importerDocuments`…) sont des commandes, donc fermées à `autre` par la même règle.

### 2.4 Le 401 et le 403

Déjà en place : 401 `non_authentifie` (pas connecté ou jeton invalide), 403 `non_autorise` (connecté, droit refusé), 403 `aucun_role`, 403 `domaine_non_autorise`. On ajoute 403 `provenance_non_permise`. Le code `non_autorise` reste le même pour ne pas casser le front ; seul le vocabulaire de la documentation change.

## 3. Le catalogue de tools

Un tool est **une entrée du catalogue d'API décrite pour un modèle**. Il n'y a plus de liste de tools à part.

```ts
type DescriptionOutil = {
  readonly nom: string            // snake_case, stable : 'lier_initiative'
  readonly description: string    // pour le modèle : quand l'utiliser, ce qu'il rend
  readonly exemples?: readonly string[]
}
```

- **Exposition par défaut** : toute entrée de nature `lecture` ou `apercu` est un tool, sauf `outil: false`. Une entrée `commande` est un tool si `outil` est renseigné. **Jamais exposées** (`outil: false`, liste figée par un test) : personnes et rôles, périmètres, export complet du référentiel, santé, licence, restauration de version, réglages de notifications, paramétrage de l'idéation, `/moi`, `/sante`, le catalogue lui-même.
- **Schéma d'entrée du tool** = schéma d'entrée de la route (`z.toJSONSchema`, `io: 'input'`), avec les identifiants de chemin ramenés dans les arguments.
- **Sortie** : la sortie de la route, **délimitée** (`<donnee>`) et tronquée comme aujourd'hui (`resultatDelimite`, 12 000 caractères). Les sorties « fichier » rendent un lien de téléchargement dans Cadre, pas le contenu.
- **Annotations MCP** : `readOnlyHint` = nature `lecture`/`apercu` ; `destructiveHint` = commandes qui retirent ou changent un statut.
- **`tools/list`** : filtré par **rôle** (`PERMISSIONS`) et par **provenance** (§ 2.3). Un client `autre` en lecture seule ne voit aucune commande.
- **`tools/call`** : appelle la route de l'API par `serveur.inject()` (même processus), avec le jeton de l'appelant. Tout ce que l'API contrôle s'applique, une seule fois, au même endroit.

Ce que cela remplace :

| Aujourd'hui | Demain |
| --- | --- |
| `mcp/src/perimetre.ts` (types, restrictions) | Supprimé. Le périmètre est celui du rôle et de la provenance. |
| `application/src/chat/registre.ts` (13 outils) | Supprimé. Les 13 lectures sont des routes qui existent déjà (`/rechercher`, `/objets/:id`, `/flash`…). |
| `domaine/src/catalogue-saisie.ts` (12 commandes) | Gardé **comme description des champs** (genres, ambiguïtés) pour les cartes ; la liste des commandes possibles vient du catalogue. |
| Outils MCP d'écriture (`preparer_lot`…) | Deviennent des entrées du catalogue (les routes `/commandes/creerLot`… existent déjà). |

## 4. Le serveur MCP cible

- **Un seul serveur MCP, dans le processus de l'API** (`/mcp`), comme l'écriture aujourd'hui. Le processus séparé de lecture (avec son index à 60 s de retard) est retiré une fois la bascule faite. Raison : `tools/call` appelle l'API par `inject()`, sans réseau, avec un index toujours à jour. Alternative à trancher (Q2) : garder un processus séparé qui appelle l'API par HTTP.
- Le protocole JSON-RPC actuel (`protocole.ts`), les limites (`limites.ts`) et le contrôle d'`Origin` sont gardés.
- Le scope `cadre.ecriture` devient inutile pour l'assistant (sa provenance suffit) ; il reste l'interrupteur des clients `autre` quand on ouvrira l'écriture.

## 5. L'assistant passe par le MCP

### 5.1 Lectures

À chaque tour, l'API émet le jeton interne (provenance `assistant`), ouvre un client MCP **en mémoire** sur le serveur MCP du même processus, et donne au modèle la liste `tools/list` qu'il reçoit. Le modèle appelle les tools ; chaque appel devient un appel de route. L'assistant ne compose plus de cas d'usage.

### 5.2 Écritures : simulation, carte, confirmation

Le porteur garde la confirmation (« la carte du chat = l'écran de validation des lots »). Une commande appelée par l'assistant suit toujours ce chemin :

1. Le modèle appelle le tool de la commande.
2. Le serveur MCP, voyant la provenance `assistant` et une nature `commande`, **n'exécute pas** : il demande à l'API une **simulation** de la commande (§ 5.3) et range une **proposition** (commande, entrée, résultat simulé, empreinte des objets lus) dans la conversation.
3. Le chat affiche la carte (avant / après, refus éventuels avec leur code).
4. L'utilisateur confirme : la route `confirmerProposition` rejoue la commande **réelle** avec l'identité de l'utilisateur (provenance `interface`), après avoir vérifié que les objets n'ont pas changé depuis la simulation (empreinte ; sinon conflit et nouvelle simulation).

Plusieurs commandes d'un même tour forment un **lot** : on réutilise le moteur des lots d'écriture (UX-E14), en élargissant une opération à « une commande du catalogue et son entrée ». La carte du chat et la page « Lot à valider » montrent la même chose.

### 5.3 La simulation générique

Aujourd'hui, chaque aperçu est écrit à la main (`previsualiserArbitrage`, simulation des lots par type…). Cible : un en-tête **émis par le serveur MCP seulement** (jamais accepté venant du BFF ou d'un client externe) demande à la route de composer les cas d'usage avec un **dépôt de simulation** : les lectures passent au vrai dépôt, les écritures restent en mémoire et sont rendues comme différences. Seules les commandes marquées `simulable` au catalogue l'acceptent : celles qui n'écrivent que dans le dépôt d'objets (pas de notification, pas de rendu, pas d'appel au modèle, pas de fichier). Les autres ne sont pas proposables par l'assistant tant qu'elles n'ont pas d'aperçu dédié.

Point dur à vérifier par un essai (étape C2-a) : l'index SQLite dérivé et les verrous d'écriture (`enEcriture`) doivent suivre le dépôt de simulation sans écrire.

### 5.4 Les fonctions propres au chat deviennent des API

| Fonction | Route cible | Nature |
| --- | --- | --- |
| Lire les cellules d'un tableau déposé (`lire_tableau`) | `GET /chat/conversations/:id/fichiers/:fichier/cellules` | lecture |
| Préparer une mise à jour en masse (`proposer_masse`, `preparer_masse_source`) | `POST /apercus/masse` | aperçu |
| Remplir depuis une source (`remplir_depuis_source`) | `POST /apercus/remplissage` | aperçu |
| Proposer une création ou une modification | la commande elle-même, en simulation (§ 5.3) | commande |
| Fichier d'arbitrage d'une masse | `GET …/arbitrage.xlsx` (existe) | lecture (fichier) |
| Décrire les champs d'un type (`decrire_type`) | `GET /catalogue/types/:type` | lecture |
| Poser une question à l'utilisateur (`poser_question`) | reste un geste du chat, pas une API | — |

Comme ce sont des routes, elles entrent au catalogue, donc dans l'OpenAPI et dans les tools : on pourra les ouvrir plus tard aux assistants externes en changeant seulement le réglage de provenance.

## 6. Sécurité

| Règle | Comment |
| --- | --- |
| Chacun ne voit que ce à quoi il a droit | Les droits restent dans les cas d'usage. Le catalogue n'en ajoute pas, il les **affiche** (`x-cadre-roles`) et les **teste**. Le filtrage par portefeuille (TECH-E02-F05) s'appliquera aux tools sans travail de plus, puisqu'un tool est une route. |
| Le modèle ne décide pas de ses droits | Rôle de l'utilisateur et provenance prouvée ; aucun argument de tool ne porte d'identité, de rôle ou de provenance. |
| Le code écrit, jamais le modèle | Une commande de l'assistant n'est exécutée qu'après confirmation ; une commande d'un client `autre` est refusée (lecture seule). |
| Jeton interne | Clé de signature générée au démarrage ou tirée d'un secret (`CADRE_JETON_ASSISTANT_CLE`), jamais journalisée ; audience propre ; 5 minutes ; refusé s'il arrive par le BFF ou par `/mcp` depuis l'extérieur. |
| En-tête de simulation | Accepté seulement en appel interne (`inject`) avec la provenance `assistant` ; ignoré sinon. |
| Données non fiables | Sorties délimitées, rappel dans chaque description de tool (comme aujourd'hui). |
| Swagger UI | Page réservée à l'architecte (`lireCatalogueApi`) ; « Essayer » passe par le BFF et ses protections (cookie, CSRF). Le document ne contient aucun secret ni exemple réel. |
| Journal | Une ligne par appel de tool : outil, provenance, statut, durée ; jamais les arguments. |

## 7. Effets sur les autres travaux

- **TECH-E02 (remise d'équerre, en cours)** : aucun fichier de code touché par cette LLD. Les trois trous de droits (§ 1.2) sont des corrections de sécurité qui peuvent entrer dans TECH-E02 (Q1).
- **TECH-E02-F05 (portefeuille)** : indépendant ; le catalogue le rend visible (`x-cadre-roles`) et testable route par route.
- **UX-E14 (lots d'écriture)** : le moteur est gardé et élargi (opération = commande du catalogue). Les trois outils MCP deviennent des entrées du catalogue.
- **Maquette** : le registre est une donnée pure, alimentée par le faux routeur ; la page Swagger UI marche aussi dans la maquette.
- **Découpage cœur / pétales** (idée du 12 décembre) : le catalogue est l'endroit naturel où un module déclare ses routes ; un module inactif disparaît de l'OpenAPI et des tools.

## 8. Découpage en étapes

| Étape | Contenu | Couche | Feature |
| --- | --- | --- | --- |
| **C0** | Corriger les trois trous de droits + test « un porteur n'agit pas sur l'initiative d'un autre » sur toutes les commandes A P. | application | F01 |
| **C1-a** | Registre du catalogue dans `commande()`, `lecture()`, `routeDecrite()` ; nature, domaine, résumé sur les 335 routes ; tests « toute route est décrite » et « toute action existe ». | API, maquette | F02 |
| **C1-b** | Générateur OpenAPI 3.1, `GET /catalogue/openapi.json`, copie `docs/api/openapi.json`, test de non-dérive, annexe des droits générée. | API | F03 |
| **C1-c** | Page Swagger UI (Paramétrage, architecte), maquette comprise. | front, maquette | F04 |
| **C2-a** | Essai de la simulation générique sur 3 commandes (`lierInitiative`, `modifierObjet`, `ajouterLot`) ; décision de poursuivre ou d'écrire des aperçus dédiés. | application | F08 |
| **C2-b** | Provenance : jeton interne, calcul dans le hook, règle « autre = lecture », `CADRE_PROVENANCE_AUTRE`. | API | F05 |
| **C2-c** | Catalogue de tools généré ; serveur MCP unique dans l'API ; `tools/call` par `inject()` ; retrait de `perimetre.ts`. | mcp, API | F06 |
| **C3-a** | L'assistant lit par le MCP (client MCP en mémoire, jeton interne) ; retrait des 13 outils du registre. | application, API | F07 |
| **C3-b** | L'assistant écrit par simulation + carte + confirmation ; lots élargis à toute commande simulable. | application, API, front | F08 |
| **C3-c** | Fonctions du chat en routes (`/apercus/masse`, cellules d'un tableau, `decrire_type`…). | API, application | F09 |
| **C3-d** | Retrait des anciennes listes ; processus MCP de lecture retiré ; documentation (`docs/mcp.md`, conventions IA et sécurité). | tous | F10 |

C1 n'a aucun effet visible pour l'utilisateur (hors la page Swagger) et peut se faire seul. C2 et C3 changent le chemin de l'assistant : à faire après C1, en séquence (un seul travail serveur à la fois).

## 9. Tests de fin

- [ ] Toute route Fastify a une entrée au catalogue, et l'inverse (C1-a).
- [ ] Le document OpenAPI généré est identique à `docs/api/openapi.json` (C1-b).
- [ ] L'annexe des droits générée est identique à `docs/api/droits.md` (C1-b).
- [ ] Un lecteur reçoit 403 sur `/catalogue/openapi.json` ; un architecte l'obtient (C1-b).
- [ ] Un porteur reçoit 403 sur `repondreQualification`, `renseignerValeur`, `joindreDocument`, `qualifierDepuisEdb` pour l'initiative d'un autre porteur (C0).
- [ ] Un client `autre` ne voit aucune commande dans `tools/list` et reçoit 403 `provenance_non_permise` s'il en appelle une (C2-b, C2-c).
- [ ] Un jeton interne présenté par le BFF ou par un client externe est refusé (C2-b).
- [ ] L'assistant d'un lecteur ne voit aucune commande ; celui d'un porteur ne voit pas `lier_initiative` (réservé à l'architecte), celui d'un architecte le voit (C3-a).
- [ ] Une commande de l'assistant n'écrit rien avant la confirmation, et la confirmation échoue en conflit si l'objet a changé (C3-b).
- [ ] Aucune importation de cas d'usage dans `chat/` pour exécuter un tool (règle depcruise) (C3-d).

## 10. Questions au porteur

Une à la fois, dans cet ordre. Réponses à reporter ici.

- **Q1 — Les trois trous de droits** : on les corrige tout de suite dans la remise d'équerre (TECH-E02), ou on attend l'étape C0 de ce chantier ? *Recommandation : tout de suite, ce sont des corrections de sécurité de quelques lignes, sans effet visible pour un architecte.*
- **Q2 — Où vit le serveur MCP** : un seul serveur dans le processus de l'API (index toujours à jour, appel sans réseau ; le conteneur MCP séparé disparaît), ou garder un processus séparé qui appelle l'API par HTTP ? *Recommandation : dans l'API.*
- **Q3 — Qui voit le catalogue d'API (Swagger UI)** : l'architecte seulement, ou tout rôle (chacun ne pouvant essayer que ce qu'il a le droit de faire) ? *Recommandation : l'architecte seulement pour démarrer.*
- **Q4 — Les assistants externes en lecture** : peuvent-ils télécharger les exports (pptx, xlsx), qui sont des lectures, ou seulement lire les données ? *Recommandation : données seulement au départ ; les exports passent en « aperçu », ouvrable par client.*
- **Q5 — Les commandes non simulables** (celles qui envoient une notification, appellent le modèle ou produisent un fichier) : l'assistant ne les propose pas du tout, ou les propose avec une carte « sans aperçu » ? *Recommandation : ne pas les proposer en V1.*
