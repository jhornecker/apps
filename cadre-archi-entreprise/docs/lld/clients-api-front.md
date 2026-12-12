# LLD : clients d'API par domaine dans le front

> Dette technique du front, sans feature du backlog. **Aucun changement de contrat** : ni schéma zod, ni port de `packages/application`, ni route d'API, ni route du BFF ne changent. Rien ne change dans les données ni dans le comportement, et le rendu reste identique. Le seul ajout est un contrat interne au front (le type du transport, § 2.1). Il doit être posé en premier (étape 0) ; les domaines peuvent ensuite se migrer dans l'ordre voulu.

## Objectif

Aujourd'hui, environ 320 appels écrivent un chemin d'API en texte (`api.lire('budget/…')`) et un type de réponse écrit à la main, et ces appels sont répartis dans 168 fichiers. On veut un client typé par domaine, qui soit le seul endroit où un chemin d'API est écrit. Ces clients s'appuient sur le transport existant (`useApi`, `#porte`), que l'on nomme comme un port avec ses deux adaptateurs (BFF, maquette).

Origine : proposition du porteur, « un composable par domaine et un port/adapter hexa pour le lien BFF ». Références : `docs/conventions/front-nuxt.md`, `architecture.md`, règle depcruise `front-sans-domaine`.

## 1. Inventaire (relevé par grep le 12 décembre 2026)

Méthode : on a cherché les appels `.lire(`, `.ecrire(` et `.flux(` dans `packages/front/app/`, puis on les a classés par premier segment du chemin. Quand le chemin est construit par une fonction (`urlFiche(…)`, `requeteEcran(…)`), on l'a rattaché au préfixe que rend cette fonction. Les chiffres sont justes à quelques unités près.

| Mesure | Valeur |
| --- | --- |
| Fichiers qui appellent `useApi()` | **168** (110 composants, 18 composables, 18 pages, 1 util, plus `chat-session.ts` par `OutilsChat`) |
| Appels au total | **≈ 317** (294 avec un chemin littéral, ≈ 23 avec un chemin construit par une fonction ou une variable) |
| Appels `commandes/*` (écritures) | **≈ 180**, soit 57 % |
| Lectures typées en ligne (`lire<{ … }>`) | ≈ 42 types anonymes, écrits dans le composant |
| Types `*Api` exportés dans `utils/` | **323**, dans 40 fichiers (`chat.ts` 58, `budget.ts` 32, `roadmap-campagne.ts` 20, `evaluation.ts` 14, `notation.ts` 13, `roadmap.ts` 13, `technologies.ts` 12, `grille-campagne.ts` 11, `equipes.ts` 10…) |
| Fonctions de `utils/` qui fabriquent un chemin | 12 (`fiche-arbitrage.ts` ×3, `grille-campagne.ts`, `cout-valeur.ts`, `exercice-campagnes.ts`, `technologies.ts` ×2, `seuils.ts`, `references.ts`, `ideation.ts`, `matrice-gaps.ts`) |
| Tests qui remplacent `useApi` par `vi.stubGlobal` | 112 remplacements dans **72** fichiers de test |
| Contournements de `useApi` | `useSession` (`porteFetch('/auth/session')`), `VisuelIdee.vue` et `pages/idees/[id].vue` (`porteBrut` pour un document), `plugins/telechargement-maquette.client.ts` |

Lectures, classées par préfixe (sans les commandes) :

| Préfixe | Appels | | Préfixe | Appels |
| --- | --- | --- | --- | --- |
| `budget/` | 29 | | `applications/` (notation, évaluations) | 4 |
| `objets/` | 25 | | `enjeux`, `enjeux-servis` | 4 |
| `agenda`, `instances/` | 8 | | `lots`, `lots-ecriture` | 4 |
| `idees` | 8 | | `matrice-gaps`, `adherences`, `dependances`, `roadmap` | 7 |
| `parametrage/` (personnes, idées, seuils) | 8 | | `flash`, `flash-profil` | 3 |
| `chat/` (dont 1 `flux`) | 6 | | `technologies/`, `notation/` | 5 |
| `equipes/`, `portefeuilles` | 7 | | `references`, `recherche` | 3 |
| `notifications`, `import`, `moi`, `extensions`, `licence`, `exports`, `observabilite`, `schemas`, `jurisprudence`, `transcriptions`, `decisions…`, `carte-capacites`, `evaluations` | ≈ 16 (1 ou 2 chacun) | | | |

Les commandes ne portent pas de préfixe de domaine (`commandes/retenirDansCampagne`). Pour les classer, on reprend le découpage de l'API : chaque commande est déclarée dans un seul fichier `packages/api/src/routes-<domaine>.ts`, par l'appel `commande(serveur, deps, '<nom>', …)`. Une commande appartient au client du domaine de ce fichier.

