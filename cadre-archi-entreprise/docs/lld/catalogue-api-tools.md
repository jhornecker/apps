# LLD — Catalogue d'API et catalogue de tools commun

**Base** : `epic/UX-E05-refonte-adherences` (commit `50c12d03`) · **PR** : vers `epic/UX-E05-refonte-adherences`, documentation seulement · **Date** : 12 décembre 2026 · **Statut : close le 12 décembre 2026 : Q1 à Q6 et Q8 tranchées, Q7 reportée.** Aucun code avant la fin de la remise d'équerre (TECH-E02) et le feu vert du porteur.

**Epic** : [UX-E18](../../backlog/ux/E18-catalogue-api-tools/EPIC.md) · **Annexe** : [état des lieux des droits, route par route](catalogue-api-tools-annexe-droits.md)

Données : tous les exemples sont fictifs. Aucun nom de client.

## Ce qui n'est pas vérifié

- **Génération de l'OpenAPI** : non essayée. `z.toJSONSchema` (zod 4.6.7) est déjà utilisé par le chat et le MCP sur des schémas d'entrée ; il n'a pas été passé sur les 335 schémas d'entrée et de sortie. Certains schémas (transformations, `z.custom`, dates) peuvent sortir en « n'importe quoi » (`unrepresentable: 'any'`) : à mesurer à l'étape C1.
- **Simulation générique des commandes** (§ 5.3) : c'est le pari technique de la conception. Non prototypé. Une étape d'essai est prévue avant d'en dépendre.
- **Swagger UI en local** : non essayé (page servie par l'API en développement, jeton collé dans « Authorize »).
- **Droits** : la colonne « propriété » de l'annexe est déduite du code ; quatre cas seulement ont été essayés.
- Le serveur MCP de lecture n'a pas été lancé pendant cette étude (lecture du code seulement).

## 0. En bref

- **Le catalogue d'API** est la seule vérité. Chaque route de l'API se décrit elle-même au moment où elle s'enregistre : nom, nature (lecture, aperçu ou commande), schéma d'entrée, schéma de sortie, action de droits, résumé. L'OpenAPI 3.1 est **généré** de ce registre ; une copie versionnée (`docs/api/openapi.json`) et un test empêchent toute dérive. Un **Swagger UI**, en local seulement (développement), affiche le catalogue et permet d'essayer les appels avec son jeton.
- **Des chemins par ressource** (décision du porteur, 12 décembre) : fin de `/commandes/<nom>`. `PATCH` sur la ressource pour les modifications, `POST /<ressource>/{id}/<geste>` pour les gestes métier, `POST`/`DELETE` pour les sous-objets. Les anciens chemins restent comme alias dépréciés pendant la migration (§ 2.5).
- **Côté front, un client par domaine** : conçu et codé à part ([clients-api-front.md](clients-api-front.md), PR 100), puis **généré** du catalogue quand il existera. La migration REST ne touche alors que les clients (§ 2.6). L'agrégation qui porte une règle va dans un cas d'usage exposé par l'API ; le BFF ne fait que de la composition d'écran, sans droits (§ 3.3).
- **Le catalogue de tools** est une projection du catalogue d'API : un tool = une intention sur une route, décrite pour un modèle. On ne liste qu'un socle choisi (une trentaine à une cinquantaine de tools) ; le reste du catalogue est atteignable par deux tools de découverte (`chercher_operation`, `appeler_operation`), § 3.2. Il remplace les trois listes actuelles (périmètre MCP, lots MCP, registre et catalogue de saisie du chat). Ce que l'API sait faire, un tool peut le faire, sauf exclusion écrite.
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
  readonly outil?: DescriptionOutil | readonly DescriptionOutil[] | false   // § 3 ; plusieurs intentions possibles (§ 3.1) ; false = jamais exposé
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
- **Route** : `GET /catalogue/openapi.json`, servie **seulement en local** (réglage `CADRE_SWAGGER=actif`, absent par défaut ; l'API refuse de démarrer avec ce réglage en production). Pas d'action de droits nouvelle : la route n'existe pas sur un environnement déployé. Le document est **filtré par extension active** (comme les sorties).
- **Swagger UI : en local seulement** (décision du porteur, 12 décembre 2026, 20 h 06 : « dans Cadre on ne voit pas le Swagger, juste en local »). Avec `CADRE_SWAGGER=actif`, l'API de développement sert `swagger-ui-dist` (Apache-2.0, version 5.x, dépendance de développement) sur `/catalogue/`. « Essayer » se fait avec le jeton du développeur, collé dans « Authorize » : mêmes droits que dans l'application. Aucune page dans le front, aucune entrée de menu, rien dans la maquette, rien dans les images de production. Pour un intégrateur, la référence est le fichier versionné `docs/api/openapi.json`.
- **Copie versionnée et test de non-dérive** : `docs/api/openapi.json` est régénéré par `pnpm catalogue:api`. Un test compare le document généré à la copie : toute route ajoutée, retirée ou dont le schéma change fait échouer le test tant que la copie n'est pas régénérée (on voit la différence dans la PR).
- **Trois autres tests** : toute route Fastify a une entrée au catalogue (et l'inverse) ; toute entrée a une action connue de `PERMISSIONS` (sauf les trois exceptions nommées) ; l'annexe des droits (`docs/api/droits.md`) est **générée** du catalogue et comparée de même. L'état des lieux de l'annexe actuelle devient ainsi un document tenu à jour automatiquement.

### 2.3 La provenance

La provenance dit **par quel canal** arrive l'appel. Elle est calculée par le hook d'authentification à partir du jeton, jamais lue dans un en-tête ou un argument.

| Provenance | Preuve | Droits |
| --- | --- | --- |
| `interface` | Jeton OIDC d'audience `CADRE_OIDC_AUDIENCE` (celui que le BFF garde). | Rôle de l'utilisateur. |
| `assistant` | **Jeton interne** signé par l'API (clé tenue par l'API seule), émis au début d'un tour de chat : `sub` = utilisateur, rôles recopiés de son jeton, `aud = cadre-assistant`, identifiant de conversation, durée de vie 5 minutes. Jamais remis au navigateur ni au modèle. | Rôle de l'utilisateur, lectures et aperçus. Une **commande** est refusée par l'API (403) : elle est simulée, puis rejouée par la confirmation avec la provenance `interface` (§ 5.2). |
| `autre` | Jeton OIDC d'audience `CADRE_MCP_AUDIENCE` (Claude, Copilot… par le MCP). | Rôle de l'utilisateur **et** natures permises à `autre` : au départ `lecture` seulement. |

Règle dans l'API, après l'authentification et avant le cas d'usage : si la nature de l'entrée du catalogue n'est pas permise à la provenance, **403** `provenance_non_permise` (journalisé). Le réglage `CADRE_PROVENANCE_AUTRE` (`lecture` par défaut, puis `apercu`, `tout`) permettra d'ouvrir plus tard, client par client, sans changer de code (« le serveur permettra tout »).

Défense en profondeur : pour une provenance `autre` en lecture seule, la route compose aussi les cas d'usage avec `DepotLectureSeule` (celui du MCP actuel). Même si une route était mal classée, rien ne s'écrirait.

« Pas de fichier à déposer » (porteur, 12 décembre) : les routes de dépôt (`joindreDocument`, `deposerFichierChat`, `importerDocuments`…) sont des commandes, donc fermées à `autre` par la même règle.

### 2.4 Le 401 et le 403

Déjà en place : 401 `non_authentifie` (pas connecté ou jeton invalide), 403 `non_autorise` (connecté, droit refusé), 403 `aucun_role`, 403 `domaine_non_autorise`. On ajoute 403 `provenance_non_permise`. Le code `non_autorise` reste le même pour ne pas casser le front ; seul le vocabulaire de la documentation change.

### 2.5 Des chemins par ressource (fin de `/commandes`)

**Décision du porteur (12 décembre 2026, 14 h 18)** : « PATCH pour les modifs, POST pour les gestes métier ». Ce qui le gênait : `/commandes/<nom>` masque la ressource. Les 217 routes `POST /commandes/<nom>` sont remplacées par des chemins qui nomment la ressource. Les lectures (GET) sont déjà rangées par ressource pour la plupart et ne changent pas dans cette étape.

**Règles de nommage**

| Ce que fait la commande | Verbe et chemin | Exemples (aujourd'hui → cible) |
| --- | --- | --- |
| Créer un objet | `POST /<ressources>` | `creerInitiative` → `POST /initiatives` ; `creerEquipe` → `POST /teams` |
| Modifier des champs d'un objet | `PATCH /<ressources>/{id}` | `modifierObjet` → `PATCH /objects/{id}` ; `modifierRegle` → `PATCH /rules/{id}` ; `mettreAJourApplication` → `PATCH /applications/{id}` |
| Modifier un groupe de champs qui a **son propre droit** | `PATCH /<ressources>/{id}/<partie>` | `noterValeur` → `PATCH /initiatives/{id}/value` ; `definirSousEnveloppes` → `PATCH /budget/initiatives/{id}/sub-envelopes` ; `definirPriorite` → `PATCH /initiatives/{id}/priority` |
| Ajouter, modifier, retirer un sous-objet | `POST`, `PATCH`, `DELETE /<ressources>/{id}/<sous-objets>[/{sid}]` | `ajouterLot` → `POST /initiatives/{initiative}/work-packages` ; `modifierLot` → `PATCH /work-packages/{lot}` ; `supprimerLot` → `DELETE /work-packages/{lot}` ; `ajouterResultatCle` → `POST /stakes/{enjeu}/key-results` |
| Geste métier sur un objet | `POST /<ressources>/{id}/<geste>` | `deciderAdr` → `POST /decisions/adr/{id}/decide` ; `cloturerCampagne` → `POST /budget/campaigns/{campagne}/close` ; `incorporerIdee` → `POST /ideas/{id}/incorporate` ; `changerStatut` → `POST /objects/{id}/change-status` |
| Geste métier sur une collection ou plusieurs objets | `POST /<ressources>/<geste>` | `arbitrerInitiatives` → `POST /budget/fiscal-years/{exercice}/arbitrate` ; `transformerTags` → `POST /tags/transform` ; `reindexer` → `POST /index/rebuild` |
| Export (lecture qui produit un fichier) | `GET /<ressources>/export…` si les paramètres tiennent dans l'URL, sinon `POST /<ressources>/exporter` (nature `lecture`) | `exporterSlideGaps` → `POST /matrice-gaps/exporter` ; `exporterListe` → `POST /objets/exporter` |
| Lien d'une fiche | `POST`, `DELETE /<ressources>/{id}/liens[/{type}/{cible}]` | `gererLien`, `lierInitiative` |

Principes :

1. **Une route = une action de `PERMISSIONS`**, comme aujourd'hui. On ne regroupe jamais deux actions derrière un même chemin et un même verbe : un `PATCH` qui toucherait des champs de droits différents (`modifierObjet` pour A P, `definirStatutBudget` pour A D) devient deux chemins (`PATCH /initiatives/{id}` et `PATCH /initiatives/{id}/budget/statut`). Le contrôle de droit reste par action, pas par champ.
2. **Le nom de l'opération ne change pas** : `operationId` de l'OpenAPI = nom de l'action (`deciderAdr`), nom du tool = sa forme snake_case (`decider_adr`). Le modèle ne voit jamais l'URL : **aucun effet sur le catalogue de tools**.
3. **Ressources** : le pluriel du type **en anglais** (décision du porteur du 14 décembre : les chemins de l'API sont en anglais ; le code, les noms d'opérations, les noms de tools et les champs JSON restent en français pour l'instant, le modèle en anglais est noté pour plus tard) (`initiatives`, `decisions`, `applications`, `capacites`, `enjeux`, `gaps`, `regles`, `nc`, `instances`, `technologies`, `evaluations`, `exercices`, `campagnes`, `portefeuilles`, `equipes`, `idees`, `lots-ecriture`, `conversations`, `personnes`). `/objets/{id}` reste pour les commandes génériques qui valent pour tous les types (modification, statut, commentaire, pièce jointe).
4. **Corps d'un `PATCH`** : les seuls champs à changer ; un champ absent ne change pas, `null` efface (comme aujourd'hui). L'empreinte de concurrence reste dans le corps (`empreinte`) ; passer à `If-Match` est une amélioration possible, hors périmètre.
5. **Identifiant dans le chemin, plus dans le corps** : `{id}` est validé par son motif (`IniId`…) comme aujourd'hui ; le corps ne le répète pas.
6. **Le geste est le dernier segment** du chemin (`/decisions/{id}/decider`), à l'infinitif (décision du porteur, 14 décembre : plutôt qu'un deux-points littéral, qui obligeait la maquette, le BFF et Fastify à un traitement spécial). Un geste ne peut pas porter le nom d'une sous-ressource ou d'une lecture existante du même chemin ; le test d'équivalence des chemins le vérifie (Fastify refuse un doublon `verbe + chemin`).

**Transition par alias (retirée le 14 décembre 2026)**

> Les lectures `GET` et les routes écrites à la main sont aussi passées en anglais le 14 décembre (table ancien → nouveau dans `docs/api/chemins.md`) ; `/sante` reste. Les clients du front et les tests écrivent encore l'ancien nom, traduit avant l'envoi.

> Les alias `/commandes/<nom>` des commandes migrées sont retirés : chaque commande n'a plus que son chemin par ressource. Restent sur `POST /commandes/<nom>` les commandes de fichiers et de gros volumes (plafonds de corps par chemin). Une suppression n'a pas de corps : `supprimerIdee`, qui exige un motif, est donc le geste `POST /ideas/{id}/delete`.


- Chaque entrée du catalogue porte `chemin` (le nouveau) et `alias` (l'ancien `/commandes/<nom>`). Les deux chemins sont enregistrés sur le **même** gestionnaire : même validation, mêmes droits, même journal.
- Dans l'OpenAPI, l'alias est marqué `deprecated: true` ; ses réponses portent l'en-tête `Deprecation: true` et un `Link` vers le nouveau chemin. Un compteur d'appels par alias (journal technique, sans argument) dit quand plus personne ne s'en sert.
- Le front, la maquette et les tests passent au nouveau chemin domaine par domaine (environ 130 commandes appelées par le front et la maquette, dans quelque 170 fichiers avec les tests). Les alias sont retirés en une fois quand le compteur est à zéro sur la recette et que plus aucun fichier n'appelle `/commandes/` (test).
- Le serveur MCP n'est pas touché : ses tools appellent l'opération par le catalogue, pas par un chemin écrit en dur.
- La table complète « ancienne → nouvelle » est **générée** du catalogue (`docs/api/chemins.md`) et relue par le porteur avant le retrait des alias.


**Règles ajoutées le 14 décembre 2026** (recette du porteur) :

- Chemins **en anglais** (ressources et gestes) : `/non-conformities`, `/work-packages`, `/decisions/adr/{id}/decide`, `/budget/campaigns/{campagne}/close`. Les lectures (GET) restent en français pour l'instant.
- Le **geste est le dernier segment**, à l'infinitif (`/decide`, `/close`), jamais un deux-points.
- Les noms de paramètres de chemin sont ceux des champs JSON (français) : `{lot}`, `{campagne}`, `{initiative}`. `{a}`/`{b}` des adhérences désignent les deux initiatives d'une paire, sans ordre.
- **Décisions** : les ADR sont sous `/decisions/adr/{id}/…` ; les décisions de comité (revue d'engagement) iront sous `/decisions/committee/{id}/…` ; `GET /decisions` liste les deux.
- Une commande avec fichier ou corps volumineux (plafond propre) reste sur `/commandes/<nom>` jusqu'à sa migration.

### 2.6 Les clients du front par domaine, générés depuis le catalogue

**Idée du porteur (12 décembre 2026, 14 h 23)** : « un composable par domaine et un port/adapter hexa pour le lien BFF ». Ce chantier a sa propre LLD, **[clients-api-front.md](clients-api-front.md)** (PR 100, fil « Remettre le code d'équerre »), et se code tout de suite, en 10 PR. Elle pose le port `Porte`, le transport `TransportApi`, 14 clients écrits à la main dans `app/api/<domaine>.ts` (`useApiBudget()`…), leurs types dans `app/api/<domaine>.types.ts` et une garde : aucun chemin d'API hors de `app/api/`. **La présente LLD ne la redéfinit pas.** Elle ne garde qu'une étape pour la suite : quand le catalogue existera, **générer** ces clients au lieu de les écrire.

**Pourquoi générer ensuite** : les clients écrits à la main sont une quatrième liste à tenir à côté des routes. Une fois l'OpenAPI généré (C1-b), on peut les produire depuis lui, et la non-dérive se vérifie par un test, comme pour l'OpenAPI.

**Ce que la forme de PR 100 permet déjà** (vérifié en lisant sa LLD) :

| Point de PR 100 | Ce que la génération en fait |
| --- | --- |
| Une fonction par route, nommée comme le cas d'usage (`retenirDansCampagne`, `lireFicheArbitrage`) | C'est l'`operationId` du catalogue : la fonction générée porte le même nom, sans changer les écrans. |
| Un domaine = un fichier `routes-<domaine>.ts` de l'API (14 clients) | Le champ `domaine` du catalogue (§ 2.1) reprend **les mêmes noms**, ce qui garantit les mêmes fichiers. |
| Types de réponse nommés dans `app/api/<domaine>.types.ts`, sans zod au front | Ils deviennent des alias de types générés (`export type FicheApi = Reponse<'lireFiche'>`), produits par `openapi-typescript` (7.13.0, MIT, dépendance de développement seulement). Les écrans gardent les mêmes noms de types. La migration se fait type par type. |
| Fabriques de chemin et critères passés en argument | Les paramètres de requête et de chemin sont décrits dans l'OpenAPI, donc générables. |
| `executerCommande(nom, corps)`, seule entrée « par nom » (composants pilotés par configuration) | Elle s'appuiera sur une table générée `nom → { verbe, chemin }`. |
| Faux transport `transportMemoire()` et tests de client | Ils restent. Les tests de client vérifient alors le générateur. |

**Deux points à tenir dans PR 100 pour que la génération reste mécanique** (signalés au fil, sans bloquer) :

1. **Garder un seul objet d'entrée par commande**, égal au corps d'aujourd'hui (`retenirDansCampagne({ id, empreinte, campagne })`). Avec les chemins par ressource (§ 2.5), c'est le client qui sortira `id` du corps pour le mettre dans le chemin. La signature vue par l'écran ne change pas, et C1-e ne touche que `app/api/`.
2. **Ne pas mettre de logique dans un client** (cumul, tri, repli) : ce qui calcule va dans un composable ou, si c'est métier, dans une lecture agrégée de l'API (§ 3.3). Une fonction de client se résume à un verbe, un chemin et un type.

**Étape C1-d (F13)** : après C1-b et après la fin de PR 100 (étape 9). Le générateur maison lit le catalogue et écrit `app/api/genere/` (fonctions et types). Chaque `app/api/<domaine>.ts` réexporte ensuite le client généré, domaine par domaine. Les fonctions écrites à la main qui ne correspondent à aucune opération (s'il en reste) sont signalées par le test. La garde de PR 100 reste telle quelle. C1-e (chemins par ressource) vient après : un changement de chemin se résume alors à régénérer les clients.

## 3. Le catalogue de tools

Un tool est **une entrée du catalogue d'API décrite pour un modèle**. Il n'y a plus de liste de tools à part.

```ts
type DescriptionOutil = {
  readonly nom: string            // snake_case, verbe_objet, stable : 'lier_initiative'
  readonly description: string    // pour le modèle : quand l'utiliser, ce qu'il change, ce qu'il refuse, qui peut
  readonly exemples: readonly string[]
  readonly prereglage?: { type: TypeObjet; champs?: readonly string[] }  // § 3.1 : une route générique → un tool par intention
}
```

- **Exposition sur déclaration** (§ 3.2) : une entrée n'est un tool listé que si son champ `outil` est renseigné. Toutes les entrées restent atteignables par la découverte (§ 3.2), sauf `outil: false`. **Jamais exposées** (`outil: false`, liste figée par un test) : personnes et rôles, périmètres, export complet du référentiel, santé, licence, restauration de version, réglages de notifications, paramétrage de l'idéation, `/moi`, `/sante`, le catalogue lui-même.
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

### 3.1 Rhabiller les intentions pour le modèle

Remarque du porteur (12 décembre 2026, 14 h 19) : avec des chemins REST (§ 2.5), l'intention n'est plus lisible dans l'URL (`PATCH /objets/{id}` ne dit pas « modifier une initiative »). Côté MCP, chaque tool doit donc **porter l'intention métier**, au-dessus de la route :

- **Nom** : verbe + objet, en snake_case français, stable (`decider_adr`, `modifier_initiative`, `ajouter_lot`, `lier_initiative_capacite`, `cloturer_campagne`). Jamais un nom technique (`patch_objets`).
- **Description pour le modèle**, écrite à côté de la route dans le catalogue : quand l'utiliser (et quand ne pas l'utiliser, avec le tool voisin à préférer), ce qu'elle change, ce qu'elle refuse et pourquoi (codes d'erreur métier), qui peut l'appeler (rôles, « porteur sur ses initiatives »), et un ou deux exemples en langage courant (« passer INI-012 en P1 »).
- **Préréglage** : une route générique peut donner **plusieurs tools**, un par intention. `PATCH /objets/{id}` donne `modifier_initiative`, `modifier_application`, `modifier_capacite`… Chacun fixe le type (motif d'identifiant restreint) et ne montre au modèle **que les champs de ce type** (dérivés de `CHAMPS_MODIFIABLES` et du catalogue de saisie, comme aujourd'hui). Un tool reste donc « une route + un préréglage » : il s'exécute toujours en appelant la route, et l'API revalide tout.
- **Libellés métier dans les schémas** : chaque champ du schéma d'entrée d'un tool porte une `description` en français (libellé, unité, valeurs permises en clair), tirée des fichiers de langue ou du catalogue de saisie, jamais une clé YAML.
- **Revue** : les noms et descriptions des tools sont générés dans `docs/api/tools.md` (comme l'OpenAPI) et relus par le porteur avant d'ouvrir un tool aux assistants externes. Un test vérifie : nom unique au format verbe_objet, description présente et d'au moins 200 caractères pour une commande, un exemple au moins, aucun tool exposé sans entrée de catalogue.
- **Calibrage** : un petit jeu de demandes fictives (« lie INI-004 aux capacités Facturation et Recouvrement ») vérifie que le modèle choisit le bon tool ; rejoué à chaque changement de description (hors CI, comme les autres calibrages).

### 3.2 Tout exposer, mais pas tout lister

Question du porteur (12 décembre 2026, 14 h 20) : « Et si on exposait tout, et que l'agent fait son ménage ? » Lister 335 tools d'un coup n'est pas une bonne idée : le modèle choisit moins bien quand la liste est longue, chaque description coûte du contexte à chaque tour, et certains clients MCP plafonnent le nombre de tools. Mais on peut **tout rendre atteignable** sans tout lister, en deux niveaux :

1. **Les tools listés** (`tools/list`) : un socle choisi et rhabillé (§ 3.1), d'une trentaine à une cinquantaine de tools : recherche, fiche, listes, vues de pilotage, et les intentions les plus courantes (`modifier_initiative`, `ajouter_lot`, `lier_initiative_capacite`, `decider_adr`…). Le choix est fait dans le catalogue (champ `outil`) et revu avec le porteur.
2. **La découverte** : deux tools génériques donnent accès à tout le reste du catalogue.
   - `chercher_operation(intention)` : cherche dans le catalogue (noms, descriptions, domaines) et rend les 5 à 10 opérations qui correspondent, avec leur description et leur schéma d'entrée. Filtrée par rôle et par provenance : on ne découvre que ce qu'on a le droit d'appeler.
   - `appeler_operation(operation, arguments)` : appelle l'opération choisie, par la route de l'API, avec le jeton de l'appelant. Validation, droits, provenance, simulation et confirmation s'appliquent exactement comme pour un tool listé.

Ainsi l'agent « fait son ménage » : il garde un petit menu sous les yeux et va chercher le reste quand il en a besoin. Cela marche avec tout client MCP, sans dépendre d'une fonction de recherche de tools propre à un client. Une opération qui revient souvent dans le journal des appels par découverte est un bon candidat pour entrer dans le socle listé.

Garde-fous : `appeler_operation` refuse une opération `outil: false` ou inconnue (même réponse, pas de fuite) ; pour la provenance `autre` en lecture seule, la découverte ne rend que des lectures ; le journal note l'opération réellement appelée, pas seulement `appeler_operation`.

### 3.3 Des lectures agrégées (proposition, reportée : Q7)

Demande du porteur (12 décembre 2026, 14 h 21) : « voir ce qu'on peut ajouter comme tools, peut-être des fonctions plus agrégées ». Aujourd'hui, pour répondre à « où en est INI-012 ? », un modèle doit enchaîner 8 à 10 lectures (fiche, validation, lots, dépendances, alertes, montants, valeur, mises en production…). C'est lent, ça coûte du contexte, et le risque d'en oublier une est réel. Une **lecture agrégée** rend en un appel ce qu'un architecte regarderait.

**Règles communes**

- Une lecture agrégée est **une route de l'API** (nature `lecture`), donc au catalogue, dans l'OpenAPI et utilisable aussi par le front, le Flash ou l'agent qui rédige le deck de porte B. Ce n'est jamais un enchaînement fait par le serveur MCP.
- Elle est écrite dans `application/` comme une **requête composite** qui appelle les requêtes existantes avec **la même identité** : chaque partie garde son propre contrôle de droit. Une partie refusée ne fait pas échouer le tout : elle sort `{ partie, etat: "non_autorise" }`, sans contenu. Le filtrage par portefeuille (TECH-E02-F05) s'appliquera donc de lui-même.
- Elle ne rend que des **faits et des signaux calculés** (codes, nombres, dates, identifiants et titres), jamais de texte rédigé : le modèle rédige, Cadre calcule.
- Taille bornée (listes tronquées avec un compte du reste) ; extensions inactives masquées comme partout.
- Provenance : `assistant` et `autre` (ce sont des lectures).

**Liste priorisée**

| Prio | Tool | Usage (question type) | Route proposée | Lectures existantes réutilisées |
| --- | --- | --- | --- | --- |
| P1 | `etat_initiative` | « Où en est INI-012, de bout en bout ? » | `GET /initiatives/{id}/synthese` | `/objets/:id`, `/objets/:id/validation`, `/objets/:id/lots`, `/objets/:id/dependances`, `/objets/:id/alertes`, `/budget/initiatives/:id/montants`, `/objets/:id/valeur/apercu`, `/objets/:id/mises-en-production`, `/enjeux-servis`, `/adherences` (de l'initiative), décisions liées (liens entrants) |
| P1 | `synthese_portefeuille` | « Comment va le portefeuille Digital ? » | `GET /portefeuilles/{code}/synthese` | `/portefeuilles`, `/objets?type=initiative&portefeuille=`, `/budget/campagnes/:id/synthese` (part du portefeuille), `/equipes/ecart`, `/dependances/non-tenues`, `/roadmap/vues` (bande du portefeuille), `/enjeux-servis` |
| P1 | `impact_application` | « Si on touche APP-031, qu'est-ce qui bouge ? » | `GET /applications/{id}/impact` | `/objets/:id` (initiatives qui la touchent, gaps, capacités servies, NC), `/applications/:id/notation/synthese`, `/applications/:id/correspondances-stack`, `/applications/:id/evaluations`, `/adherences` (entre initiatives qui la touchent) |
| P1 | `preparer_instance` | « Prépare la revue d'architecture de jeudi » / « le comité MEP » | `GET /instances/{id}/preparation` | `/objets/:id` (ordre du jour), `/decisions-en-attente`, `/decisions/:id/alertes`, `/objets/:id/validation` (initiatives traitées : porte, attendus manquants), `/agenda/echeances`, `/instances/:seance/mises-en-production` (comité MEP) |
| P1 | `okr_en_retard` | « Quels OKR dérapent ? » | `GET /enjeux/retards` | `/enjeux/arbre` (progression, dernière mise à jour), `/enjeux-servis`, `/matrice-gaps` ; mêmes règles que le Flash par profil (OKR en retard) |
| P1 | `ecarts_budget_capacite` | « Où dépasse-t-on, en budget ou en capacité ? » | `GET /budget/exercices/{id}/ecarts` | `/budget/exercices/:id/syntheses-campagnes`, `/budget/exercices/:id/roadmap-budget`, `/budget/exercices/:id/roadmap-capacitaire`, `/equipes/ecart` |
| P2 | `blocages` | « Qu'est-ce qui bloque, et où ? » | `GET /blocages?portefeuille=` | `/dependances/non-tenues`, NC bloquantes (`/objets?type=nc`), ADR bloquants proposés (`/decisions-en-attente`), conflits d'ordre (`/adherences/ordre`), lots avant démarrage (`/roadmap/vues`) |
| P2 | `comparer_initiatives` | « Compare INI-004, INI-009 et INI-015 » (2 à 5) | `GET /initiatives:comparer?ids=` | fiches, `/budget/initiatives/:id/montants`, `/objets/:id/valeur/apercu`, `/budget/campagnes/:id/cout-valeur`, `/enjeux-servis` |
| P2 | `trajectoire_capacite` | « Où en est la capacité Facturation ? » | `GET /capacites/{id}/trajectoire` | `/carte-capacites`, `/objets/:id` (applications qui la servent, enjeux qui la visent), `/matrice-gaps`, initiatives qui visent ses gaps |
| P2 | `parc_a_risque` | « Quelles applications sont à risque ? » | `GET /applications:a-risque` | `/notation/parc`, `/notation/carte-time`, `/technologies/ecran` (hors support), initiatives associées |
| P3 | `changements_recents` | « Qu'est-ce qui a changé depuis lundi sur mon périmètre ? » | `GET /changements?depuis=&portefeuille=` | **pas de lecture existante** : demande une nouvelle requête sur l'historique (notes d'écriture), à concevoir |
| — | `points_du_jour` | « Qu'ai-je à regarder aujourd'hui ? » | existe : `GET /flash-profil` | à rhabiller seulement (§ 3.1) |
| — | `decisions_comparables`, `idees_proches` | jurisprudence, idées voisines | existent : `/jurisprudence/:id`, `/idees/matcher` | à rhabiller seulement |

Ces lectures entrent dans le **socle listé** (§ 3.2) : elles remplacent avantageusement une dizaine de tools fins dans le menu du modèle, qui restent atteignables par la découverte.

**Et le BFF ?** (porteur, 12 décembre 2026, 14 h 25 : « le BFF peut aussi amener un niveau d'agrégation si besoin »)

Il y a trois endroits possibles pour agréger. La règle qui les départage : **un droit ne se décide qu'à un seul endroit, le cas d'usage**.

| Où | Ce qu'on y met | Ce qu'on n'y met pas |
| --- | --- | --- |
| **Cas d'usage** (requête composite dans `application/`) exposé en **route d'API** | Toute agrégation qui a un sens métier, porte une règle ou un calcul (retard, écart, blocage, porte manquante), ou peut servir à un agent. Ce sont les lectures agrégées ci-dessus. Les droits y sont appliqués partie par partie, avec la même identité. | — |
| **BFF** (`server/` du front) | Une **composition d'écran** seulement : appeler en parallèle des routes existantes pour un seul écran, avec le jeton de l'utilisateur, et coller les réponses sans les transformer (moins d'allers-retours depuis le navigateur). Chaque appel passe par l'API, qui contrôle ses droits. Une partie refusée (403) est rendue telle quelle, comme `{ partie, etat: "non_autorise" }`. | Aucune règle, aucun calcul, aucun filtrage de droits, aucun cache partagé entre utilisateurs. Rien qui doive servir à un agent : le BFF n'est pas au catalogue, donc ni dans l'OpenAPI ni dans les tools. Le mode maquette n'a pas de BFF, donc une composition d'écran doit aussi marcher sans lui. |
| **Client du domaine** (§ 2.6) | La même composition, faite dans le navigateur (`Promise.all` dans un composable). C'est le choix par défaut. | Pareil que le BFF. |

En pratique : on part du composable. Si un écran souffre de trop d'allers-retours, on passe sa composition dans le BFF. Dès qu'une composition sert à plus d'un écran ou commence à calculer quelque chose, elle descend dans un cas d'usage et devient une lecture agrégée de l'API, donc un tool possible. Un test de revue le vérifie : aucune route du BFF hors du proxy n'importe de règle métier, et aucune ne lit le rôle de l'utilisateur pour filtrer.

### 3.4 Le socle de lecture : trois tools et dix agrégats

**Décision du porteur (12 décembre 2026, 18 h 38 – 18 h 54)** : l'assistant de Cadre, Copilot et Claude passent tous par les tools du MCP. Pour la lecture, « avec search globale, search par agrégat, get agrégat by id, il suffit de définir la liste des agrégats qu'on expose ». Le grain d'un agrégat est celui des arbres et des fiches de l'IHM. Pas de RAG (18 h 31). On le fera tourner avec des questions d'essai pour observer son comportement.

**Les trois tools**

| Tool | Ce qu'il fait | Route |
| --- | --- | --- |
| `rechercher(texte, agregats?)` | **Recherche globale**, en plein texte, sur tous les objets. Sert à savoir « de quoi parle-t-on ». Chaque résultat porte l'identifiant, l'agrégat, le titre, le statut et l'extrait où le texte apparaît. 50 résultats au plus. | `GET /recherche` (existe ; à enrichir de l'extrait et du statut) |
| `chercher(agregat, criteres, tri?, limite?)` | **Recherche par agrégat, sur critères** : égalité, plage (dates, montants), tags, oui ou non. Chaque ligne porte l'identifiant, le titre, le statut, les colonnes utiles et les signaux calculés (par exemple, pour une initiative : porte en cours, attendus manquants, en alerte). | nouvelle : `GET /agregats/{agregat}` |
| `lire(ids[], detail?)` | **Lecture d'un ou plusieurs agrégats par identifiant** (l'identifiant dit l'agrégat : `INI-`, `APP-`…). Rend la grappe : la fiche et ses parties, résumées par défaut ; `detail` nomme les parties à développer. | nouvelle : `GET /agregats/{agregat}/{id}` (et `GET /agregats?ids=` pour plusieurs) |

Le schéma de `chercher` dépend de l'agrégat (les critères ne sont pas les mêmes). Au calibrage, si le modèle se trompe de critères, on le découpe en un tool par agrégat (`chercher_initiatives`…) sur la même route (§ 3.1). Rien ne change côté serveur.

**Les dix agrégats**

| Agrégat | Ce que ramène `lire` | Critères de `chercher` | Lectures existantes réutilisées |
| --- | --- | --- | --- |
| **Initiative** | Fiche ; lots et jalons ; budget (demandé, arbitré, engagé, reste à faire) ; dépendances et adhérences ; **gouvernance** (portes passées et à venir, attendus manquants, instances où elle est passée ou inscrite, décisions liées) ; valeur ; enjeux servis ; applications touchées ; mises en production ; alertes | Portefeuille, statut, porte, plage d'échéance, catégorie, origine, sponsor, enjeu servi, tags, en alerte | `/objets/:id`, `…/lots`, `…/dependances`, `…/validation`, `…/alertes`, `…/mises-en-production`, `…/valeur/apercu`, `/budget/initiatives/:id/montants`, `/enjeux-servis`, `/adherences` |
| **Application** | Fiche ; son arbre (capacités servies, technologies et fin de support) ; notation et position TIME ; adéquation fonctionnelle et technique ; initiatives qui la touchent ; NC | Domaine, TIME, criticité, technologie, hors support, capacité servie, tags | `/objets/:id`, `/applications/:id/notation/synthese`, `…/correspondances-stack`, `…/adequation/synthese` |
| **Décision (ADR)** | Fiche ; instance qui l'a prise ; objets concernés ; alertes ; décisions comparables | Type, statut, portefeuille, plage de date, décideur, en attente | `/objets/:id`, `/decisions/:id/alertes`, `/jurisprudence/:id`, `/decisions-en-attente` |
| **Enjeu** | Sa branche de l'arbre : stratégique > opérationnels > résultats clés (progression) > gaps ; initiatives qui le servent | Niveau, porteur, horizon, résultat clé en retard | `/enjeux/arbre`, `/enjeux-servis`, `/matrice-gaps` |
| **Capacité métier** | Sa branche de la carte : sous-capacités ; applications qui la servent ; gaps ; initiatives qui visent ces gaps | Niveau, criticité, responsable métier, avec gap | `/carte-capacites`, `/matrice-gaps` |
| **Instance (calendrier)** | Séance : date, organe, ordre du jour ; initiatives et décisions traitées ; comité MEP ; compte rendu | **Plage de dates**, type d'instance, portefeuille, organe | `/objets/:id`, `/agenda`, `/agenda/echeances`, `/instances/:seance/mises-en-production` |
| **Portefeuille** | Enveloppe, consommé, restant, écart (vert ou dépassement), atterrissage par trimestre ; équipes et écart de coût ; nombre d'initiatives par statut | Exercice, en dépassement | `/portefeuilles`, `/budget/exercices/:id/syntheses-campagnes` (déjà agrégé par portefeuille), `/equipes/ecart` |
| **Exercice budgétaire** | Disponible, engagé, restant, réserve ; campagnes et leurs synthèses ; arbitrages | Année, statut | `/budget/exercices/:id`, `…/syntheses-campagnes`, `…/arbitrages` |
| **Règle et NC** | Règle : famille, niveau, NC qui la violent. NC : gravité, objet concerné, responsable, échéance | Famille, gravité, plage d'échéance, objet concerné, statut | `/objets/:id`, `/objets?type=nc` |
| **Technologie** | Fiche ; fin de support ; applications qui l'utilisent | Catégorie, hors support, plage de fin de support | `/technologies/:id`, `/technologies` |

Le gap se lit dans l'enjeu et la capacité, l'évaluation dans l'application, l'idée par la recherche globale et `lire` (fiche simple). Les vues transverses (matrice des gaps, carte TIME, ordre de construction, roadmap…) restent atteignables par la découverte (§ 3.2). Elles ne sont pas dans le socle.

**Règles**

1. **Une API d'agrégation orchestre les services** : chaque agrégat est une requête composite de `application/` (§ 3.3), qui appelle les lectures existantes avec la même identité. Aucun droit n'est décidé dans l'agrégation.
2. **Partie masquée pour raison de droits** : une partie refusée sort `{ partie, etat: "non_autorise" }`, sans contenu ni compte. L'agent peut dire « je ne vois pas le budget » ; il n'invente pas. Même règle pour une colonne de `chercher`.
3. **Les liens sont dans la grappe** : chaque partie cite ses objets liés par identifiant et titre. La recherche plein texte ne trouve que ce qui contient le mot ; ce sont les liens qui rattrapent le reste (l'initiative qui touche une application sans la nommer).
4. **Un critère de date sur tout agrégat qui porte une échéance** (initiative, décision, instance, NC, technologie, résultat clé). L'agent décide lui-même ce qu'il croise ; on lui offre les critères.
5. **Taille maîtrisée** : parties résumées par défaut, listes tronquées avec le compte du reste, `limite` bornée pour `chercher`. Rien de ce qui ne sert qu'à l'affichage.
6. **Signaux calculés par le serveur** (retard, dépassement, porte bloquée) : l'agent lit le signal, il ne recalcule pas.
7. `chercher` s'appuie sur l'index en mémoire de l'API (`index-objets`) : les volumes de Cadre le permettent sans moteur externe.

**Cas d'usage (consignes et descriptions)**

Ces parcours servent d'exemples dans les consignes de l'assistant de Cadre **et** dans la description des trois tools. Copilot et Claude ne lisent que cette description.

| Question | Parcours attendu |
| --- | --- |
| « Qu'est-ce qui porte le CRM ? » | `rechercher("CRM")` → APP-010 et INI-078 → `lire([APP-010, INI-078])` → réponse à partir des deux grappes |
| « Comment va le portefeuille Digital ? » | `lire` du portefeuille (budget vert ou dépassement) → `chercher(initiative, portefeuille, échéance dépassée ou porte bloquée)` → au besoin `lire` des initiatives en cause |
| « Qu'ai-je à regarder aujourd'hui ? » | `chercher(instance, plage de dates)` ; l'agent ajoute s'il le juge utile les échéances d'initiatives, de NC ou de résultats clés sur la même plage |
| « Quelles applications sont hors support ? » | `chercher(application, hors support)` ou `chercher(technologie, hors support)` puis `lire` |

**Banc de questions d'essai** (porteur : « des questions à la con pour voir son comportement ») : un jeu versionné de questions, rejoué sur un jeu de démonstration, où l'on relève les tools appelés, le nombre d'appels et la justesse de la réponse. Il contient des pièges : objet qui n'existe pas, question hors de Cadre, question ambiguë, partie masquée par les droits, question qui demande un calcul, question dont la réponse est « rien ». Ce banc décide des réglages (descriptions, découpage de `chercher`, parties résumées) et, plus tard, des agrégats à ajouter (Q7).

**À construire** (étape C2-c, après le catalogue) : les dix requêtes composites et leurs deux routes ; les critères de `chercher` sur l'index (plages, tags, oui ou non) ; l'extrait et le statut dans `/recherche` ; le banc de questions.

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

**Commandes non simulables** (Q5, tranchée) : certaines commandes ont un effet hors du dépôt d'objets : elles envoient une notification, appellent le modèle (générer un dossier) ou produisent un fichier. La simulation ne peut pas en montrer le résultat. L'assistant de Cadre les propose quand même. L'entrée du catalogue déclare alors `effets` (`notification`, `modele`, `fichier`) et une phrase par effet. La carte du chat affiche ces phrases avec les arguments validés (« une notification partira aux 3 membres de l'instance »), porte la mention « sans aperçu », et attend la confirmation. Avant la carte, l'API vérifie quand même les droits et la validité des arguments (appel à blanc qui s'arrête avant l'effet). Un test impose que toute commande non simulable déclare ses effets.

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
| Swagger UI | En local seulement (`CADRE_SWAGGER=actif`, refusé au démarrage en production) ; absent des images déployées. Le document ne contient aucun secret ni exemple réel. |
| Journal | Une ligne par appel de tool : outil, provenance, statut, durée ; jamais les arguments. |

## 7. Effets sur les autres travaux

- **TECH-E02 (remise d'équerre, en cours)** : aucun fichier de code touché par cette LLD. Les trois trous de droits (§ 1.2) sont des corrections de sécurité qui peuvent entrer dans TECH-E02 (Q1).
- **TECH-E02-F05 (portefeuille)** : indépendant ; le catalogue le rend visible (`x-cadre-roles`) et testable route par route.
- **UX-E14 (lots d'écriture)** : le moteur est gardé et élargi (opération = commande du catalogue). Les trois outils MCP deviennent des entrées du catalogue.
- **Maquette** : le registre est une donnée pure, alimentée par le faux routeur ; Swagger UI n'y figure pas (local seulement).
- **Découpage cœur / pétales** (idée du 12 décembre) : le catalogue est l'endroit naturel où un module déclare ses routes ; un module inactif disparaît de l'OpenAPI et des tools.

## 8. Découpage en étapes

| Étape | Contenu | Couche | Feature |
| --- | --- | --- | --- |
| **C0** | Corriger les trois trous de droits + test « un porteur n'agit pas sur l'initiative d'un autre » sur toutes les commandes A P. | application | F01 |
| **C1-a** | Registre du catalogue dans `commande()`, `lecture()`, `routeDecrite()` ; nature, domaine, résumé sur les 335 routes ; tests « toute route est décrite » et « toute action existe ». | API, maquette | F02 |
| **C1-b** | Générateur OpenAPI 3.1, `GET /catalogue/openapi.json`, copie `docs/api/openapi.json`, test de non-dérive, annexe des droits générée. | API | F03 |
| **C1-c** | Swagger UI en local (`CADRE_SWAGGER=actif`), servi par l'API de développement. | API | F04 |
| **C1-d** | Générer les clients du front (§ 2.6) depuis l'OpenAPI, après la fin de [clients-api-front](clients-api-front.md) : `openapi-typescript` pour les types, générateur maison pour les fonctions, table `nom → verbe, chemin` pour `executerCommande`, test de non-dérive ; `app/api/<domaine>.ts` réexporte le généré, domaine par domaine. | front | F13 |
| **C1-e** | Chemins par ressource (§ 2.5) : nouveau chemin et alias par entrée, régénération des clients du front (écrans inchangés), migration de la maquette et des tests, table « ancienne → nouvelle » générée ; retrait des alias en fin d'étape. | API, front, maquette | F11 |
| **C2-a** | Essai de la simulation générique sur 3 commandes (`lierInitiative`, `modifierObjet`, `ajouterLot`) ; décision de poursuivre ou d'écrire des aperçus dédiés. | application | F08 |
| **C2-b** | Provenance : jeton interne, calcul dans le hook, règle « autre = lecture », `CADRE_PROVENANCE_AUTRE`. | API | F05 |
| **C2-c** | Catalogue de tools généré ; serveur MCP unique dans l'API ; `tools/call` par `inject()` ; retrait de `perimetre.ts`. | mcp, API | F06 |
| **C2-d** | Lectures agrégées P1 (§ 3.3), puis P2 ; utilisables par le front et le Flash dès qu'elles existent. | application, API | F12 |
| **C3-a** | L'assistant lit par le MCP (client MCP en mémoire, jeton interne) ; retrait des 13 outils du registre. | application, API | F07 |
| **C3-b** | L'assistant écrit par simulation + carte + confirmation ; lots élargis à toute commande simulable. | application, API, front | F08 |
| **C3-c** | Fonctions du chat en routes (`/apercus/masse`, cellules d'un tableau, `decrire_type`…). | API, application | F09 |
| **C3-d** | Retrait des anciennes listes ; processus MCP de lecture retiré ; documentation (`docs/mcp.md`, conventions IA et sécurité). | tous | F10 |

C1 n'a aucun effet visible pour l'utilisateur et peut se faire seul. Les clients typés (C1-d) viennent **avant** les chemins par ressource (C1-e) : le changement de chemin se fait alors dans les seuls fichiers générés, et la copie de référence de l'OpenAPI (C1-b) est simplement régénérée en C1-e. C2 et C3 changent le chemin de l'assistant : à faire après C1, en séquence (un seul travail serveur à la fois).

## 9. Tests de fin

- [ ] Toute route Fastify a une entrée au catalogue, et l'inverse (C1-a).
- [ ] Aucune route `POST /commandes/<nom>` hors alias ; chaque alias pointe sur le même gestionnaire que son nouveau chemin ; une fois les alias retirés, aucun fichier n'appelle `/commandes/` (C1-e).
- [ ] Les clients générés du front sont identiques à ceux du dépôt ; chaque fonction de `app/api/` correspond à une opération du catalogue (C1-d).
- [ ] Le document OpenAPI généré est identique à `docs/api/openapi.json` (C1-b).
- [ ] L'annexe des droits générée est identique à `docs/api/droits.md` (C1-b).
- [ ] Sans `CADRE_SWAGGER=actif`, `/catalogue/openapi.json` et `/catalogue/` répondent 404 ; avec ce réglage en production, l'API refuse de démarrer (C1-b, C1-c).
- [ ] Un porteur reçoit 403 sur `repondreQualification`, `renseignerValeur`, `joindreDocument`, `qualifierDepuisEdb` pour l'initiative d'un autre porteur (C0).
- [ ] Un client `autre` ne voit aucune commande dans `tools/list` et reçoit 403 `provenance_non_permise` s'il en appelle une (C2-b, C2-c).
- [ ] Un jeton interne présenté par le BFF ou par un client externe est refusé (C2-b).
- [ ] L'assistant d'un lecteur ne voit aucune commande ; celui d'un porteur ne voit pas `lier_initiative` (réservé à l'architecte), celui d'un architecte le voit (C3-a).
- [ ] Une commande de l'assistant n'écrit rien avant la confirmation, et la confirmation échoue en conflit si l'objet a changé (C3-b).
- [ ] Aucune importation de cas d'usage dans `chat/` pour exécuter un tool (règle depcruise) (C3-d).

## 10. Questions au porteur

Une à la fois, dans cet ordre. Réponses à reporter ici.

- **Q8 — Le socle de lecture** (§ 3.4) : **tranchée le 12 décembre 2026, 18 h 54** : trois tools (recherche globale, recherche par agrégat sur critères, lecture d'agrégats par identifiant) et dix agrégats ; réglages au banc de questions d'essai.
- **Q7 — Lectures agrégées** : **reportée le 12 décembre 2026, 18 h 36** : « c'est de l'optimisation », à décider en observant l'appli qui tourne (enchaînements d'appels réels dans le journal). La grappe d'initiative (`etat_initiative`) devient l'agrégat Initiative du socle (§ 3.4) ; le reste du § 3.3 reste une proposition.
- **Q6 — Chemins REST par ressource** (posée en discussion) : **tranchée le 12 décembre 2026, 14 h 18** : « PATCH pour les modifs, POST pour les gestes métier », fin de `/commandes` qui masque la ressource. Voir § 2.5.

- **Q1 — Les trous de droits** : **tranchée le 12 décembre 2026, 18 h 32** : pas de correction maintenant ; une passe dédiée aux droits viendra plus tard, avec la définition des notions de porteur (initiative, portefeuille…). L'étape C0 en dépend.
- **Q2 — Où vit le serveur MCP** : **tranchée le 12 décembre 2026, 20 h 04** : on commence **dans l'API**. La cible idéale reste un composant à part qui appelle l'API, « on verra plus tard ». Le serveur MCP doit donc rester détachable : il n'appelle que les routes (par `inject()` aujourd'hui, par HTTP demain), jamais un cas d'usage ni le dépôt (règle depcruise, § 4).
- **Q3 — Qui voit le catalogue d'API (Swagger UI)** : **tranchée le 12 décembre 2026, 20 h 06** : personne dans Cadre. Swagger UI n'existe qu'en local, pour le développement (§ 2.2).
- **Q4 — Les assistants externes en lecture** : **tranchée le 12 décembre 2026, 20 h 08** : « on reste sur les données ». Pas d'export en fichier (pptx, xlsx) pour la provenance `autre` : les exports sont classés hors de sa portée, ouvrables plus tard par réglage.
- **Q5 — Les commandes non simulables** : **tranchée le 12 décembre 2026, 20 h 08** : « l'assistant interne peut tout faire, sinon c'est déceptif ». L'assistant de Cadre propose aussi les commandes non simulables, avec une carte **sans aperçu** qui dit en clair ce qui va se passer ; rien ne part avant la confirmation (§ 5.2).
