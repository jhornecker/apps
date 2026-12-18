# LLD — Rôle « admin » (ex-architecte), « Voir en tant que », droits des autres profils (UX-E41)

Demande du porteur (18 décembre 2026, 7 h 46) : « on va renommer le droit architecte en admin et on va commencer à poser des droits… je vais me
passer en admin au niveau Entra ID… l'admin voit tout, comme ça pas de sujet… et à l'admin on rajoute un bouton *voir en tant que* et là on repose
les autres profils ».

> **Mise à jour du 18 décembre, 7 h 51 (porteur)** : « on se contente du front dans un premier temps », « on verra pour les droits back plus tard ».
> La carte des accès du porteur (profils admin, architecte restreint, gouvernance, porteur, lecteur) fait foi : **l'admin a l'accès complet,
> l'architecte devient un profil restreint** (Q1 tranchée dans ce sens). Fait côté front (maquette) : `utils/menu-profil.ts` (carte des accès :
> menu, pages, onglets), `utils/vue-en-tant-que.ts`, `middleware/profil.global.ts`, `DialogueVoirEnTantQue.vue`, `BandeauVueEnTantQue.vue`. Le rôle
> Entra `architecte` s'affiche Admin ; « Voir en tant que » ne change que le menu, les pages et les onglets (données et droits restent ceux du
> serveur, donc de l'admin : le Flash reste celui de l'architecte). Tout ce qui suit (renommage serveur, conversion, « Voir en tant que » appliqué
> par le serveur) est **reporté**.

Quatre sujets, dans cet ordre :

1. renommer le rôle `architecte` en `admin`, partout (serveur, front, MCP, assistant, maquette, hub, Entra, tests) ;
2. l'admin voit tout (c'est déjà le cas de l'architecte : on le garde et on l'écrit dans un test) ;
3. un bouton « Voir en tant que », réservé à l'admin, qui montre Cadre avec les droits d'une autre personne ou d'un autre profil ;
4. commencer à poser les droits des autres profils, en les vérifiant avec ce bouton.

Aucun code avant les réponses du porteur (§ 7). Base : `lot/mobile-pwa` (5a65b4d7), branche commune actuelle. Les fichiers des wizards
(branche `claude/project-thread-wezgqf` : Synthèse et wizards de la fiche initiative) ne sont pas touchés par cette LLD, sauf le remplacement
mécanique `'architecte'` → `'admin'` s'ils en contiennent, à faire **après** le versement des wizards (§ 6, étape A3).

## 1. Inventaire

### 1.1 Où le rôle est défini et lu