Où vivent les types de réponse aujourd'hui : les types `*Api` exportés sont dans `utils/<rubrique>.ts`, mêlés aux fonctions d'affichage. Les types anonymes sont écrits dans le composant. Certaines données de test sont générées par le serveur (`tests/socle/*-fixtures.ts`). Aucun type n'est partagé avec l'API, car `front-sans-domaine` interdit d'importer `@cadre/api` et `@cadre/application`.

## 2. Modèle cible

### 2.1 Le port de transport et ses adaptateurs

On distingue deux niveaux. **Rien ne change dans leur code** : on leur donne seulement un nom et un type.

| Élément | Fichier | Rôle | Ce qui change |
| --- | --- | --- | --- |
| **Port `Porte`** (sortant) | `app/api/transport.ts` (créé, types seulement) | Signature de `porteFetch` et `porteBrut` : envoyer une requête HTTP et rendre la réponse. | Le type est nommé. Un test vérifie que `utils/porte-reelle.ts` le respecte (`satisfies`). La maquette le respecte par la vérification de type existante de `build:maquette`. |
| Adaptateur BFF | `app/utils/porte-reelle.ts` | `$fetch` vers le BFF, `fetch` pour les flux | Inchangé |
| Adaptateur maquette | `packages/maquette/src/index.ts` | Faux serveur du navigateur, choisi par l'alias `#porte` | Inchangé (règle `maquette-isolee` intacte) |
| **Transport `TransportApi`** | `app/composables/useApi.ts` | Préfixe `/api/`, jeton CSRF (lu une fois sur `/auth/session`, ajouté à chaque écriture et à chaque flux), `oublier()` après un 401, signalement `noterIndisponibilite` | Le type de retour de `creerClientApi` est nommé `TransportApi` et déclaré dans `app/api/transport.ts`. Le comportement est inchangé. |

Contrat du transport, recopié de l'existant sans aucun ajout :

```ts
// app/api/transport.ts
export type MethodeEcriture = 'POST' | 'PUT' | 'PATCH' | 'DELETE'
export type TransportApi = {
  lire: <T>(chemin: string) => Promise<T>
  ecrire: <T>(chemin: string, methode: MethodeEcriture, corps?: unknown) => Promise<T>
  flux: (chemin: string, corps: unknown, signal?: AbortSignal) => Promise<Response>
  oublier: () => void
}
```

Les erreurs ne changent pas : le transport relance l'erreur de `$fetch` telle quelle, et `useEnvoi`, `lireErreurApi` et `MessageErreur` la traduisent comme aujourd'hui. Les clients ne capturent aucune erreur. `OutilsChat` (`utils/chat-session.ts`) applique déjà ce principe d'injection : il devient `Pick<TransportApi, 'lire' | 'ecrire' | 'flux'>` plus ses options.

### 2.2 Un client par domaine

**Emplacement retenu : `app/api/<domaine>.ts`**, et non `composables/api/use<Domaine>Api.ts`. Raisons :

1. Nuxt n'importe pas automatiquement les sous-dossiers de `composables/`. Il faudrait l'ajouter dans `imports.dirs`, et 15 à 20 noms `useXxxApi` de plus entreraient dans l'espace global.
2. Un import explicite (`import { useApiBudget } from '~/api/budget'`) montre la dépendance dans le fichier, et depcruise la voit.
3. Le client est une fabrique pure, que l'on teste sans Nuxt.

On évite la confusion avec `server/api/` (le BFF) par le commentaire d'en-tête du dossier.

Forme d'un client :

```ts
// app/api/budget.ts
import type { TransportApi } from './transport'
export const creerApiBudget = (t: TransportApi) => ({
  lireSynthesesCampagnes: (exercice: string) =>
    t.lire<SynthesesCampagnesApi>(`budget/exercices/${encodeURIComponent(exercice)}/syntheses-campagnes`),
  retenirDansCampagne: (e: { id: string; empreinte: string; campagne: string }) =>
    t.ecrire<unknown>('commandes/retenirDansCampagne', 'POST', e),
  // …
})
export type ApiBudget = ReturnType<typeof creerApiBudget>
export const useApiBudget = (): ApiBudget => creerApiBudget(useApi())
```

Règles :

