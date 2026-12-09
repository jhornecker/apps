# UX-E12-L1 · Conception détaillée : date unique et lots datés (F01, F02)

**Epic** : [UX-E12](EPIC.md) · **Features** : [F01](UX-E12-F01-date-unique-de-demarrage.md), [F02](UX-E12-F02-lots-dates-dans-l-initiative.md)
**Branche** : `lot/UX-E12-L1` depuis `epic/UX-E05-refonte-adherences`.
**Périmètre** : domaine, cas d'usage, API, seeds, et le strict nécessaire côté front pour que rien ne casse. **Aucun nouvel écran** (l'onglet Lots est F04, la Roadmap F03, lot L2). Les scénarios, la Planification, la Priorisation et les clichés restent en place et compilent (retirés en L3, L4).
**Pas d'ADR** : les décisions sont ici et dans les features. **Aucune migration** : clés nouvelles omises du fichier tant qu'elles sont nulles ; les seeds sont régénérés.

Chemins relatifs à `packages/`.

## 1. Décisions de conception

| N° | Décision | Pourquoi |
| --- | --- | --- |
| C1 | `demarrage` sort de `champsBudgetInitiative` et de `CLES_BUDGET_INITIATIVE` (`domaine/src/budget.ts`) et entre dans les champs de base de `Initiative` (`domaine/src/objets/initiative.ts`), même nom, même clé de fichier. | RG-DEM-01, 02 (Q1). Effets automatiques : `masquerBudget`, `initiativeSansBudget`, `champsSansBudgetInactive`, `sansBudgetInactif` (import) et le filtre de `comparerVersions` ne le retirent plus. |
| C2 | Le trimestre effectif des lots est calculé par **une seule fonction pure du domaine**, `placementsDeInitiative`, qui rend la même forme que `placementsParLot(scenarioElu)` : `Record<clé de lot, Placement>`. | Les lecteurs basculés (RG-LOT-07) changent une ligne chacun ; la consolidation (`consoliderInitiative`) ne change pas. |
| C3 | Le décalage des lots (RG-DEM-04, RG-LOT-04) se fait dans une fonction pure `decalerDemarrage(i, nouveau)`, appelée par `appliquerDemarrage` (application). `apresChangementDeDemarrage` (domaine) n'est pas touché : il ne gère que l'étalement. Tous les écrivains de `demarrage` passent déjà par `appliquerDemarrage` ou par `calendrierApres` ; le lissage passe à son tour par `appliquerDemarrage` (voir § 4.3). | Une seule écriture, quel que soit l'écran (RG-DEM-03). |
| C4 | `definirDemarrage` ne requiert plus l'extension Budget. Sans Budget : pas d'étalement, pas d'exercice, `calendrierApres` se réduit au décalage. | RG-DEM-02 : « sans Budget, la date est visible et modifiable dans la fiche ». |
| C5 | La composition **par défaut** de la Roadmap (aucun choix demandé pour un portefeuille) devient « dates des initiatives » (nouvelle source `initiatives`) au lieu du scénario élu. Un choix explicite (scénario, `souhaite`) reste possible tant que L3 n'a pas retiré les scénarios. | RG-LOT-07 : dépendances, adhérences et vues de la Roadmap lisent les dates de l'initiative ; la Planification, qui impose ses placements par `surcharge`, continue de fonctionner. |
| C6 | Une initiative **sans** `demarrage` n'a aucun placement daté dans la source `initiatives` ; pour ne rien perdre dans les dépendances, elle garde sa **période estimée** depuis `dateSouhaitee` (`periodeEstimee`, déjà servie), marquée provisoire. | RG-DEM-05 (Q2) : la date souhaitée reste une demande, jamais une date ; l'« À dater » visuel est F03. |
| C7 | `equipe` : texte libre court, sans référentiel d'équipes. Les suggestions sont calculées par le serveur à chaque lecture des lots. | R7, RG-LOT-05. |

## 2. Domaine