| Sujet | Aujourd'hui | Où |
|---|---|---|
| Liste des rôles | `ROLES = ['architecte', 'decideur', 'porteur', 'lecteur', 'responsable_production']` | `domaine/src/role.ts:4` |
| Rôles depuis le jeton | union des rôles dont une valeur de `roles` (Entra : valeur de l'app role) est dans `CADRE_GROUPES_<ROLE>` | `adaptateurs/identite/src/index.ts:50`, `api/src/configuration.ts:181`, `mcp/src/configuration.ts:120`, `.env.exemple:10` |
| Identité par requête | un seul point : le hook `onRequest` pose `req.identite` (jeton du BFF, jeton interne de l'assistant ou jeton MCP) | `api/src/serveur.ts:122-159` |
| Matrice des droits | `PERMISSIONS` : 434 actions. `ARCHITECTE` seul : 150 ; `TOUS` (lecture) : 139 ; `ARCHITECTE_PORTEUR` : 54 ; `ARCHITECTE_DECIDEUR` : 34 ; `SAUF_LECTEUR` : 29 ; `AUTHENTIFIES` (idéation) : 14 ; `ARCHITECTE_RESP_PROD` : 8 ; `DECIDEUR` seul : 3 (`deciderAdr`, `appliquerIssuesRetenues`, `accepterNcParAdr`) ; `ARCHITECTE_PORTEUR_RESP_PROD` : 3 | `application/src/securite/permissions.ts` |
| Contrôle | `autoriser(deps, action)` en tête de chaque use case, refus journalisé | `application/src/securite/autoriser.ts` |
| Règles « architecte ou… » écrites dans le code | 41 tests `roles.includes('architecte')` dans 24 fichiers : périmètre budget, rôle sur une initiative, décisions, revues, idéation, MEP, notifications, changement de statut, modification d'objet | `application/src/requetes/*`, `commandes/*`, `securite/role-initiative.ts`, `mep/fiche.ts`, `ideation/commun.ts`, `domaine/src/flash-profil.ts` |
| Annuaire | `ROLES_ANNUAIRE`, règle « dernier architecte » / « propre rôle » (`gestesPersonne`) | `domaine/src/annuaire.ts:68-110` |
| Front | `aRole('architecte', …)` dans 56 fichiers ; libellés `socle.role.architecte`, `utilisateurs.json` (dernier architecte) ; `AppTopbar.vue:71` (rôle le plus élevé) ; `menu.ts`, `menu-profil.ts` | `front/app/**` |
| Maquette | rôle par défaut `architecte`, personnes du bandeau (`a.durand` architecte), `NOMS_PAR_ROLE`, 33 fichiers dont 12 tests | `maquette/src/serveur.ts:54`, `donnees.ts:14-27` |
| MCP | `CADRE_GROUPES_ARCHITECTE` ; 2 tests | `mcp/src/configuration.ts:120` |
| Hub et spawner | 5 app roles créés dans Entra (`appli-entra`), `premierArchitecte` (formulaire, registre, attribution), erreur `dernier_architecte` de l'API annuaire, `CADRE_GROUPES_ARCHITECTE=architecte` rendu par le spawner, contrôle de cohérence | `infrastructure/hub/src/{creation,registre,app,annuaire/*,vues/*}.ts`, `infrastructure/spawner/src/{coherence,rendu-compose}.ts`, `infrastructure/README.md:63-74`, `REFERENCE.md:204` |
| Tests | ≈ 260 fichiers de tests citent `'architecte'` (application 152, api 49, front 33, maquette 12, domaine 6, adaptateurs 6, mcp 2, hub ≈ 6) | |

Volume : environ 1 100 occurrences de `'architecte'` entre apostrophes dans `packages/` et `infrastructure/`.

### 1.2 Données enregistrées qui portent le mot

| Donnée | Valeur stockée | Où | Traitement (§ 3) |
|---|---|---|---|
| Badge d'un commentaire d'idée | `role: 'architecte' \| 'gouvernance'` | `domaine/src/objets/commun.ts:89`, fichiers d'idées | relu comme `admin` |
| Destinataires des notifications | `'architecte'` dans les règles et `roles` d'une personne | `domaine/src/notifications.ts:8-37`, `parametrage/notifications.yaml` | relu comme `admin` |
| Checklist MEP : qui remplit | `'architecte'` | `domaine/src/checklist-mep.ts:18`, `parametrage/checklist-mep.yaml` | relu comme `admin` |
| Profil du Flash | clé `architecte` | `domaine/src/flash-profil.ts:31`, `front/utils/flash-profil.ts`, `locales/fr/flash.json` | renommé `admin` (calculé, rien de stocké) |
| Registre du hub | `premierArchitecte` | `infrastructure/hub/src/registre.ts:142` | relu sous le nouveau nom |
| Entra (chaque client) | app role de valeur `architecte` et ses attributions | tenant du client | § 3.2 |

### 1.3 Ce qui garde le mot « architecte » (métier, pas un rôle)

Ces usages désignent le métier ou une source, pas le droit ; ils **ne changent pas** :

- `OrigineRegle = 'architecte' | 'adr'` (règle posée par le cadre d'architecture), dans les règles des jeux et `jeu.json` ;
- « Architecte référent » du deck de la porte B (`services/rendu-python/rendu/deck_porte_b.py:315`, `libelles/deck_fr.py:74`) ;
- « Design Authority », « avis d'architecture », l'onglet Architecture, la page « Architecture » ;
- les consignes de l'assistant (`adaptateurs/assistant/prompts/fr/*.md`) quand elles parlent du métier ;
- les textes de spec et des LLD passées (historique, non réécrits).

## 2. Modèle cible

### 2.1 Le rôle `admin`

- `ROLES = ['admin', 'decideur', 'porteur', 'lecteur', 'responsable_production']`. Libellé : « Administrateur » (court : « Admin »).
- `admin` reprend **exactement** les droits de l'ancien `architecte` : rien ne change pour qui l'avait. Les constantes de `permissions.ts`
  sont renommées (`ARCHITECTE` → `ADMIN`, `ARCHITECTE_PORTEUR` → `ADMIN_PORTEUR`, etc.), les règles écrites (`roles.includes('architecte')`)
  passent par une fonction unique `estAdmin(u)` (`application/src/securite/admin.ts`), pour qu'un futur changement ne touche qu'un endroit.
- **L'admin voit tout** : il est dans `ROLES_LECTURE_GENERALE`, et `perimetreBudgetDe` lui rend « tout » (déjà vrai pour l'architecte). Un
  test nouveau le fixe : pour chaque action de lecture, `admin` est permis ; pour chaque filtre de périmètre, `admin` n'est jamais filtré.
- Ce que l'admin **fait** reste ce que faisait l'architecte (paramétrage, personnes, référentiel, rendu d'une décision au nom du décideur,
  séance…). Les 3 actions `DECIDEUR` seules restent au décideur. Séparer un jour « admin » (technique) et « architecte » (métier) est la
  question Q1 (§ 7).

### 2.2 « Voir en tant que »

**Principe** : l'admin choisit une cible ; le serveur remplace, pour chaque requête, l'identité de l'admin par celle de la cible, applique
**ses** droits et **ses** périmètres (budget, Flash, idéation, futur cloisonnement par portefeuille), et refuse toute écriture. Le front
n'a aucune logique de droits à simuler : il affiche ce que le serveur sert, comme pour la cible.

**Cible** (Q3) : une **personne** (choisie dans l'annuaire, avec son rôle et ses périmètres déclarés) ou un **profil type** (un rôle seul, sans
périmètre : « porteur sans portefeuille », « lecteur transverse »…), utile quand l'annuaire n'est pas branché (dev, maquette).

**Mécanisme serveur** (`api/src/vue-en-tant-que.ts`, nouveau) :

1. Le front envoie l'en-tête `x-cadre-vue: personne:<id>` ou `x-cadre-vue: profil:<role>` sur chaque appel ; le BFF le laisse passer
   (liste blanche du proxy, `front/server/bff/proxy.ts`). Aucun autre en-tête n'est accepté pour cet usage.
2. Dans le hook `onRequest`, **après** l'authentification : si l'en-tête est présent,
   - le titulaire réel du jeton doit avoir le rôle `admin`, et la provenance doit être `interface` (jamais l'assistant, jamais le MCP),
     sinon 403 `vue_non_permise` (journalisé) ;
   - la cible est résolue **par le serveur** : personne → rôle lu dans l'annuaire (`AnnuairePersonnes.lister`, mis en cache 60 s) ;
     profil → le rôle demandé, avec l'identifiant fictif `vue:<role>` ; cible inconnue ou sans rôle → 403 `cible_inconnue` ;
   - `req.identite` devient la cible (`id`, `idAnnuaire`, `roles`, `nom`), et `req.vue = { reel: <id admin>, cible }`.
3. **Lecture seule** (Q2, recommandé) : un second hook refuse toute route dont la nature au catalogue n'est pas `lecture` ou `apercu`
   (403 `vue_lecture_seule`). Les natures existent déjà pour toutes les routes (`decrire(...)`, contrôle de provenance UX-E18-F05) ; une route
   absente du catalogue est refusée. Les exports (pptx, xlsx) sont des lectures : permis, avec les données de la cible.
4. **Journal** : chaque requête en vue écrit une ligne d'accès `{ reel, cible, methode, route, statut }` (jamais de contenu) ; le début et la
   fin sont des événements nommés (`vue_debut`, `vue_fin`), posés par `POST /me/view-as` (contrôle de la cible, réponse = profil vu) et
   `DELETE /me/view-as`. La limite de débit reste comptée sur l'admin réel.
5. `GET /me` sert `{ roles, nom, gestes: { voirEnTantQue }, vue: { cible, role, nom } | null }` : le front n'affiche le bouton que si le
   serveur dit `voirEnTantQue: true`.
6. **Assistant** : fermé pendant une vue (le panneau dit « L'assistant est indisponible quand vous voyez Cadre en tant qu'une autre
   personne »). Un jeton interne de l'assistant n'est jamais émis pour une identité vue.
7. **MCP** : non concerné (les jetons MCP n'ont pas cet en-tête ; s'il est présent, 403).

**Écran** :

- Menu du compte (en haut à droite) : « Voir en tant que… », visible si `gestes.voirEnTantQue`. Fenêtre de choix : recherche d'une
  personne (nom, rôle, portefeuilles ou directions déclarés) et, dessous, les profils types.
- Pendant la vue, un **bandeau fixe** en haut de chaque page : « Vous voyez Cadre en tant que Marie Martin · Porteur · portefeuille Digital ·
  lecture seule » et « Revenir à moi ». Le choix tient dans `sessionStorage` (un onglet = une vue ; fermer l'onglet la termine).
- Les boutons d'écriture disparaissent d'eux-mêmes là où les gestes viennent du serveur ; ailleurs, un clic reçoit `vue_lecture_seule` et
  le message « Lecture seule : vous voyez Cadre en tant que … ». Recenser les écrans qui décident encore d'un bouton avec `aRole(...)`
  côté front (56 fichiers) fait partie de l'étape B3 : chaque cas devient un geste servi, ou reste et est listé.
- **Maquette** : le bandeau de maquette actuel (choix de la personne) reste. Le bouton « Voir en tant que » y fonctionne aussi, puisque le
  faux serveur exécute les mêmes hooks Fastify.

### 2.3 Droits des autres profils

Aujourd'hui, en dehors de l'idéation et des montants du budget (`perimetre-budget.ts`), **tout rôle lit tout** (139 lectures `TOUS`), et les
écritures sont attribuées par rôle sans regarder le portefeuille (sauf « le porteur sur ses initiatives » dans quelques use cases). La
décision du porteur du 12 décembre (TECH-E02-F05, étape 2, gelée jusqu'ici) donne la cible du profil porteur : **modification et détail
filtrés par portefeuille, roadmap complète en consultation**.

Profils à poser (repris du Flash, une personne = un profil, le plus élevé) :

| Profil | Rôle | Périmètre | Voit | Modifie |
|---|---|---|---|---|
| Admin | `admin` | aucun | tout | tout (ex-architecte) |
| Gouvernance & direction DSI | `decideur` | aucun | tout | décisions, cadre de l'exercice, arbitrage |
| Manager portfolio | `porteur` | portefeuilles déclarés + ses initiatives | roadmap complète ; détail et montants de son périmètre | son périmètre |
| Directeur hors DSI | `lecteur` + directions | directions déclarées | ses initiatives (sponsor) ; roadmap complète | rien |
| Lecteur transverse | `lecteur` | aucun | tout, sans montants détaillés ? (Q4) | rien |
| Responsable de la production | `responsable_production` | aucun | comme lecteur transverse | comité MEP, checklist |

Méthode : une **matrice lisible** générée depuis `PERMISSIONS` (`docs/securite/matrice-droits.md`, écran × profil × voir/modifier, produite
par un script et vérifiée par un test) que le porteur annote, puis un lot par profil, chacun vérifié avec « Voir en tant que » et des tests
(un porteur du portefeuille A reçoit 403 sur la fiche et la modification d'une initiative de B, voit B dans la roadmap ; même chose par le
MCP et l'assistant).

## 3. Conversion

### 3.1 Données de Cadre

Aucune réécriture de fichier : les schémas lisent l'ancienne valeur et écrivent la nouvelle (`z.preprocess(v => v === 'architecte' ? 'admin' : v, …)`)
pour le badge de commentaire, les destinataires et rôles des notifications, et « qui remplit » de la checklist MEP. Le fichier est réécrit
avec `admin` à sa prochaine écriture par le code. Les jeux fictifs (`seeds/`, `jeu.json`, scénarios) sont convertis une fois, par script
(`scripts/convertir-role-admin.ts`), et l'origine des règles (`origine: architecte`) n'est **pas** touchée.

### 3.2 Entra ID et le hub (période de transition)

- **Côté Cadre** : `CADRE_GROUPES_ADMIN` remplace `CADRE_GROUPES_ARCHITECTE`. Pendant la transition, si `CADRE_GROUPES_ADMIN` est vide, la
  configuration lit `CADRE_GROUPES_ARCHITECTE` (avertissement au démarrage), et la valeur par défaut rendue par le spawner est
  `admin,architecte` : une personne qui a encore l'app role `architecte` dans Entra devient admin. Rien ne casse le jour du versement.
- **Côté Entra (votre tenant, à la main)** : dans l'inscription d'application du client, *App roles* → ajouter `Administrateur`, valeur
  `admin` ; dans *Enterprise applications* → *Users and groups*, vous attribuer `admin` ; ensuite (facultatif) retirer l'attribution
  `architecte`, désactiver puis supprimer ce rôle. Pas à pas dans `infrastructure/README.md`.
- **Hub** : les nouvelles applications sont créées avec `admin` (`appli-entra`) ; `premierArchitecte` devient `premierAdmin` (le registre
  relit l'ancien champ) ; l'API annuaire renvoie `dernier_admin` et Cadre accepte aussi `dernier_architecte` pendant la transition. Une
  action du hub « Ajouter le rôle admin » pour les applications déjà créées est **hors de cette LLD** (à faire si plusieurs clients existent).
- Fin de transition (lot à part, sur accord) : retrait de l'alias `architecte` et de `CADRE_GROUPES_ARCHITECTE`.

## 4. Sécurité

- Les droits restent appliqués par le serveur ; « Voir en tant que » ne fait que **réduire** : la cible a au plus les droits de l'admin, et
  rien ne s'écrit (Q2). Une écriture « au nom de » quelqu'un d'autre, si le porteur la voulait, devrait tracer l'auteur réel dans chaque
  écriture : c'est pourquoi la lecture seule est recommandée.
- L'en-tête n'a d'effet que pour un jeton d'admin, en provenance `interface` ; il est ignoré nulle part : il est soit appliqué, soit refusé.
- Le journal permet de répondre à « qui a vu quoi en tant que qui » ; aucune donnée lue n'y est copiée.
- Le modèle n'est jamais exposé : l'assistant est fermé pendant une vue ; le MCP refuse l'en-tête.
- Risque à surveiller : un admin voit déjà tout, donc la vue ne lui donne aucune donnée nouvelle ; elle ne sert qu'à vérifier les profils.

## 5. Tests

- Domaine : `ROLES` contient `admin`, plus `architecte` ; `gestesPersonne` avec « dernier admin ».
- Permissions : égalité de la matrice avant/après le renommage (`architecte` de l'ancienne matrice = `admin` de la nouvelle) ; l'admin est
  permis pour toute lecture et n'est filtré par aucun périmètre.
- Identité : `CADRE_GROUPES_ADMIN=admin,architecte` donne `admin` aux deux valeurs ; repli sur `CADRE_GROUPES_ARCHITECTE`.
- Vue : admin + `personne:m.martin` → `GET /flash-profil` sert le profil manager portfolio de m.martin ; écriture → 403 `vue_lecture_seule` ;
  porteur + en-tête → 403 `vue_non_permise` ; provenance assistant ou MCP + en-tête → 403 ; cible inconnue → 403 ; journal écrit `reel` et
  `cible`.
- Conversion : un fichier de notifications ou de checklist avec `architecte` se lit `admin` ; une règle `origine: architecte` reste.
- Front : bouton visible selon `gestes.voirEnTantQue`, bandeau, « Revenir à moi », assistant fermé.

## 6. Étapes

| Étape | Contenu | Fichiers principaux | Dépend de |
|---|---|---|---|
| A1 | Renommage serveur : domaine, permissions (`estAdmin`), application, API, MCP, conversion par `preprocess`, tests | `domaine`, `application`, `api`, `mcp`, `adaptateurs/identite` | Q1 |
| A2 | Hub, spawner, README Entra, transition `admin,architecte` | `infrastructure/` | A1 |
| A3 | Front et maquette : `aRole('admin')`, libellés, personnes du bandeau, jeux fictifs convertis par script | `front`, `maquette`, `seeds` | A1, **après le versement des wizards** |
| B1 | « Voir en tant que » serveur : hook, `/me/view-as`, lecture seule, journal, tests | `api/src/vue-en-tant-que.ts`, `serveur.ts`, `routes` de `/me` | A1, Q2, Q3 |
| B2 | « Voir en tant que » écran : menu du compte, fenêtre de choix, bandeau, assistant fermé ; maquette | `front/components/socle/*`, `bff/proxy.ts` | B1 |
| B3 | Recensement des boutons décidés par `aRole` côté front → gestes servis (liste, pas de refonte d'un coup) | `front` | B2 |
| C1 | Matrice lisible des droits par profil (script + test), annotée par le porteur | `docs/securite/matrice-droits.md`, `scripts/` | A1 |
| C2… | Un lot par profil, en commençant par le manager portfolio (cloisonnement par portefeuille, TECH-E02-F05 étape 2) | selon C1 | C1, Q4 |

A et B peuvent avancer en séquence rapide (un seul travail serveur à la fois). A3 attend le versement des wizards, qui touchent aux mêmes
composants de la fiche initiative. Les tests lancés sont ceux des fichiers touchés ; la suite complète au versement.

## 7. Questions au porteur (une à la fois)

- **Q1** — Tous les architectes actuels deviennent-ils admin (renommage pur, recommandé : rien ne change pour eux, un profil « architecte »
  métier pourra être reposé ensuite parmi les autres profils), ou garde-t-on dès maintenant un profil « architecte » sans l'administration
  (personnes, paramétrage, chargement d'un jeu, santé, licence, export complet) ?
- **Q2** — « Voir en tant que » en lecture seule (recommandé : rien ne s'écrit au nom d'un autre), ou avec écriture, l'auteur réel étant tracé ?
- **Q3** — Cible : une vraie personne de l'annuaire **et** des profils types (recommandé), ou seulement des profils types ?
- **Q4** — Premier profil à poser : manager portfolio (cloisonnement par portefeuille déjà décidé le 12 décembre, recommandé), puis
  gouvernance DSI, directeur hors DSI, lecteur transverse (montants visibles ou non), responsable de la production.