- **Un domaine correspond à un fichier `routes-<domaine>.ts` de l'API**, ou à un regroupement de petits fichiers. Liste prévue : `objets` (fiche, liste, historique, liens, références, recherche, commentaires, documents), `budget`, `idees`, `technologies`, `notation` (avec `applications/:id/notation` et les évaluations), `enjeux` (avec la matrice des gaps), `adherences` (avec les dépendances), `roadmap`, `instances` (avec l'agenda, les transcriptions et les décisions), `mep`, `parametrage` (personnes, équipes, portefeuilles, seuils, idées, notifications, licence, extensions, export), `import` (avec les lots d'écriture), `flash`, `chat`. Cela fait 14 fichiers.
- **Une fonction nommée par route**, au nom du use case (`lireFicheArbitrage`, `retenirDansCampagne`). Ses arguments sont typés, ses chemins sont encodés par `encodeURIComponent`, et elle renvoie un type de réponse explicite. Plus de `ecrire<unknown>` : une commande dont la réponse est ignorée rend `Promise<void>`.
- **Les fabriques de chemin entrent dans le client** : `urlFiche`, `urlGrilleCampagne`, `requeteEcran`, `requeteGaps`, `cheminListe`… Les critères (`CriteresCampagneApi`…) restent dans `utils/`, et le client les reçoit en argument.
- **Commandes génériques** : `FormulaireCommande`, `CelluleChamp`, `PastilleChamp`, `MenuStatut` et `SectionLiens` envoient une commande nommée par la configuration (`ActionConfig.commande`). Elles passent par une seule fonction `executerCommande(nom: string, corps: unknown)` du client `objets`. C'est la seule entrée « par nom », et elle est permise.
- **Les types de réponse vont avec leur client** : `app/api/<domaine>.types.ts`, déplacés depuis `utils/` au moment où l'on migre le domaine. `utils/` importe alors ses types depuis `~/api/…`, en `import type` uniquement. Un type commun à plusieurs domaines (`FicheApi`, `GestesDecisionApi`, `AgendaApi`) va dans `app/api/communs.types.ts`. Les types anonymes `lire<{ … }>` reçoivent un nom. On n'ajoute aucun schéma zod au front : les types restent déclaratifs, et le serveur reste la seule autorité (`typage.md`).
- `app/api/` n'importe que des types de `utils/` (jamais une fonction), et rien de `components/` ni de `pages/`. Une règle depcruise le vérifie (§ 3).

### 2.3 Tests

- **Client** (`tests/api/<domaine>.test.ts`) : chaque fonction est appelée sur un faux transport `transportMemoire()` (`tests/socle/transport-memoire.ts`, typé `TransportApi`). Le faux transport enregistre `{ methode, chemin, corps }` et répond selon une table `chemin → réponse`. Le test vérifie le chemin exact, l'encodage, la méthode et le corps. Il remplace, en un seul endroit, ce que les tests de composants vérifient aujourd'hui sur `ecrire.mock.calls`.
- **Composants** :
  - on remplace `vi.stubGlobal('useApi', () => ({ lire, ecrire: vi.fn() }))` par `vi.stubGlobal('useApi', () => transportMemoire({ … }))`. Le faux est typé : un oubli de méthode ou une réponse mal formée ne compile plus ;
  - quand un test ne porte que sur l'affichage, on peut aussi remplacer le client : `vi.mock('~/api/budget', () => ({ useApiBudget: () => faux }))`, avec `faux satisfies Partial<ApiBudget>`.

  Les 72 fichiers de test migrent avec leur domaine. Aucun n'est réécrit d'avance.
- **Maquette** : les tests de concordance (`packages/maquette/tests/`) ne bougent pas, car les chemins sont les mêmes. `pnpm --filter @cadre/front build:maquette` doit passer à chaque étape.
- Les parcours Playwright et les captures restent identiques. Ils servent à montrer que le rendu ne change pas.

## 3. Règles de garde

1. **Test `tests/socle/gardes-api.test.ts`** (même technique que `gardes-socle.test.ts` : il lit les sources `.ts` et `.vue` de `app/`) :
   - hors de `app/api/`, aucun littéral ne cite une commande déjà présente dans un client. Le test relève les noms `'commandes/<nom>'` écrits dans `app/api/*.ts`, puis il les cherche ailleurs ;
   - hors de `app/api/`, aucun appel `.lire(`, `.ecrire(` ou `.flux(` ne vise un préfixe déclaré migré. Chaque client exporte `PREFIXES` (par exemple `['budget/']`), et le test les lit ;
   - hors de `app/api/`, aucun **gabarit** (template literal) ne commence par un préfixe migré, même posé dans une variable avant d'être passé à `lire` (les commentaires sont ignorés). Dans `PREFIXES`, un préfixe qui finit par `/` ou `?` est pris tel quel, `$` en fin dit « chemin exact » (`lots$`), sinon le préfixe ne doit pas se continuer par une lettre, un chiffre, un point ou un souligné (une clé i18n `flash.titre` n'est pas le chemin `flash`) ;
   - aucun fichier d'un **domaine migré** n'appelle `useApi()`. Un tableau `FICHIERS_MIGRES` est rempli à chaque PR. À la fin, la règle devient : « `useApi(` seulement dans `app/api/` et dans `composables/useApi.ts` ».