### 2.1 Schémas (zod, une source de vérité)

`domaine/src/objets/initiative.ts`

```ts
/** Trimestre de démarrage (`2027-T2`) : la seule date de l'initiative (UX-E12-F01). Nul : « à dater ». Omis du fichier tant que nul. */
demarrage: Trimestre.nullable().default(null),
```

placé après `dureeTrimestres`. Le commentaire du champ `lots` (« Aucune période : le placement vit dans le scénario ») devient « Période calculée : `placementsDeInitiative` ».

`domaine/src/lots.ts`, `LotInitiative` :

```ts
/** Trimestre de démarrage du lot (UX-E12-F02) ; nul : à la suite du lot précédent. Omis du fichier tant que nul. */
demarrage: Trimestre.nullable().default(null),
/** Équipe (texte court, facultatif) ; nulle : aucune. Omise du fichier tant que nulle. */
equipe: EquipeLot.nullable().default(null),
```

avec `export const EquipeLot = z.string().trim().min(1).max(60)`. `Trimestre` vient de `consolidation.ts` : `consolidation.ts` importe déjà `lots.ts` ; pour éviter le cycle, `Trimestre`, `indexDe` et `trimestreDe` sont déplacés dans `temps.ts` (qui ne dépend de rien) et réexportés par `consolidation.ts` (aucun appelant ne change).

Le commentaire d'en-tête de `lots.ts` (« Aucune période : elle vient du placement dans un scénario ») est mis à jour.

### 2.2 Omission des clés nulles (stockage)

Nouvelle fonction `sansDatesVides(entete)` dans `domaine/src/lots-dates.ts` : sur une initiative, retire `demarrage` s'il est nul, et `demarrage`, `equipe` de chaque lot s'ils sont nuls. Appelée dans `adaptateurs/fichiers/src/format.ts` à côté de `sansBudgetVide` et `sansNotationVide`. Un fichier existant est relu sans changement (critère F01).

### 2.3 Règles pures — `domaine/src/lots-dates.ts` (nouveau, < 200 lignes)

```ts
type InitiativeDatee = { readonly id: IniId; readonly statut: string; readonly demarrage: Trimestre | null; readonly dureeTrimestres: number | null; readonly lots: readonly LotInitiative[] }

/** RG-LOT-02 : trimestre effectif et durée de chaque lot (clé de lot ; clé d'initiative pour le lot implicite). Jamais stocké. */
export const placementsDeInitiative = (i: InitiativeDatee): Readonly<Record<string, Placement>>

/** RG-LOT-03 : lots dont le trimestre effectif précède le démarrage de l'initiative. */
export const lotsAvantDemarrage = (i: InitiativeDatee): ReadonlySet<LotIniId>

/** RG-DEM-04, RG-LOT-04 : nouveau démarrage, lots datés (non livrés) décalés du même nombre de trimestres. */
export const decalerDemarrage = <T extends InitiativeDatee>(i: T, nouveau: Trimestre | null): T

/** RG-LOT-05 : équipes déjà saisies sur les lots des initiatives du portefeuille, sans doublon (casse et accents ignorés), triées. */
export const equipesSuggerees = (initiatives: readonly Pick<Initiative, 'portefeuille' | 'lots'>[], portefeuille: string | null): readonly string[]

/** Placements datés de toutes les initiatives d'un portefeuille, forme `PlacementScenario` (source `initiatives` de la composition). */
export const placementsDesInitiatives = (initiatives: readonly (InitiativeDatee & { readonly portefeuille: string | null })[], portefeuille: string): readonly PlacementScenario[]
```