2. **Règle depcruise `front-api-feuille`** : `^packages/front/app/api/` ne dépend ni de `app/components/`, ni de `app/pages/`, ni de `app/composables/` (sauf `useApi.ts`). Elle s'ajoute à `front-sans-domaine`, qui reste en place. depcruise ne voit pas les appels importés automatiquement par Nuxt (`useApi`) ni les chaînes : c'est pourquoi la garde principale est un test et non une règle depcruise ou eslint. Une règle eslint `no-restricted-syntax` ferait le même travail, mais il faudrait la régler aussi pour le parseur `.vue`.
3. **Ce qui reste permis** :
   - `useSession` : `porteFetch('/auth/session')`, et `terminerSession`, qui passe par l'authentification du BFF et non par `/api` ;
   - le téléchargement binaire d'un document (`porteBrut` dans `VisuelIdee.vue` et `pages/idees/[id].vue`, `plugins/telechargement-maquette.client.ts`) et les liens `download` vers `/api/…` (`TelechargerArbitrage`) ;
   - `executerCommande(nom, corps)` pour les composants pilotés par configuration ;
   - `creerSessionChat(outils)`, qui reçoit le client `chat`.

## 4. Découpage en étapes

Une PR par ligne. Chaque PR ne touche que les fichiers de son domaine, plus `gardes-api.test.ts` (une ligne ajoutée dans les tableaux). Deux PR de domaines différents ne se gênent donc pas, sauf sur ce tableau, et un conflit à cet endroit se résout trivialement. Contrôle à chaque étape : `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise`, puis `build:maquette`.

| Étape | Contenu | Appels | Pourquoi à ce rang |
| --- | --- | --- | --- |
| 0 | Socle : `app/api/transport.ts`, type `TransportApi` dans `useApi.ts`, `transportMemoire`, `gardes-api.test.ts` (tableaux vides), règle depcruise, paragraphe dans `front-nuxt.md` | 0 | Contrat interne, à poser seul |
| 1 | `technologies` et `notation` (applications, parc, seuils, évaluations) | ≈ 45 | Domaines récents, bien testés : ils servent de modèle |
| 2 | `idees` et `flash` | ≈ 30 | Petits, peu de partage |
| 3 | `enjeux`, `adherences` (dépendances), `roadmap` | ≈ 25 | Lectures à critères (fabriques de chemin à déplacer) |
| 4 | `instances` (agenda, transcriptions, décisions) et `mep` | ≈ 40 | `OngletSeance` et `PropositionsTranscription` font beaucoup d'écritures |
| 5 | `parametrage` (personnes, équipes, portefeuilles, notifications, licence, extensions) et `import` | ≈ 35 | Composables partagés (`useParametrage`, `useUtilisateurs`) |
| 6 | `budget` (1) : exercice, snapshots, passage, clôture, enveloppes | ≈ 35 | Gros domaine, coupé en deux |
| 7 | `budget` (2) : campagne, grille, fiche d'arbitrage, roadmap de campagne, `useChoixCampagne`, `useGrilleGestes`, `utils/budget.ts` | ≈ 40 | Dépend des types déplacés à l'étape 6 |
| 8 | `objets` : fiche, liste, liens, historique, références, recherche, `executerCommande` | ≈ 55 | Le plus transversal : à faire quand le modèle est rodé |
| 9 | `chat` (`OutilsChat` reçoit le client), puis la garde passe en mode final | ≈ 10 | Termine le chantier |

**Avancement** (branche `lot/clients-api`) :

- [x] Étape 0 : socle (`app/api/transport.ts`, `TransportApi`, `transportMemoire`, `gardes-api.test.ts`, règle `front-api-feuille`, `front-nuxt.md`).
- [x] Étape 1 : technologies et notation (clients `app/api/technologies.ts` et `app/api/notation.ts`, ce dernier couvre aussi les seuils et les évaluations d'architecture ; 54 appels migrés : 12 lectures, 42 écritures). Restent hors client, car d'autres domaines : `gererLien` (`TechnologiesUtilisees`, `AjoutTechnologie`, domaine objets) et `mettreAJourApplication` (`TableauParc`, domaine objets). Types déplacés dans `app/api/{notation,technologies,evaluation,notation-seuils}.types.ts` et `communs.types.ts` (`Geste`, `RaisonGeste`) ; `utils/` les réexporte (`export type … from`) pour ne pas réécrire les imports des autres domaines, à retirer en fin de chantier.
- [x] Étape 2 : idees et flash (clients `app/api/idees.ts` et `app/api/flash.ts`, types dans `idees.types.ts` et `flash.types.ts` ; 26 appels migrés : 11 lectures, 15 écritures). Restent hors client, permis par § 3 : `porteBrut` des documents et visuels d'idée (`VisuelIdee.vue`, `pages/idees/[id].vue`). `useBadges` garde `useApi()` pour ses trois lectures `matrice-gaps` et `objets?…` (autres domaines) ; seule `flash` passe par le client.
- [x] Étape 3 : enjeux, adhérences (avec les dépendances), roadmap (avec les lots d'une initiative) (clients `app/api/enjeux.ts`, `adherences.ts`, `roadmap.ts`, types dans `enjeux.types.ts`, `adherences.types.ts`, `roadmap.types.ts` ; 38 appels migrés : 18 lectures, 20 écritures). Choix de découpage non prévus au § 2.2 : la matrice des gaps va dans `enjeux` (comme le dit la liste du § 2.2), les lectures `objets/:id/dependances` et `dependances/non-tenues` et les commandes `declarerDependance` / `retirerDependance` dans `adherences`, et `lots`, `objets/:id/lots` et les commandes `ajouterLot`, `modifierLot`, `changerStatutLot`, `supprimerLot` dans `roadmap` (aucun domaine du § 2.2 ne les nommait). Restent hors client : `gererLien` (`DialogueRattacherGap`, `FenetreEnjeuxServis`, `ArbreLiens`), les lectures et commandes génériques par nom de `ArbreLiens` et `useBadges` (`objets…`, `references`), `definirDemarrage` (budget : `OngletLots`, `planning/edition.ts`), `affecterEquipeInitiative` (équipes, étape 5 : `OngletLots`), `modifierObjet` (`planning/edition.ts`), `exports/liste` (`ListeInitiatives`), `commandes/exporterSlide*` par nom (`BoutonExportSlide`, avec `executerCommande`, étape 8), les commandes de validation d'une initiative (`objets/:id/validation`, `planifierPorte`…, `OngletValidation`, `ScoreCardInitiative`), `reactiverInitiative` (configuration d'action, étape 8). La garde gagne la détection des gabarits (voir ci-dessous) ; elle a relevé un défaut de l'étape 1, corrigé : `requeteApercuSeuils` rendait le chemin complet que le client préfixait une seconde fois.
- [x] Étape 4 : instances (agenda, séances, transcriptions, décisions, jurisprudence) et mep (clients `app/api/instances.ts` et `app/api/mep.ts`, types dans `instances.types.ts` et `mep.types.ts` ; 41 appels migrés : 14 lectures, 27 écritures). Les commandes des décisions (`proposerArbitrage`, `gererTacheAdr`, `proposerDecisionsComparables`) et la lecture des décisions en attente sont dans `instances`, comme le dit le § 2.2 ; `planifierRevue` y est aussi, y compris l'appel de `ClotureActe` (budget). `mep` n'a pas de préfixe de chemin à garder (`objets/:id/mises-en-production`, `instances/:seance/mises-en-production`) : `PREFIXES` est vide, la garde de fichier (`FICHIERS_MIGRES`) tient lieu. Restent hors client : `objets/:id/decision/gestes` (`OngletSeance`, `ActionsFiche`, objets, étape 8), `genererDossier` (`GenererDossier`, routes schémas), les commandes de séance et de décision pilotées par configuration (`deciderAdr`, `inscrireAdrARevue`, `redigerBrouillonDecision`, `remplacerAdr`, `genererSlideDecision`, `genererPackRevue`, `planifierRevue` du formulaire de création : `executerCommande`, étape 8), et le reste des appels de `OngletSeance` (une lecture, d'où l'absence du fichier de `FICHIERS_MIGRES`).
- [x] Étape 5 : paramétrage (personnes, équipes, portefeuilles, notifications, licence, extensions, export du référentiel, transformation des tags) et import (revue, lots d'écriture du MCP, qualification depuis un EDB) (clients `app/api/parametrage.ts` et `app/api/import.ts`, types dans `parametrage.types.ts` et `import.types.ts` ; 41 appels migrés : 18 lectures, 23 écritures). `personnes/recherche` (`ChoixPersonne`) est dans `parametrage`, comme demandé ; `affecterEquipeInitiative` (`OngletLots`) et `rattacherInitiative` (`TableauPortefeuilles`) y sont aussi, avec les équipes et les portefeuilles. `parametrage/notation` et `parametrage/idees` restent chez `notation` et `idees` (étapes 1 et 2), `PREFIXES` de `parametrage` ne nomme donc que `parametrage/personnes` et `parametrage/perimetres` (route sans écran). La route de lecture `equipes/ecart/apercu` de `FenetreEnveloppe` (budget) passe par `parametrage`. Les deux lectures anonymes `lire<{ … }>` et les types des composants (notifications, export, lots d'écriture, qualification) reçoivent un nom dans les fichiers `.types.ts`. Restent hors client, car d'autres domaines : `moi` (`useSession`, session), `recherche` (`useRecherche`, objets), `objets?type=initiative` (`TableauPortefeuilles`, `useTagsParc`, objets), `exports/liste` (`ListeInitiatives`, objets), `repondreQualification` (`OngletQualification`, initiatives), `observabilite/sante` (`pages/sante.vue`), `schemas/:id/…` et `genererDossier` (`OngletSchemas`, `GenererDossier`), `carte-capacites` (`pages/capacites.vue`), les commandes de capacités (`creerCapacite`, `rattacherCapacite`, `supprimerCapacite`), de règles et d'objets par nom, et les commandes d'import corriger / fusionner / arbitrer (`FormulaireCommande` par configuration : `executerCommande`, étape 8).
- [x] Étape 6 : budget (1), exercice, snapshots, arbitrages budgétaires, historique, passage d'exercice, clôture et saisies de l'exercice (enveloppes, paramètres, fonctions transverses). **Un seul client `app/api/budget.ts`** pour tout le domaine (comme `routes-budget.ts` côté API, et il y a peu de lecture par écran : deux clients se partageraient les mêmes types et les mêmes synthèses), types dans `budget.types.ts` (déplacés de `utils/budget.ts` et `utils/passage.ts`, que ces fichiers réexportent). ≈ 20 appels migrés dans 12 fichiers (12 lectures, 8 écritures, dont la saisie de l'exercice qui couvre trois commandes). Choix : les saisies de l'exercice (`ParametresExercice` et ses 7 sous-composants) émettent désormais une union de couples `SaisieExercice` (`['definirParametresExercice', ChampsParametresExercice] | …`) au lieu de `(commande: string, champs: Record<string, unknown>)` : l'événement et les tests de composants restent les mêmes, mais la commande est reliée à ses champs ; la page `budget.vue` fait le dispatch vers les trois fonctions du client. `corpsCloture` (surcharges) et `corpsRevue` rendent maintenant les entrées typées du client. `PREFIXES` ne contenait que `budget/snapshots/` à ce stade (`budget/exercices` et `budget/campagnes` étaient encore écrits par les écrans de l'étape 7). `OngletResteAFaire` (fiche d'arbitrage) est migré dès cette étape, car il partage la commande `reviserResteAFaire` avec la clôture : `urlResteAFaire` est devenue `lireApercuResteAFaire` du client. Les slides `exporterSlideBudget` et `exporterSlideCoutEquipes` (`RecapVoyants`) vont dans le client `roadmap`, comme leur route (`routes-roadmap.ts`). `HistoriqueExerciceApi`, `ApercuClotureApi`, `SynthesesCampagnesApi`, `ApercuResteAFaireApi` restent dans `utils/` pour l'instant (le client les importe en `import type`) : ils bougent à l'étape 7, avec le reste des types de campagne, pour ne pas créer de cycle de dépendances.
- [x] Étape 7 : budget (2), campagnes (ouverture, modification, synthèses, aperçu d'ouverture), grille d'arbitrage et coût × valeur, fiche d'arbitrage et ajustements, roadmap de campagne (trois lectures et lissage), chiffrage d'une initiative, `useChoixCampagne`, `useGrilleGestes`, `useCampagneCourante`, `lireBudgetInitiative` (`utils/budget.ts`) et `definirDemarrage` (`OngletLots`, `planning/edition.ts`, `CampagneSimplifiee`, `OngletBudget`). Même client `app/api/budget.ts` (≈ 60 opérations au total, `PREFIXES = ['budget/']`), mêmes types dans `budget.types.ts` : on y a déplacé ceux de `exercice-campagnes.ts`, `grille-campagne.ts`, `fiche-arbitrage.ts`, `roadmap-campagne.ts`, `cout-valeur.ts` et `cloture-campagne.ts` (réexportés par ces fichiers). ≈ 41 appels migrés dans 23 fichiers (17 lectures, ≈ 24 écritures). Fabriques de chemin entrées dans le client : `urlGrilleCampagne`, `urlCoutValeur`, `urlFiche`, `urlApercu`, `requeteCampagne` (supprimées de `utils/`) ; `requeteApercu` ne rend plus que la chaîne de paramètres (`nature=…&debut=…`), le client ajoute le chemin ; `corpsSaisie` est supprimée (l'onglet Budget joint l'initiative et l'empreinte lui-même). L'onglet Budget d'une initiative fait comme la page Budget : `ecrire(...saisie: SaisieInitiative)`, union de couples commande + champs, dispatchée vers les cinq opérations du client ; seules les trois commandes de chiffrage portent l'exercice, comme avant. `definirPriorite` est dans ce client alors que sa route est dans `routes-dependances-validation.ts` : seule la grille d'arbitrage l'appelle (`useGrilleGestes`). `RefusArbitrageApi` et `ResultatArbitrageApi` restent dans `utils/grille.ts` (le client les importe en type), de même que `HistoriqueExerciceApi` dans `utils/historique.ts` : les déplacer créerait un cycle (`budget.types.ts` importe déjà `utils/grille.ts`). Restent hors client, car d'autres domaines : `objets/:id` (relecture de la fiche, `OngletBudget` et `useChoixCampagne`, qui gardent donc `useApi()` et ne sont pas dans `FICHIERS_MIGRES`), `modifierObjet` (`planning/edition.ts`, via `donnees.ts`, objets, étape 8), `creerExercice`, `prendreSnapshot` et la création d'une fonction transverse (configurations d'action pour `FormulaireCommande`, étape 8). Les commandes `arbitrerInitiatives`, `reprendreEngagees`, `ajouterPortefeuilleACampagne`, `annulerOuvertureCampagne` et `rouvrirCampagne` n'ont aucun appelant dans le front : elles n'ont pas de fonction dans le client.
- [x] Étape 8 : objets (fiche, liste, historique, alertes, valeur, validation, gestes de décision, références, recherche, carte des capacités, export de liste), commandes génériques et commandes de la validation d'une initiative (client `app/api/objets.ts`, types anonymes dans `objets.types.ts` ; ≈ 75 appels migrés dans 46 fichiers, tous ajoutés à `FICHIERS_MIGRES`). `PREFIXES = ['objets', 'references', 'recherche', 'exports/', 'carte-capacites']`. `executerCommande(nom, corps)` sert `FormulaireCommande`, `CelluleChamp`, `PastilleChamp`, `FormulaireEdition`, `SectionLiens`, `ArbreLiens` et `BoutonExportSlide` ; le nom reste un `string` (il vient de `ActionConfig.commande`, de `commandeEdition` et du retrait des listes inverses, qui ne se déclarent pas tous dans le front) et le résultat se type par `T`. Les commandes qui n'ont que des configurations pour appelants (`reactiverInitiative`, `deciderAdr`, `redigerBrouillonDecision`, capacités, règles, import corriger / fusionner / arbitrer) passent donc par `executerCommande`, sans fonction nommée. Les commandes appelées en dur ont leur fonction : `gererLien` (entrée `EntreeGererLien`, que `corpsRetraitLien`, `corpsMiseAJourLien` et `corpsLienEnjeu` rendent maintenant), `modifierObjet`, `changerStatut`, `mettreAJourApplication`, `joindreDocument`, `ajouterCommentaire`, `noterValeur`, `repondreQualification`, `creerGap`, `creerApplication`, `rattacherCapacite`, `supprimerCapacite` et les sept commandes de validation (`planifierPorte`…`preparerDossierPorte`). Trois petits clients pour les routes sans domaine : `app/api/schemas.ts` (`schemas/:id/:niveau`, `genererSchema`, `regenererSchema`, `genererDossier`), `app/api/sante.ts` (`observabilite/sante`) et `app/api/session.ts` (`moi`, et `oublierSession`). `useReferences` et `useRecherche` reçoivent maintenant la fonction du client (`listerReferences`, `rechercher`) au lieu de `lire` ; `urlReferences` est supprimée (le client fabrique les paramètres, et `ArbreLiens` lui passe ses critères au lieu de les encoder). `usePlanningDonnees` expose `objets` (client) à la place de `api` (transport). `useSession` garde `porteFetch('/auth/session')` et `terminerSession` (permis, § 3). Restent hors client, car chat (étape 9) : `useChat` et `useLignesMasse` (`chat/conversations/…/lignes`). Les types `FicheApi`, `HistoriqueObjetApi`, `GestesDecisionApi`, `ValidationApi`, `ApercuValeurApi`, `CarteApi`, `VueSanteApi`, `VueSchemaApi` restent dans `utils/` (le client les importe en `import type`) : les déplacer touche 8 fichiers d'affichage et la chaîne de types partagée avec la maquette (`enjeux-okr.ts`), à faire en fin de chantier avec le retrait des réexportations. Le seul type déplacé est `ResultatRecherche` (de `useRecherche`, qui le réexporte).
- [x] Étape 9 : chat, puis garde en mode final : client `app/api/chat.ts` (`PREFIXES = ['chat/']`, types dans `chat.types.ts`, déplacés de `utils/chat.ts` qui les réexporte). Appels migrés : 5 lectures (`chat/etat`, `chat/conversations`, `chat/conversations/:id`, pages de lignes d'une masse), 1 flux (`chat/messages`) et 10 commandes (`creerConversation`, `supprimerConversation`, `deposerFichierChat`, `retirerFichierChat`, `confirmerProposition`, `confirmerModification`, `confirmerMasse`, `reprendreMasse`, `arreterMasse`, `annulerProposition`), plus `urlArbitrageChat` pour le lien `download` de `TelechargerArbitrage`. Écart au § 2.1 : `OutilsChat` ne devient pas un `Pick<TransportApi, …>` mais `{ api: ApiChat, contexte?, signaler?, stockage?, pause? }`, car la session ne doit plus écrire aucun chemin ; le client est construit sur `Pick<TransportApi, 'lire' | 'ecrire' | 'flux'>` et le flux passe par `envoyerMessage` (`t.flux`). `retirerFichierChat` n'a pas d'appelant dans le front (présent par complétude). Tests : `tests/socle/outils-chat.ts` (`enOutils`) garde les tests de session sur un faux transport par chemins. Garde en mode final (12 déc.) : `FICHIERS_MIGRES` est retiré ; le test vérifie que `useApi(` ne s'écrit que dans `app/api/` et dans `composables/useApi.ts`. Restent, en fin de chantier : retirer les réexportations de types de `utils/` et migrer les tests de composants de `vi.stubGlobal('useApi')` vers `transportMemoire`.

**Critère de fin** :

- aucun chemin d'API écrit hors de `app/api/`, et `useApi()` n'est appelé que par les clients : la garde est en mode final et passe ;
- tous les types de réponse sont dans `app/api/*.types.ts`, et `utils/` ne garde que de l'affichage et de la géométrie ;
- les 4 commandes de contrôle passent, ainsi que `build:maquette` et les tests de concordance ;
- les parcours et les captures Playwright sont identiques à ceux d'avant l'étape 0 ;
- aucun fichier de `packages/api`, `packages/application`, `packages/domaine` ni `packages/maquette` n'a été modifié.

## 5. Questions ouvertes pour le porteur

1. **Faut-il déplacer les types de réponse de `utils/` vers `app/api/` (323 types, 40 fichiers) ?**
   - Si on les déplace, une seule source par domaine, mais les diffs sont plus gros.
   - Si on les laisse dans `utils/`, les PR sont plus petites, mais le mélange types et affichage reste.

   *Recommandation* : les déplacer, domaine par domaine, dans la PR qui migre ce domaine. Le coût est surtout fait d'imports à réécrire, et l'outil de typage les vérifie.
2. **Faut-il partager plus tard les types avec l'API ?** On pourrait créer un paquet de contrats (`@cadre/contrats`, types dérivés des schémas zod de sortie de `sorties*.ts`) que le front aurait le droit d'importer. Cela changerait `front-sans-domaine` et le découpage des paquets. *Recommandation* : ne pas le faire dans ce chantier. Les clients par domaine rendent cette évolution possible plus tard, en remplaçant un fichier `.types.ts` par un import, sans toucher aux écrans.
3. **Faut-il migrer les tests de composants vers `transportMemoire` dans la même PR que leur domaine ?** Ou faut-il garder `stubGlobal('useApi', …)` tel quel, puisqu'il marche encore ? *Recommandation* : les migrer dans la même PR, mais seulement ceux des fichiers touchés, sans plus. Les assertions sur les chemins passent dans `tests/api/<domaine>.test.ts`, et les tests de composants ne vérifient plus que l'appel de la fonction nommée.

## Compatibilité avec le catalogue d'API (PR 99)

La conception du catalogue d'API commun prévoit de générer plus tard ces mêmes clients depuis l'OpenAPI, puis de passer en REST (PATCH sur la ressource, `POST /ressource/{id}:geste` au lieu de `/commandes/*`). Pour que ce soit un simple remplacement :
- **une fonction par opération**, nommée comme l'opération (le nom de la commande ou du use case : `retenirDansCampagne`, `lireFiche`), jamais une fonction qui en enchaîne plusieurs ;
- entrée = un seul objet typé (paramètres de chemin et corps réunis), sortie = le type de réponse de la route ;
- aucune logique dans le client (pas de tri, de calcul ni de relecture) : ce qui en a besoin reste dans un composable d'écran au-dessus ;
- le chemin et la méthode n'existent que dans le client : quand la route passera en REST, seul le client change, pas l'écran.
Une agrégation éventuelle dans le BFF (idée du porteur, non lancée) serait une opération de plus, avec son propre client.