**Algorithme de `placementsDeInitiative`** (durée d'un lot : `dureeTrimestres ?? 1`, comme `dureeDesLots`) :

1. Sans lot : le lot implicite (clé = ID de l'initiative) est placé à `demarrage` pour `dureeTrimestres ?? 1` ; rien si `demarrage` est nul.
2. Avec lots, parcourus **dans l'ordre de la liste**, un curseur `suivant` part de `indexDe(demarrage)` (ou `null` si l'initiative n'est pas datée) :
   - lot `abandonne` : ignoré, il ne fait pas avancer le curseur et n'a pas de placement ;
   - lot daté : placé à son `demarrage`, quel que soit le démarrage de l'initiative ; `suivant` = sa fin + 1 ;
   - lot non daté : si `suivant` est nul, aucun placement (« à dater ») ; sinon placé à `suivant`, et `suivant` avance de sa durée.
   Conséquence voulue : un lot daté ancre ceux qui le suivent, même si l'initiative n'est pas datée.
3. Un lot daté **avant** le précédent n'est pas refusé ni réordonné ; les lots qui le suivent repartent de sa fin (ordre de la liste = ordre de lecture).

**`lotsAvantDemarrage`** : vide si `demarrage` est nul ; sinon les lots non abandonnés dont `placement.debut < demarrage`. Seul un lot daté peut y entrer (un lot « à la suite » démarre au plus tôt avec l'initiative).

**`decalerDemarrage(i, nouveau)`** :
- `n = indexDe(nouveau) - indexDe(i.demarrage)` si les deux sont posés, sinon `n = 0` (une première date ou un retour « à dater » ne bouge pas les lots) ;
- chaque lot avec `demarrage` non nul et `statut !== 'livre'` est décalé de `n` ; les lots `abandonne` aussi (sans effet, mais l'ordre reste cohérent si on les réactive : il n'y a pas de réactivation, donc indifférent) ; les lots « à la suite » ne sont pas touchés (ils suivent d'eux-mêmes) ;
- rend `{ ...i, demarrage: nouveau, lots }` ; rend `i` lui-même si rien ne change (idempotence, `modifierInitiative` n'écrit alors rien).

**`equipesSuggerees`** : lots de toutes les initiatives dont `portefeuille` est celui demandé (une initiative « à rattacher » n'a que ses propres équipes) ; dédoublonnage sur `normaliser(e)` = `e.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('fr')`, la première graphie rencontrée gagne ; tri `localeCompare(…, 'fr')`. Au plus 50.

### 2.4 Alerte

`ALERTES_LOT` devient `['lot_en_cours_avant_porte_b', 'lot_avant_demarrage']`. `alertesLot(lot, contexte)` prend en plus `avantDemarrage: boolean` (défaut `false`). Ton alerte, niveau `orange` dans la consolidation (comme l'alerte existante). **Jamais bloquante** : aucune commande ne la consulte.

### 2.5 Alertes de validation

`alertesValidation` (`domaine/src/validation.ts:256`) garde son contexte `debutsLots` ; l'appelant le remplit désormais depuis `placementsDeInitiative` (§ 4.4).

### 2.6 Composition de la Roadmap (`domaine/src/compositions.ts`)

- `Choix` gagne le littéral `'initiatives'` ; `SourcePortefeuille` gagne `{ type: 'initiatives' }`.
- `EntreeComposition.initiatives` porte en plus `demarrage` et `lots[].demarrage` (`InitiativeScenario` étendu ; `versInitiativeScenario` les copie).
- `composerRoadmap` : sans choix demandé, ou choix `'initiatives'`, la source est `{ type: 'initiatives' }` et les placements `placementsDesInitiatives(initiatives, portefeuille)`. Choix scénario ou `souhaite` : inchangés.
- `etatRoadmap` : la source `initiatives` est la référence. `simules` = portefeuilles dont la source n'est pas `initiatives` ; `nonArbitres` = portefeuilles qui ont au moins une initiative non abandonnée sans `demarrage` ; `etat` comme aujourd'hui. (Ces états disparaissent avec F03 ; ils doivent seulement rester cohérents d'ici là.)

## 3. Ports

Aucun port nouveau ni modifié. Les fichiers restent la source ; l'index SQLite dérivé relit les nouvelles clés par le schéma.

## 4. Application (cas d'usage)

### 4.1 `definirDemarrage` (`application/src/commandes/budget-initiative.ts`)

- `Garde` gagne `sansBudget?: boolean` ; `modifierInitiative` n'appelle `exigerBudget` que si elle est absente. `definirDemarrage` passe `{ ...SIENNES, sansBudget: true }`.
- Entrée inchangée (`id`, `empreinte`, `exercice`, `demarrage`, `dureeTrimestres`). Sans Budget, `exercice` et `dureeTrimestres` restent acceptés ; `calendrierApres` saute les contrôles d'exercice et d'étalement quand `budgetActif(deps)` est faux (il n'y a ni exercice ni étalement visibles).
- `appliquerDemarrage(i, demarrage, duree)` = `decalerDemarrage({ ...i, …duree }, demarrage)`. Comme `arbitrerInitiatives` (`arbitrage-campagne.ts:80`) et `calendrierApres` l'appellent déjà, la grille, la vue simplifiée, la fiche Budget et la collecte décalent les lots sans autre changement.
- Droits inchangés (RG-DEM-06) : `definirDemarrage: ARCHITECTE_PORTEUR` (`permissions.ts:126`), porteur sur les siennes vérifié dans `modifierInitiative` ; exercice clos refusé (`etat_incompatible`) avec Budget. Erreurs en `Result`.
- Effet `apres` : `synchroniserInitiative` est gardé tel quel (les scénarios restent synchronisés jusqu'à L3).

### 4.2 Lots : `ajouterLot`, `modifierLot` (`application/src/commandes/lots.ts`)

- `EntreeAjouterLot` et `EntreeModifierLot` gagnent `demarrage?: string | null` et `equipe?: string | null`, validés par `Trimestre.nullable()` et `EquipeLot.nullable()` (une chaîne vide ou blanche après `trim` est ramenée à `null` **avant** validation ; 61 caractères → `validation` sur `equipe`, `valeur_invalide`).
- Aucune nouvelle commande ni action : RG-LOT-06, droits `ARCHITECTE_PORTEUR` et rôle sur l'initiative inchangés (`modifierLots`). Un lot avant le démarrage s'enregistre.
- Les routes `ajouterLot` et `modifierLot` (`api/src/routes.ts`) acceptent les deux champs (schémas d'entrée stricts mis à jour).
- La collecte (`importer-collecte.ts`) et l'import (`import.ts`) ne sont pas étendus dans ce lot (les colonnes du classeur ne prévoient ni trimestre de lot ni équipe) ; le schéma les accepte s'ils arrivent par le YAML d'un fichier.

### 4.3 Lissage de campagne (`application/src/commandes/lissage-campagne.ts`)

Vérifier qu'il écrit par `appliquerDemarrage` ; sinon, remplacer l'écriture directe `{ ...i, demarrage }` par `appliquerDemarrage`. `budget-lissage.ts` (domaine) calcule sur l'initiative sans lots : il n'a pas à décaler.

### 4.4 Lecteurs basculés (RG-LOT-07)

| Lecteur | Avant | Après |
| --- | --- | --- |
| `requetes/validation.ts:133-134` (`lireValidation`, attendus et alertes de portes) | placements du scénario élu | `debutsLots` = débuts de `placementsDeInitiative(ini)` ; plus aucune lecture de `scenario` |
| `requetes/lire-lots.ts:81-108` (`lireLotsInitiative`) | `placementsParLot(elu)`, `demarrage: objet.dateSouhaitee`, `scenario: elu?.id` | `placements: placementsDeInitiative(objet)` ; `demarrage: objet.demarrage` ; alerte `lot_avant_demarrage` ; nouveaux champs (§ 4.5) ; le champ `scenario` est **retiré** de `LotsInitiative` (le front ne le lit pas) |
| `requetes/dependances.ts` (`chargerDependances`) et donc adhérences (`requetes/adherences.ts`), Flash, campagne | composition par défaut = scénarios élus | composition par défaut = source `initiatives` (§ 2.6) ; `surcharge` de la Planification inchangée |
| `requetes/roadmap-vues.ts` (`calculerVuesRoadmap`) | idem | idem ; `selection` rejouée : `choix = 'initiatives'` pour cette source ; `pointille` vrai seulement pour `souhaite` ; `arbitres` = portefeuilles de source `initiatives` sans initiative « à dater » |

**Pas basculés dans ce lot** (retirés en L3) : `requetes/capacitaire.ts`, `capacite-contexte.ts`, `commandes/capacite-echanges.ts` (capacité sur scénario), `domaine/src/cliches.ts` (clichés de roadmap), `requetes/planification.ts`, `requetes/scenarios.ts`.

### 4.5 Sortie de `lireLotsInitiative`

`LotVue` gagne `demarrage: Trimestre | null` (saisi), `equipe: string | null` ; `periode` vient désormais de `placementsDeInitiative`. `LotsInitiative` gagne `equipes: readonly string[]` (suggestions, RG-LOT-05) et perd `scenario`. `api/src/sorties.ts` (`SortieLotsInitiative`) suit ; la fixture du front est **régénérée par le serveur** (`*-fixtures.test.ts -u`).

### 4.6 Initiative sans Budget

`lireFiche` : `demarrage` n'étant plus une clé Budget, il est rendu dans l'objet avec ou sans l'extension. Il n'entre pas dans `CHAMPS_MODIFIABLES.initiative` (il a sa commande dédiée, comme les champs budget), pour que tout changement passe par le décalage des lots. Le geste de la fiche suit le droit de `definirDemarrage` (rôle sur l'initiative, état non final).

## 5. API

- `definirDemarrage` reste dans `routes-budget.ts` (même URL `commandes/definirDemarrage`, même schéma) ; elle ne renvoie plus `extension_inactive` sans Budget. Commentaire de tête du fichier ajusté (« sauf `definirDemarrage`, porté par l'initiative »).
- `ajouterLot`, `modifierLot` : entrées étendues (§ 4.2).
- `objets/:id/lots` : sortie étendue (§ 4.5).
- Le test `api/tests/extensions-aucune-trace` (ou équivalent) : `demarrage` n'est plus attendu absent ; il le reste pour les autres clés budget.

## 6. Front (strict nécessaire, aucun écran nouveau)

- `components/fiches/OngletPlanning.vue:218` : `poserDepart` appelle `commandes/definirDemarrage` (`{ id, demarrage }`) au lieu de `rattacherInitiative` + `dateSouhaitee` (RG-DEM-03 : la fiche écrit la même donnée que la campagne). Libellés i18n `planning.*` relus (« date souhaitée » → « démarrage » là où c'est le démarrage).
- `utils/lots.ts` (type `LotsInitiativeApi`) : suit la sortie (fixture régénérée) ; retrait de `scenario` s'il y est typé.
- `locales/fr/lots.json` : `alertes.lot_avant_demarrage` = « Avant le démarrage de l'initiative ».
- Roadmap et composants de scénarios (`CompositionRoadmap.vue:101`, `BarreComposition.vue`, `RoadmapSimplifiee.vue`, `RoadmapDependances.vue`, `CapaciteRoadmap.vue`) : traiter la source `initiatives` partout où l'on teste `source.type` (libellé `roadmap.bande.initiatives` = « Dates des initiatives », option `initiatives` dans la barre de composition), sans autre changement. Ces écrans sont refaits en L2 ou retirés en L3.
- **Limite connue** : `utils/planning-initiative.ts` (`sequenceLots`) enchaîne les lots côté client sans lire leur `demarrage`. Tant qu'aucun lot n'est daté (rien ne permet de le saisir avant F04), l'affichage est identique ; F04 remplacera ce calcul par la `periode` servie.

## 7. Seeds

Régénérés, sans migration : `demarrage` ajouté aux initiatives des seeds qui ont un placement dans le scénario élu de leur portefeuille (début du premier lot placé), quelques lots datés et quelques équipes (dont un lot avant le démarrage, pour l'alerte, et deux graphies d'une même équipe, pour le dédoublonnage). Aucune donnée client. Les scénarios des seeds restent (retirés en L4).

## 8. Conventions

- `docs/conventions/typage.md` : `demarrage` dans les champs de base de l'initiative ; `demarrage` et `equipe` du lot ; alerte `lot_avant_demarrage` ; source `initiatives` de la composition.
- `docs/conventions/stockage.md` : aucune migration ; `demarrage` (initiative et lot) et `equipe` omis du fichier tant que nuls (`sansDatesVides`).

## 9. Tests

| Couche | Fichier (indicatif) | Cas |
| --- | --- | --- |
| Domaine | `domaine/tests/lots-dates.test.ts` | trimestre effectif : lot daté ; trois lots dont seul le premier est daté (enchaînement selon les durées) ; premier lot sans date = démarrage de l'initiative ; initiative sans démarrage (« à dater », sauf lots ancrés par un lot daté) ; lot abandonné ignoré ; lot implicite. Alerte : lot au T1, initiative au T2. Décalage : +1 et +2 décalent les lots datés, un lot livré ne bouge pas, un lot « à la suite » suit, première date et retour à nul sans décalage, idempotence. Suggestions : portefeuille seul, casse et accents, tri. |
| Domaine | `domaine/tests/compositions.test.ts` | défaut = source `initiatives` ; état `officielle` sans initiative à dater ; choix scénario toujours possible. |
| Stockage | `adaptateurs/fichiers/tests/format.test.ts` | clés nulles omises ; fichier d'avant relu et réécrit à l'identique. |
| Use case | `application/tests/definir-demarrage.test.ts` | depuis la fiche sans Budget ; depuis la campagne (`arbitrerInitiatives`) : même donnée ; +1 décale deux lots datés ; exercice clos refusé ; rôle refusé (lecteur ; porteur sur une initiative qui n'est pas la sienne). |
| Use case | `application/tests/lots.test.ts` | dater un lot ; équipe de 61 caractères refusée ; équipe blanche → nulle ; rôle refusé ; lot avant le démarrage enregistré avec l'alerte. |
| Requêtes | `validation`, `lire-lots`, `dependances` | chacune **sans aucun scénario** dans le référentiel : une dépendance bloquante `fin_debut` sur un lot jugée tenue / non tenue d'après les dates de l'initiative et de ses lots ; suggestions limitées au portefeuille. |
| API | `api/tests/…` | `definirDemarrage` sans Budget : 200 ; `extensions-aucune-trace` vert. |
| Front | fixtures régénérées (`*-fixtures.test.ts -u`) ; `OngletPlanning` appelle `definirDemarrage`. |

## 10. Ordre des commits

1. Domaine : `Trimestre` dans `temps.ts`, champs `demarrage` (initiative, lot) et `equipe`, `lots-dates.ts`, alerte, omission des clés nulles ; tests domaine et stockage.
2. Application et API : `definirDemarrage` sans Budget et décalage ; lots datés ; lecteurs basculés ; composition par défaut ; sorties ; tests.
3. Front : fixtures, `OngletPlanning`, i18n, source `initiatives`.
4. Seeds régénérés, conventions `typage.md` et `stockage.md`, cases cochées des features.

Chaque commit passe `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise`.

## 11. Questions ouvertes (par défaut, à confirmer)

1. Choisir une première date (ou revenir « à dater ») ne décale pas les lots déjà datés (C3, `n = 0`).
2. Un lot daté ancre les lots « à la suite », même si l'initiative n'est pas datée (§ 2.3).
3. `demarrage` n'entre pas dans les champs modifiables génériques : il ne se change que par `definirDemarrage` (§ 4.6).
4. Pendant L1 et L2, la Roadmap par défaut montre les dates des initiatives ; les scénarios restent sélectionnables jusqu'à L3.
