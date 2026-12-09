# UX-E12-L3 · Conception détaillée : retrait des scénarios, de la Planification et des clichés de roadmap (F05, F06)

**Epic** : [UX-E12](EPIC.md) · **Features** : [F05](UX-E12-F05-retrait-des-scenarios-et-de-la-planification.md), [F06](UX-E12-F06-retrait-des-cliches-de-roadmap.md)
**Branche** : `lot/UX-E12-L3`, partie du back de L2 (commit `d23d61f`). Le front de L2 (page Roadmap, onglets Lots et Planning) est fait en parallèle sur une autre branche : **le front de L3 ne commence qu'après sa fusion dans `lot/UX-E12-L3`** (§ 11).
**Maquette** : `docs/maquettes/parcours-portefeuille/index.html`, écran 1 (menu « après ») ; L3 ne crée aucun écran.
**Pas d'ADR. Aucune migration** : les seeds sont régénérés ; un référentiel antérieur n'est pas repris (D2, Q16). **Anciennes adresses supprimées, sans redirection** (R6).
Ce LLD remplace la « liste de retrait de l'EPIC » annoncée par F05 et F06 : il la corrige et la complète (§ 1.3). Chemins relatifs à `packages/` sauf mention contraire ; **chaque chemin et chaque numéro de ligne ont été vérifiés dans le code du lot** (état `d23d61f`).

> **Changements de contrat (à faire en séquence, back avant front, dans l'ordre du § 11.1)**
> 1. **`Cliche`** (`domaine/src/cliches.ts`) : la partie « roadmap » (`composition`, `etat`, `simules`, `nonArbitres`, `portefeuilles`, `initiatives`, `verdicts`) est **retirée** et `budget` devient **requis**. Un cliché n'est plus qu'un snapshot d'exercice budgétaire (§ 3.1).
> 2. **`TYPES_OBJET`** (`domaine/src/id.ts:57`) perd `scenario` ; l'union `Objet` perd `Scenario` ; `ObjetId` perd `ScnId`. Tous les `Record<TypeObjet, …>` suivent (domaine, application, chat, front).
> 3. **`TypeDecision`** (`domaine/src/objets/decision.ts:14`) perd `planification` ; **`Lien`** (`domaine/src/liens.ts:47`) perd `elit` ; `COUPLES` (`domaine/src/couples.ts:33`) perd `['decision', 'elit', 'scenario']` ; `ALERTES_DECISION` (`domaine/src/decisions.ts:93`) perd `election_sans_effet`.
> 4. **Port `Assistant`** : `USAGES_ASSISTANT` (`application/src/ports/assistant.ts:4`) perd `rediger_lissage`.
> 5. **`DepsCompositions`** (`application/src/requetes/compositions.ts:13`) disparaît : ses 15 utilisateurs passent à `DepsPortefeuilles` ; `DepsApplication` perd `compositions` ; `DepotDocumentsFigesFichiers` ne sert plus que `cliches/`.
> 6. **Export du référentiel** : `CATEGORIES_EXPORT` et `DOSSIER_EXPORT_DOCUMENTS` (`domaine/src/export.ts:27-30`) perdent `composition` (le manifeste change de forme).

---

## 0. Distinctions à tenir (ce qui part, ce qui reste)

Le mot « planification » et le mot « cliché » désignent ici plusieurs choses. **Seules les lignes « retiré » partent en L3.**

| Nom | Ce que c'est | Où | L3 |
| --- | --- | --- | --- |
| **Planification** (page) | Écran L4-E04 de placement des lots d'un **scénario** (bac, timeline, glisser-déposer, vue squads) | `front/pages/planification.vue`, `components/planification/`, requête `lirePlanification`, `GET /planification/:id` | **retiré** (F05) |
| Décision de type `planification` | Vote d'un scénario (`elit`) | `TypeDecision`, `decisions.ts`, seed `DEC-013` | **retiré** (F05, Q10) |
| **Planifier** (étape de campagne) | 2ᵉ étape de la campagne budgétaire **Arbitrer → Planifier → Clôturer** (D8) : vues Simplifiée, Budget, Capacitaire en ETP, lissage de campagne | `front/components/budget/campagne/EtapePlanifier.vue`, `pages/arbitrage.vue`, `lireRoadmapCampagne`, `lireRoadmapBudget`, `lireRoadmapCapacitaire` (`application/src/requetes/roadmap-campagne.ts`), `proposerLissageCampagne`, `appliquerLissageCampagne`, `domaine/src/budget-roadmap*.ts`, `budget-lissage.ts` | **gardé, inchangé** |
| Groupe et filtre « Planification » de la grille | Colonne « Démarrage » et filtre `datees` / `a_placer` de la grille d'arbitrage | `domaine/src/budget-arbitrage.ts:38, 272-277`, `front/utils/grille-campagne.ts:142, 146`, `locales/fr/budget.json:481, 500, 1100` | **gardé** |
| Onglet **Planning** de la fiche | Frise des lots de l'initiative (Q15) | `components/fiches/OngletPlanning.vue`, `utils/planning-initiative.ts`, `locales/fr/planning.json` | **gardé** (L3 ne change que deux imports, § 2.6) |
| `unitePlanification` | Paramètre de portefeuille (`trimestre`) | `domaine/src/portefeuilles.ts:35` | **gardé** (hors sujet) |
| Lissage **de scénario** | Placement lissé d'un scénario, décision de planification préparée par l'assistant (`rediger_lissage`) | `domaine/src/capacite-lissage.ts`, `application/src/commandes/lissage.ts`, `requetes/lissage.ts`, `requetes/lissage-contexte.ts` | **retiré** (F05, RG-RSC-03) |
| Lissage **de campagne** | Décalages proposés dans Planifier (`lissage_campagne`) | `domaine/src/budget-lissage.ts`, `application/src/commandes/lissage-campagne.ts` | **gardé** |
| Vue Capacitaire **de campagne** (ETP) | `GET /budget/exercices/:id/roadmap-capacitaire` (`lireRoadmapCapacitaire`), lue par Planifier et par la Roadmap de L2 | `api/src/routes-budget.ts:143` | **gardée** |
| Capacité **sur scénario** (jours-homme, squads) | `lireCapacite`, `lireCapacitaireSquads`, `lireCapacitaireRoadmap` (`GET /capacitaire/roadmap`), transverses, échanges xlsx | `application/src/requetes/capacite*.ts`, `capacitaire.ts`, `transverse.ts`, `commandes/capacite*.ts` | **retirée** (F05, D5, Q9) |

### 0.1 Snapshot et cliché de roadmap : **le même objet**

Vérifié dans le code : un snapshot de budget **est** un `Cliche` (`domaine/src/budget-snapshots.ts:12` : « Un snapshot est un `Cliche` dont la section `budget` est renseignée »). Même schéma (`domaine/src/cliches.ts:63-91`), même identifiant `CLI-AAAA-NN` (`ClicheId`, `domaine/src/id.ts:30`), même dossier `cliches/`, même dépôt (`DepotDocumentsFiges<Cliche>`), même fabrique (`construireCliche`, appelée par `figer` et `preparerCliche` de `application/src/commandes/cliches.ts`). Aujourd'hui :

- un **cliché de roadmap seul** a `budget: null` ; il n'est créé que par `creerCliche` (Roadmap `pages/roadmap.vue:167`, Planification `pages/planification.vue:254`, `components/scenarios/ClichesRoadmap.vue:63`) ;
- **chaque snapshot de budget** porte **aussi** une copie complète de la roadmap composée (composition par portefeuille, scénario élu, placements, état `officielle`/`simulee`), calculée par `calculerRoadmap` (les compositions) — partie que **rien ne lit** côté budget : la comparaison, l'acte, l'historique et les clôtures ne lisent que `budget` (vérifié : `domaine/src/budget-snapshots.ts:186-207`, `application/src/requetes/snapshots.ts`, `commandes/passage-exercice.ts:96` compare `budget` seul).

**F06 retire donc deux choses** : la sorte « cliché de roadmap seul » (commande, lectures, routes, gestes) **et** la partie roadmap de tout cliché. Il reste **une seule liste : les snapshots d'exercice budgétaire** (D7), sous le même nom technique `Cliche` (pas de renommage, § 12 V2).

**Correction de l'EPIC** : `seeds/referentiel/cliches/CLI-2026-01.md` n'est **pas** un cliché de roadmap : c'est le **snapshot officiel d'ouverture de l'exercice 2027** (`nature: ouverture_exercice`, `officiel: true`, `budget` renseigné ; généré par `api/scripts/generer-seeds.ts:767-778`). Il est **gardé**, régénéré sans partie roadmap.

---

## 1. Objectif

Retirer les scénarios (objet, placements, élection par une décision `planification` et son lien `elit`), les compositions, la page Planification, la page Capacité et toute la capacité calculée sur un scénario, puis les clichés de roadmap, pour qu'il ne reste qu'une date (celle de l'initiative et de ses lots, L1) et qu'une liste de photos (les snapshots d'exercice). Rien de nouveau n'est construit : les quelques fonctions encore utiles sont déplacées, et les lectures de dépendances et d'adhérences perdent leur détour par les compositions.

Features : [UX-E12-F05](UX-E12-F05-retrait-des-scenarios-et-de-la-planification.md), [UX-E12-F06](UX-E12-F06-retrait-des-cliches-de-roadmap.md).

### 1.1 Décisions de conception

| N° | Décision | Pourquoi |
| --- | --- | --- |
| C1 | `Cliche` garde son nom, son ID `CLI-…`, son dossier `cliches/` et ses champs de snapshot ; il perd la partie roadmap ; `budget` devient requis ; `construireCliche` disparaît (le cliché se construit par `Cliche.safeParse` dans `preparerCliche`). | RG-RCL-03 ; aucune migration ; renommer `Cliche` en `Snapshot` toucherait ~40 fichiers budget sans rien apporter (V2). |
| C2 | Les gardes `estSnapshot`, `ClicheBudget`, l'erreur `snapshot_sans_budget` (`domaine/src/budget-snapshots.ts:231-232`, `domaine/src/erreur.ts:67`) **restent** en L3, bien qu'elles deviennent toujours vraies. | Critère F06 « les snapshots passent leurs tests existants » : on ne touche pas au code budget au-delà du nécessaire. Nettoyage noté en une ligne (V3). |
| C3 | `chargerDependances` (`application/src/requetes/dependances.ts:28`) lit les placements de **toutes** les initiatives par `placementsDeInitiative` (L1), sans `calculerRoadmap`, sans `selection`, sans `surcharge`. `placementsDesInitiatives` (par portefeuille, forme `PlacementScenario`) est remplacée par `placementsDeToutes` (§ 2.1). | Point laissé par L2 (§ 1.2, V10) ; effet : les initiatives **sans portefeuille** ont enfin leurs dépendances calculées (V4). |
| C4 | Les paramètres `selection` (simulation d'une composition) sortent de `chargerDependances`, `chargerAdherences`, `lireDependancesInitiative`, `lireDependancesNonTenues`, `lireAdherences`. | Plus de composition à simuler ; aucune route ne les expose (vérifié `api/src/routes.ts`). |
| C5 | Les fonctions encore utiles des fichiers retirés sont **déplacées sans changement de comportement**, avant tout retrait (commit 1, § 11.1) : voir § 4.2. | Chaque commit passe seul les quatre contrôles. |
| C6 | La **capacité sur scénario** part en entier (calcul, squads, transverses, lissage de scénario, échanges xlsx, page Capacité). Les **champs** de l'extension Capacité (`taille`, `chargeJh`, `confiance`, `accompagnementPct`, `chargeTransverse` de l'initiative et du lot ; `parametresCaf`, `gabarits`, `equipesTransverses` du portefeuille) **restent dans les schémas** et dans les fichiers, sans écran ni calcul ; le masquage « aucune trace » (`masquerCapacite`) reste. | Q9 (par défaut) : « ses données restent dans les fichiers ». Les retirer des schémas `strictObject` rendrait illisibles des fichiers existants. V5. |
| C7 | Les seeds sont **régénérés en L3** pour ce que L3 retire (dossier `scenarios/`, `DEC-013`, partie roadmap de `CLI-2026-01`). L4 régénère ensuite pour la priorisation. | Sans cela, `DEC-013` (`type_decision: planification`, lien `elit`) ne se lit plus et les tests de seeds échouent (`adaptateurs/fichiers/tests/seeds.test.ts:44, 61-62`, `api/tests/seeds.test.ts:71`). Écart à l'EPIC (F08 en L4), V6. |
| C8 | Les entrées de menu Planification, Scénarios et Capacité (et le groupe `extension_capacite`, désormais vide) sortent **en L3**, avec leurs pages. L'entrée Priorisation reste jusqu'à L4. | Une entrée de menu vers une page supprimée serait un lien mort. Écart à l'EPIC (F08 en L4), V7 ; conforme au « menu après » de la maquette. |
| C9 | Restes du § 2.4 de L2 (`insightsRoadmap`, `insightsCorrespondances`, `matriceFlux`, `moisDansFenetre` de `domaine/src/roadmap.ts`, `losangesDePorte` de `domaine/src/validation.ts:339`) : **non retirés par le back de L2** (vérifié : `f88fd16` ne touche pas ces fichiers, aucun appelant). Si la clôture de L2 ne les a pas retirés, L3 les retire au commit 1 : `insightsRoadmap` dépend du type `Insight` de `domaine/src/planification.ts`, retiré ici. | Pas de code mort ; ordre des retraits. |

### 1.2 Ampleur

| Couche | Fichiers supprimés | Lignes supprimées (environ) | Fichiers modifiés |
| --- | --- | --- | --- |
| domaine (src) | 11 | 2 400 | 22 (dont 2 créés) |
| application (src) | 16 (dont 2 vidés puis supprimés) | 2 000 | 25 |
| api, adaptateurs, scripts | 1 prompt | 900 (routes, sorties, migration) | 12 |
| front (L3 front) | 38 (pages, composants, utils, 3 fichiers de textes) | 6 800 | 20 |
| tests | 24 fichiers entiers | 4 700 | ~45 adaptés |
| seeds | 11 scénarios + `DEC-013` | — | `CLI-2026-01`, comptes |

### 1.3 Corrections et compléments à la liste de l'EPIC et de F05, F06

1. `CLI-2026-01` est un snapshot de budget : **gardé** (§ 0.1).
2. Permissions retirées : pas seulement `permissions.ts:77-85, 91-94` (F05) et `87-90` (F06), mais aussi la capacité sur scénario (`:96-113` sauf `lireRoadmapVues`, `exporterRoadmap`) et ses échanges et lissage (`:178-185`) (§ 8.2).
3. Décisions : `decisions.ts:23, 52, 93, 98-99, 104-105, 125-132` et l'effet d'élection de `deciderAdr` (`application/src/commandes/decisions.ts:6-8, 267-282, 337-…`), pas seulement les lignes citées.
4. Les synchronisations de scénarios (`application/src/commandes/scenarios-sync.ts`) sont appelées par **sept commandes gardées** (budget, lots, campagne, lissage de campagne, `modifierObjet`, `rattacherInitiative`) : appels à retirer (§ 5.2).
5. Fonctions encore utilisées hors du périmètre retiré, à déplacer : § 4.2 (`trimestreDeDate`, `DUREE_PAR_DEFAUT`, `periodeEstimee`, `trimestresDepuis`, `textePourTableur`, `prochainIdFige`, `fenetreDe`, `anneeDeDepart`, `rangerBlocs`, `chevauchements`).
6. Usage d'assistant `rediger_lissage` et son prompt : retirés (§ 6, § 7.2).
7. Observabilité : préfixes et commandes de l'extension Capacité (`domaine/src/observabilite.ts:96-104, 115`) à réduire.
8. Seeds et menu : avancés en L3 (C7, C8).

---

## 2. Couches touchées

Légende : **S** supprimé, **M** modifié, **C** créé, **D** déplacé.

### 2.1 Domaine (`domaine/src/`)

| Fichier | | Ce qui change |
| --- | --- | --- |
| `objets/scenario.ts` | S | `Scenario`, `StatutScenario`, `CleLot`, `PlacementScenario`. |
| `scenarios.ts` (216 l.) | S | Après déplacement de `trimestreDeDate`, `DUREE_PAR_DEFAUT`, `periodeEstimee` (§ 4.2). |
| `compositions.ts` (120 l.) | S | `CmpId`, `Choix`, `SelectionPortefeuille`, `Composition`, `ETATS_ROADMAP`, `SourcePortefeuille`, `VuePortefeuille`, `Roadmap`, `etatRoadmap`, `composerRoadmap`. |
| `planification.ts` (184 l.) | S | Après déplacement vers `fenetre.ts` (§ 4.2) ; `insightsSimplifies`, `occupationParTrimestre`, `retardCumule`, `CODES_INSIGHT`, `Insight`, `trimestreDuJour`, `nombreDeLignes`, `finDe` partent. |
| `chaines-planification.ts` (172 l.) | S | Aucun appelant hors Planification. |
| `capacite-moteur.ts` (541 l.), `capacite-squads.ts` (242 l.), `capacite-roadmap.ts` (93 l.), `capacite-lissage.ts` (272 l.), `capacite-transverse.ts` (150 l.), `capacite-echanges.ts` (207 l.) | S | Après déplacement de `trimestresDepuis` et `textePourTableur`. |
| `fenetre.ts` | **C** | `NB_TRIMESTRES_FENETRE`, `Fenetre`, `fenetreDe`, `anneeDeDepart`, `BlocTemps`, `rangerBlocs`, `PaireAdherente`, `Chevauchement`, `chevauchements` (repris tels quels de `planification.ts`). Nom à valider (V8). |
| `tableur.ts` | **C** | `textePourTableur` (repris de `capacite-echanges.ts:206`), seul utilisateur gardé : `application/src/commandes/import-notation.ts:2, 84`. |
| `consolidation.ts` | M | Reçoit `trimestreDeDate` (de `scenarios.ts:97`) et `trimestresDepuis` (de `capacite-transverse.ts:149`). |
| `lots-dates.ts` | M | Reçoit `DUREE_PAR_DEFAUT` (de `scenarios.ts:23`) et `periodeEstimee` (de `scenarios.ts:201`, type d'entrée structurel au lieu de `InitiativeScenario`) ; `placementsDesInitiatives` (l. 109) **remplacée** par `placementsDeToutes` ; imports de `scenarios.ts` et `objets/scenario.ts` (l. 4, 6) retirés. |
| `cliches.ts` (222 l.) | M | Ne garde que le schéma `Cliche` réduit (§ 3.1) et la réexportation de `ClicheId` ; `PeriodeCliche`, `CleLotCliche`, `DependanceCliche`, `LotCliche`, `PortefeuilleCliche`, `InitiativeCliche`, `InitiativeAFiger`, `construireCliche`, `PlacementComparaison`, `LotGlisse`, `Comparaison`, `comparerCliche` partent. |
| `capacite.ts` | M | Retirés : `CLES_CAPACITE_SCENARIO` (l. 53) et la branche `scenario` de `masquerCapacite` (l. 236) ; `MoisAnnee`, `SquadScenario`, `indexMois`, `moisDe`, `finEffective` (l. 199-223) ; calculs `joursDeTaille`, `chargeJhDe`, `jhParPersonneTrimestre`, `devDeJh`, `parametresDuGabarit`, `effectifNominal`, `effectifEtendu`, `cafSquadJh` (l. 159-192). Gardés : schémas des champs, `CLES_CAPACITE_INITIATIVE`, `CLES_CAPACITE_LOT`, `ParametresCaf`, `GabaritSquad`, `EquipeTransverse`, `arrondi2`, `masquerCapacite`, `sansCapaciteVide` (C6). |
| `roadmap.ts` | M | Import de `planification.ts` (l. 3) → `fenetre.ts` ; restes L2 § 2.4 retirés (C9). |
| `validation.ts` | M | `losangesDePorte` retiré si L2 ne l'a pas fait (C9). |
| `graphe-dependances.ts` | M | Import `trimestreDeDate` (l. 8) depuis `consolidation.ts`. |
| `id.ts` | M | `ScnId` (l. 22-23, 51), `scenario` de `TYPES_OBJET` (l. 57), de `ObjetId` (l. 62), des tables l. 75 et l. 94 ; commentaire l. 56. |
| `objets/index.ts` | M | `Scenario` retiré de l'union `Objet` (l. 11, 27, 33, 46). |
| `objets/decision.ts` | M | `planification` retiré de `TypeDecision` (l. 14). |
| `decisions.ts` | M | `TOUS_TYPES_DECISION` (l. 23), `instanceParDefaut` (l. 52), `election_sans_effet` (l. 93), `ScenarioElection` et `ContexteAlertes.scenarios` (l. 98-99, 104-105), règle d'élection (l. 125-132). |
| `liens.ts`, `couples.ts`, `liens-gerables.ts` | M | Lien `elit` (`liens.ts:46-47`), couple `couples.ts:33`, entrée `scenario` et commentaire (`liens-gerables.ts:40-41`). |
| `cycles-de-vie.ts`, `modifiable.ts`, `statuts-directs.ts`, `coherence.ts` | M | Entrées `scenario` (`cycles-de-vie.ts:14, 31, 111-…`, `modifiable.ts:19, 45`, `statuts-directs.ts:21-22, 35`, `coherence.ts:7, 65`). |
| `export.ts` | M | `scenario: 'scenarios'` (l. 20), `composition` de `DOSSIER_EXPORT_DOCUMENTS` et `CATEGORIES_EXPORT` (l. 27-30), commentaire l. 77. |
| `observabilite.ts` | M | `COMMANDES_EXTENSION.capacite` réduit à rien (l. 102-105), préfixe `/capacitaire` retiré (l. 97 ; `/capacite` reste inoffensif, V9), `rediger_lissage` retiré de `USAGES_EXTENSION` (l. 115), exemple du commentaire l. 117. |
| `index.ts` | M | Exports l. 43-48, 56-58 (`cliches.ts` reste), 65-66 retirés ; `fenetre.ts`, `tableur.ts` ajoutés. |

### 2.2 Application (`application/src/`)

| Fichier | | Ce qui change |
| --- | --- | --- |
| `commandes/scenarios.ts`, `commandes/scenarios-sync.ts`, `commandes/compositions.ts` (après déplacement de `prochainIdFige`) | S | |
| `commandes/capacite.ts`, `commandes/capacite-echanges.ts`, `commandes/lissage.ts` | S | |
| `requetes/scenarios.ts`, `requetes/planification.ts`, `requetes/compositions.ts`, `requetes/cliches.ts` | S | |
| `requetes/capacitaire.ts`, `requetes/capacite.ts`, `requetes/capacite-contexte.ts`, `requetes/lissage.ts`, `requetes/lissage-contexte.ts`, `requetes/transverse.ts` | S | |
| `commandes/cliches.ts` | M | Garde `DepsCliches` (= `DepsPortefeuilles & { cliches? }`), `depotCliches`, `preparerCliche`, `figer` sans `selection` ni `composition`, `budget` requis ; reçoit `prochainIdFige` (préfixe `CLI` seul) ; `creerCliche`, `MOTIF_CLICHE_MAX`, `EntreeCreerCliche` partent (§ 5.3). |
| `commandes/cloture-campagne.ts` | M | Import de `prochainIdFige` (l. 15) depuis `./cliches.ts`. |
| `commandes/exercice.ts` | M | `DepsExercice` perd `compositions` (l. 21-22). |
| `commandes/decisions.ts` | M | Effet d'élection de `deciderAdr` retiré (l. 6-8, 267-282 et la boucle d'écriture des scénarios, l. 337-…). |
| `commandes/budget-initiative.ts`, `lots.ts`, `arbitrage-campagne.ts`, `lissage-campagne.ts`, `modifier-objet.ts`, `rattacher-initiative.ts` | M | Appels `synchroniserInitiative` / `synchroniserLots` / `synchroniserPortefeuille` retirés (`budget-initiative.ts:13, 256-257` — le paramètre `apres` de `modifierInitiative`, l. 56-61, part s'il n'a plus d'appelant ; `lots.ts:10, 65` ; `arbitrage-campagne.ts:11, 96` ; `lissage-campagne.ts:12, 157` ; `modifier-objet.ts:9, 116, 119` ; `rattacher-initiative.ts:6, 59, 61`) ; `modifier-objet.ts:25` (droit du porteur sur un scénario) retiré. |
| `commandes/qualifier-adherence.ts`, `commandes/priorisation.ts` | M | `Pick<DepsCompositions, 'portefeuilles' \| 'compositions'>` → `Pick<DepsPortefeuilles, 'portefeuilles'>` (l. 8, 17 ; l. 7, 13). Seul changement dans ces fichiers (la priorisation est L4). |
| `requetes/dependances.ts` | M | C3, C4 ; `SurchargePlacements` retiré ; `periodeEstimee` importée de `@cadre/domaine` (inchangé) ; commentaires « scénario » / « composition affichée » corrigés. |
| `requetes/adherences.ts` | M | `DepsCompositions` → `DepsPortefeuilles` ; options `selection` et `surcharge` retirées (l. 36-37, 86, 94, 99). |
| `requetes/validation.ts`, `lire-lots.ts`, `roadmap-vues.ts`, `exporter-roadmap.ts`, `matrice-adherences.ts`, `priorisation.ts` | M | Type `DepsCompositions` → `DepsPortefeuilles` (import seul). |
| `requetes/registre-decisions.ts` | M | Plus de lecture des scénarios ni de `scenarios` dans le contexte des alertes (l. 18, 32). |
| `requetes/lister.ts` | M | Entrée `scenario` (l. 20). |
| `chat/creation.ts` | M | Type `scenario` retiré (l. 13, 38, 77, 92, 103, 108, 133, 175). |
| `ports/assistant.ts` | M | `rediger_lissage` retiré de `USAGES_ASSISTANT` (l. 4). |
| `ports/depot-documents-figes.ts` | M | Commentaire (l. 16-17) : « Documents écrits une fois : les clichés (snapshots d'exercice) ». Interface inchangée. |
| `securite/permissions.ts` | M | § 8.2. |
| `composition.ts` | M | Imports l. 16-18, 24-27, 32-33, 59-63 ; `Composition` (l. 29) ; `compositions` de `DepsApplication` (l. 177) ; entrées l. 233-239, 300-310, 344-360 (sauf `lireRoadmapVues`, `exporterRoadmap`, `lireLotsInitiative` et voisins gardés). |
| `index.ts` | M | Exports l. 197-199, 208-209, 211, 217, 241-246 retirés (`commandes/cliches.ts`, l. 210, reste). |

### 2.3 API (`api/`)

| Fichier | | Ce qui change |
| --- | --- | --- |
| `src/routes.ts` | M | § 8.1 ; imports l. 19 (`CmpId`, `SelectionPortefeuille`, `ScnId`, `StatutScenario`, `SquadScenario`, `TailleMacro`, `ChargeJh`, `Confiance`, `AccompagnementPct`…) et l. 32 ; `selectionDeRequete` (l. 203-212). |
| `src/sorties.ts` | M | Sorties retirées : `SortieScenarios`, `SortieVueScenario` (l. 155-178), `SortieVuePlanification` (l. 179-…), `SortieRoadmap` (l. 218-…), `SortieCompositions`, `SortieComposition` (l. 235-236), `SortieCliche`, `ResumeClicheSortie`, `SortieCliches`, `SortieComparaison` (l. 239-250), `SortieParametresCapacite` à `SortieCapacitaireRoadmap` (l. 407-…, dont `SortieAnalyseImport`, `SortieApplicationImport`, `SortieExportCapacite`, `SortieVueLissage`, `SortiePlacementLisse`, `SortieDecisionLissage`, `SortieVueTransverse`, `SortieCapaciteScenario`, `SortieComparaisonCapacite`, `SortieCapacitaireSquads`) ; imports l. 3. `SortieLots` garde `taille`, `confiance` (l. 138). |
| `src/main.ts` | M | Dépôt `compositions` (l. 99) et import `Composition` (l. 15). |
| `scripts/generer-seeds.ts` | M | § 7.4. |
| `scripts/generer-metamodele.ts` | M | Nœud `scenario` (l. 31) ; régénérer `docs/metamodele/metamodele.svg` et `.png`. |

### 2.4 Adaptateurs

| Fichier | | Ce qui change |
| --- | --- | --- |
| `adaptateurs/fichiers/src/migration.ts` | M | `etapeScenariosReference` (l. 228-280), son entrée dans `ETAPES_MIGRATION` (l. 529) et le commentaire l. 528 ; imports `idScenarioReference`, `placementsSouhaites`, `InitiativeScenario`, `Scenario` (l. 5). |
| `adaptateurs/fichiers/src/chemins.ts` | M | `scenario: 'scenarios'` (l. 14). |
| `adaptateurs/fichiers/src/depot-documents-figes.ts` | M | `#dossier: 'cliches'` seul (l. 39, 42), commentaire l. 32. |
| `adaptateurs/fichiers/src/export-referentiel.ts` | M | Textes du `LISEZMOI.md` (l. 22-23, 34) : plus de `scenarios/` ni de `compositions/`. |
| `adaptateurs/assistant/prompts/fr/rediger_lissage.md` | S | |
| `adaptateurs/assistant/src/prompts.ts` | M | Import l. 16 et entrée l. 23. |
| `adaptateurs/sqlite`, `adaptateurs/xlsx`, `adaptateurs/rendu` | — | Aucun changement (vérifié : génériques sur `TYPES_OBJET`, aucune mention). |
| `services/rendu-python` | — | Aucun changement (L2 a retiré la capacité de l'export). |

### 2.5 MCP

Aucun fichier : le serveur MCP n'a aucun outil propre aux écrans retirés ; il perd le type `scenario` par `TYPES_OBJET` (vérifié : `mcp/src` ne cite ni `scenario`, ni `cliche`, ni `composition`).

### 2.6 Front (`front/`) — après la fusion du front de L2

| Fichier | | Ce qui change |
| --- | --- | --- |
| `pages/planification.vue` (607 l.), `pages/scenarios.vue`, `pages/capacite.vue` | S | R6 : 404 de l'application. |
| `components/scenarios/` (5 fichiers) | S | `PanneauScenario` était aussi monté par `pages/fiches/[id].vue:10, 192`. |
| `components/planification/` | S | Sauf `GrilleTemps.vue` → **D** `components/roadmap/GrilleTemps.vue` (utilisé par `PisteTrimestres.vue`, `RoadmapDependances.vue`, `fiches/OngletPlanning.vue`, comme prévu par L2 § 1.2). `InterrupteurVue.vue` de ce dossier part (`pages/initiatives.vue` utilise celui du socle). |
| `components/capacite/` (12 fichiers) | S | `CapaciteRoadmap.vue` n'est plus monté après L2. |
| `utils/scenarios.ts`, `utils/capacite.ts`, `utils/capacitaire.ts` | S | Vérifier qu'après L2 plus rien ne les importe (aujourd'hui : `utils/roadmap.ts:1` importe `EtatRoadmapApi` de `utils/scenarios`). |
| `utils/planification.ts` | S | Après déplacement vers **C** `utils/piste.ts` des aides gardées : `placeDansFenetre`, `cheminCoude`, `ecartEnTrimestres`, `SEUIL_GLISSEMENT`, `fractionAujourdhui`, `initialesMois`, `NiveauApi` (appelants : `fiches/OngletPlanning.vue:12`, `budget/roadmap/BlocCampagne.vue:7`, `GrilleTemps.vue:4`, `roadmap/RoadmapDependances.vue:5`, `utils/roadmap.ts:3`). Nom à valider (V8). |
| `utils/menu.ts` | M | Entrées `planification`, `scenarios`, `capacite` (l. 18, 24, 34), groupe `extension_capacite` (l. 7), `scenario` de `RUBRIQUE_PAR_TYPE` (l. 48). |
| `components/socle/AppMenu.vue` | M | Groupe `extension_capacite` (l. 26). |
| `pages/fiches/[id].vue` | M | Branche `PanneauScenario` (l. 10, 192-…). |
| `utils/fiches/configuration.ts`, `utils/fiches/onglets.ts`, `utils/edition.ts`, `utils/actions.ts`, `utils/ids.ts`, `utils/statuts.ts`, `composables/useI18nStatut.ts`, `composables/useRecherche.ts` | M | Type `scenario` (`configuration.ts:74-77`, `onglets.ts:46`, `edition.ts:64`, `actions.ts:123-124`, `ids.ts:16`, `statuts.ts:32`, `useI18nStatut.ts:4`, `useRecherche.ts:4`). |
| `utils/actions.ts`, `utils/listes.ts` | M | `planification` retiré des types de décision (`actions.ts:79`, `listes.ts:34`). |
| `locales/fr/scenarios.json`, `planification.json`, `capacite.json` | S | Sauf `planification.trimestre` (lu par `fiches/OngletPlanning.vue:220`) → **D** `planning.json`. Vérifier après L2 qu'aucune clé `capacite.` ni `planification.` n'est plus lue. |
| `locales/fr/navigation.json` | M | `planification`, `scenarios`, `capacite`, `extension_capacite`. |
| `locales/fr/fiche.json`, `statut.json` | M | Type `scenario` (`fiche.json:39, 55`, `statut.json:37`). |
| `locales/fr/choix.json`, `code.json` | M | `type_decision.planification` (`choix.json:94`, `code.json:74`). |
| `locales/fr/instances.json` | M | `election_sans_effet` (l. 13). |
| `locales/fr/erreur.json` | M | Codes émis seulement par les commandes retirées (`election_deja_proposee` l. 48, `placement_en_double` l. 49, et tout autre que `cles-i18n.test.ts` signale orphelin). |

### 2.7 Seeds, documentation

| Fichier | | Ce qui change |
| --- | --- | --- |
| `seeds/referentiel/scenarios/` (11 fichiers) | S | Par la régénération. |
| `seeds/referentiel/decisions/DEC-013.md` | S | Par la régénération (décision `planification`, lien `elit`). Les décisions passent de 17 à 16. |
| `seeds/referentiel/cliches/CLI-2026-01.md` | M | Régénéré : en-tête sans `composition` … `verdicts` (§ 3.1). |
| `docs/conventions/stockage.md` | M | l. 6 (`scenarios/`, `compositions/` retirés ; `cliches/` = snapshots d'exercice), l. 22 (`scenarios_reference` : « retirée par UX-E12-L3 »), l. 23 (`squads` sur le scénario), l. 28 (export sans `compositions/`), l. 33-34 (le cliché n'a plus de partie roadmap ; `budget` requis). |
| `docs/conventions/typage.md` | M | l. 5 (liste des types), l. 31 (`ClicheId`), l. 67 (couple `elit`), l. 100 (paragraphe composition de la roadmap) ; types de décision sans `planification`. |
| `docs/conventions/architecture.md` | — | Vérifié : aucune liste de ports ni de requêtes retirés à corriger (l'EPIC l'annonçait). |
| `docs/conventions/ia.md` | — | Vérifié : ne cite pas `rediger_lissage`. |
| `seeds/README.md` | — | Vérifié : ne cite ni scénario, ni `DEC-013`, ni cliché (L4 le réécrit). |
| `EPIC.md`, F05, F06 | M | Lien vers ce LLD ; correction « `CLI-2026-01` gardé » ; avancement ; cases cochées. |
| `docs/adr/ADR-PROJET-scenarios-compositions-et-cliches.md`, `ADR-PROJET-capacite.md`, `docs/spec-roadmap.md` | — | Non modifiés (pas d'ADR ; les ADR restent valables pour ce qu'ils décrivent ; la décision est dans l'EPIC). |

---

## 3. Types

### 3.1 `Cliche` (`domaine/src/cliches.ts`, modifié — changement de contrat)

```ts
import { z } from 'zod'
import { ClicheId } from './id.ts'
import { BudgetCliche, NatureCliche } from './budget-snapshots.ts'
import { Personne } from './objets/commun.ts'
import { DateIso, Instant } from './temps.ts'

export { ClicheId }

/** Snapshot d'un exercice budgétaire (UX-E04-F04, UX-E12-F06) : écrit une fois, jamais modifié. Une seule liste (D7). */
export const Cliche = z.strictObject({
  id: ClicheId,
  date: DateIso,
  auteur: Personne,
  motif: z.string().trim().min(1).max(500),
  horodatage: Instant.nullable().default(null),
  nature: NatureCliche.default('manuel'),
  officiel: z.boolean().default(false),
  restaure: ClicheId.nullable().default(null),
  budget: BudgetCliche,
}).superRefine((c, ctx) => {
  if (c.officiel && c.nature !== 'ouverture_exercice' && c.nature !== 'cloture_exercice') ctx.addIssue({ code: 'custom', path: ['officiel'], message: 'officiel_exige_ouverture' })
  if ((c.restaure !== null) !== (c.nature === 'avant_restauration')) ctx.addIssue({ code: 'custom', path: ['restaure'], message: 'restaure_exige_avant_restauration' })
})
export type Cliche = z.infer<typeof Cliche>
```

- Retirés : `composition`, `etat`, `simules`, `nonArbitres`, `portefeuilles`, `initiatives`, `verdicts` et la règle `budget_requis` (devenue structurelle).
- `ClicheLu` (`budget-snapshots.ts:103`) reste structurellement compatible (`budget: BudgetCliche | null`) : aucune modification (C2).
- `InitiativeSnapshot.rang` (`budget-snapshots.ts:28`) **reste** : c'est la priorisation, retirée en L4.
- Fichier d'avant (avec partie roadmap) : rejeté par le `strictObject` → `DepotDocumentsFigesFichiers` le traite comme aujourd'hui un fichier invalide. Aucun ne subsiste après régénération des seeds (aucune migration, D2).

### 3.2 Types d'objet, décisions, liens (domaine, modifiés — changement de contrat)

```ts
// domaine/src/id.ts
export const TYPES_OBJET = ['regle', 'enjeu', 'capacite', 'gap', 'application', 'initiative', 'decision', 'instance', 'nc', 'exercice', 'technologie', 'evaluation'] as const
export const ObjetId = z.union([IniId, DecisionId, RegId, GapId, EnjId, CapId, AppId, InstanceId, NcId, ExerciceId, TecId, EvaId])

// domaine/src/objets/decision.ts
export const TypeDecision = z.enum(['priorisation', 'arbitrage', 'derogation', 'porte', 'avis_architecture', 'adr', 'arbitrage_budgetaire'])

// domaine/src/decisions.ts
export const ALERTES_DECISION = ['aucune_seance_prevue', 'portefeuille_inconnu', 'porte_sans_effet', 'avis_sans_effet', 'derogation_sans_effet', 'priorisation_sans_effet'] as const
```

`Lien` perd la variante `elit` ; `COUPLES` perd `['decision', 'elit', 'scenario']`. `priorisation` et `priorise` restent (L4).

### 3.3 `domaine/src/export.ts` (modifié)

```ts
export const DOSSIER_EXPORT_DOCUMENTS = { cliche: 'cliches' } as const
export const CATEGORIES_EXPORT = [...TYPES_OBJET, 'cliche'] as const
```

### 3.4 Énumérations retirées sans remplacement

`StatutScenario`, `ETATS_ROADMAP` (`officielle`, `simulee`, `non_arbitree`), `ALERTES_SCENARIO`, `CODES_INSIGHT` de la Planification, `ETATS_VERDICT`, `CODES_ALERTE_CAPACITE`, `CODES_ALERTE_TRANSVERSE`, `NIVEAUX_OCCUPATION`, `FEUILLES_CAPACITE`, `FEUILLES_IMPORTABLES`, `COLONNES_*` des échanges xlsx. Aucun ID typé nouveau ; `ScnId` et `CmpId` disparaissent.

---

## 4. Règles de gestion (domaine)

### 4.1 Règles retirées

RG-SCN (placements, élection, archivage des concurrents, composition, état de la roadmap), RG-CAP (verdict « ça rentre », squads, transverses, lissage de scénario), RG-SNP « cliché de roadmap » (figer, comparer à la roadmap d'aujourd'hui), alerte `election_sans_effet`. **Aucune règle nouvelle.**

### 4.2 Fonctions déplacées (commit 1, sans changement de comportement ; tests déplacés avec elles)

| Fonction | De | Vers | Appelants gardés |
| --- | --- | --- | --- |
| `trimestreDeDate` | `scenarios.ts:97` | `consolidation.ts` | `graphe-dependances.ts:302`, `periodeEstimee` |
| `DUREE_PAR_DEFAUT` | `scenarios.ts:23` | `lots-dates.ts` | `lots-dates.ts:20, 30` |
| `periodeEstimee` | `scenarios.ts:201` | `lots-dates.ts`, entrée `Pick<InitiativeDatee, 'dureeTrimestres' \| 'lots'> & { readonly dateSouhaitee: string \| null }` | `application/src/requetes/dependances.ts:126` |
| `trimestresDepuis` | `capacite-transverse.ts:149` | `consolidation.ts` | `application/src/commandes/budget-initiative.ts:2, 139` |
| `textePourTableur` | `capacite-echanges.ts:206` | `tableur.ts` | `application/src/commandes/import-notation.ts:84` |
| `fenetreDe`, `anneeDeDepart`, `Fenetre`, `NB_TRIMESTRES_FENETRE` | `planification.ts:12-28` | `fenetre.ts` | `application/src/requetes/roadmap-vues.ts:127-128`, `roadmap.ts` |
| `BlocTemps`, `rangerBlocs` | `planification.ts:30-51` | `fenetre.ts` | `roadmap.ts:75` (`barresDeBande`) |
| `PaireAdherente`, `Chevauchement`, `chevauchements` | `planification.ts:91-112` | `fenetre.ts` | `application/src/requetes/roadmap-vues.ts:162` |
| `prochainIdFige` | `application/src/commandes/compositions.ts:9` | `application/src/commandes/cliches.ts` (préfixe `'CLI'` seul) | `cliches.ts`, `cloture-campagne.ts:15` |

### 4.3 Fonction remplacée (`domaine/src/lots-dates.ts`)

```ts
/**
 * Placements datés de toutes les initiatives, par ID de lot (ID d'initiative pour le lot implicite) : réunion des `placementsDeInitiative`.
 * Remplace `placementsDesInitiatives` (par portefeuille, forme `PlacementScenario`) : les dépendances lisent toutes les initiatives, avec ou sans portefeuille (C3).
 */
export const placementsDeToutes = (initiatives: readonly InitiativeDatee[]): Readonly<Record<string, Placement>>
```

Invariant : `placementsDeToutes(is)[k]` = `placementsDeInitiative(i)[k]` pour l'initiative `i` qui porte `k` ; les clés ne se chevauchent pas (un lot appartient à une seule initiative).

---

## 5. Use cases

### 5.1 Retirés (et leur droit)

| Use case | Fichier | Route |
| --- | --- | --- |
| `creerScenario`, `placerLot`, `retirerPlacement`, `changerStatutScenario`, `proposerElection` | `commandes/scenarios.ts` | `POST /commandes/…` (`routes.ts:189-196`) |
| `listerScenarios`, `lireScenario` | `requetes/scenarios.ts` | `GET /scenarios`, `GET /scenarios/:id` (l. 197-198) |
| `lirePlanification` | `requetes/planification.ts` | `GET /planification/:id` (l. 200) |
| `lireRoadmap`, `listerCompositions`, `enregistrerComposition` | `requetes/compositions.ts`, `commandes/compositions.ts` | `GET /roadmap` (l. 213), `GET /compositions` (l. 227), `POST /commandes/enregistrerComposition` (l. 228) |
| `creerCliche`, `listerCliches`, `lireCliche`, `comparerAvecCliche` | `commandes/cliches.ts`, `requetes/cliches.ts` | l. 231-234 |
| `lireParametresCapacite`, `lireCapacite`, `comparerCapacite` | `requetes/capacite.ts` | `GET /capacite/parametres` (l. 100), `POST /commandes/lireCapacite` (l. 106), `GET /capacite/:scenario` (l. 126), `GET /capacite/comparaison` (l. 201) |
| `definirChargeInitiative`, `definirChargeLot`, `ajouterSquadScenario`, `retirerSquadScenario`, `definirSurchargeTransverse`, `retirerSurchargeTransverse` | `commandes/capacite.ts` | l. 101-104, 113-114 |
| `lireTransverse` | `requetes/transverse.ts` | `GET /capacite/:scenario/transverse` (l. 110) |
| `lireCapacitaireSquads`, `lireCapacitaireRoadmap` | `requetes/capacitaire.ts` | `GET /capacite/:scenario/squads` (l. 112), `GET /capacitaire/roadmap` (l. 215) |
| `lireLissage`, `proposerPlacementLisse`, `proposerDecisionLissage` | `requetes/lissage.ts`, `commandes/lissage.ts` | l. 107-109 |
| `exporterCapacite`, `previsualiserImportCapacite`, `appliquerImportCapacite` | `commandes/capacite-echanges.ts` | l. 118-125 |

**Gardés, même nom** : `lireRoadmapVues`, `exporterRoadmap` (réécrits en L2), `lireRoadmapCapacitaire` (campagne), `proposerLissageCampagne`, `appliquerLissageCampagne`, tous les use cases de snapshot.

### 5.2 Modifiés (signature ou effet)

| Use case | Changement | Sortie, erreurs |
| --- | --- | --- |
| `deciderAdr` (`commandes/decisions.ts`) | Plus d'effet « élection » à l'acceptation d'une décision `planification` (type disparu). | Inchangées. |
| `lireAgenda`, `lireAlertesDecision` (`requetes/registre-decisions.ts`) | Plus de contexte `scenarios` ; plus d'alerte `election_sans_effet`. | `AlerteDecision` sans ce code. |
| `lireDependancesInitiative`, `lireDependancesNonTenues` (`requetes/dependances.ts`) | Entrée sans `selection` ; placements = `placementsDeToutes` (C3). | Inchangées ; une initiative sans portefeuille a désormais ses dépendances calculées (V4). |
| `lireAdherences` (`requetes/adherences.ts`) | Entrée sans `selection`. | Inchangées. |
| `definirDemarrage`, `modifierObjet`, `rattacherInitiative`, `ajouterLot`, `supprimerLot`, `arbitrerInitiatives`, `appliquerLissageCampagne` | Plus de synchronisation des scénarios sous le verrou. | Inchangées (moins d'écritures). |
| `modifierObjet` | Plus de droit spécial du porteur sur un scénario (`modifier-objet.ts:25`). | Un ID `SCN-…` → `id_invalide` / `objet_introuvable`. |
| `creerViaChat` (chat de création) | Le type `scenario` n'est plus proposé. | — |
| `listerObjets`, `rechercher`, `chercherReferences` | Le type `scenario` n'existe plus (`TYPES_OBJET`). | `type` inconnu → erreur de validation existante. |
| `redigerBrouillonDecision` | `typeDecision: 'planification'` refusé par le schéma. | `validation` existante. |
| `prendreSnapshot`, `acterSnapshot`, `creerExercice`, `ouvrirExerciceSuivant`, `cloturerCampagne`, `cloturerExercice` | Le cliché est construit sans partie roadmap (§ 5.3) ; rien d'autre ne change. | Inchangées ; `exporterReferentiel` : manifeste sans `composition`. |

Contrôles de rôle : inchangés pour tous les use cases gardés.

### 5.3 `preparerCliche` et `figer` (`application/src/commandes/cliches.ts`, modifiés)

```ts
export type DepsCliches = DepsPortefeuilles & { cliches?: DepotDocumentsFiges<Cliche> | undefined }
export type BudgetAFiger = { readonly nature: NatureCliche; readonly officiel: boolean; readonly restaure: ClicheId | null; readonly budget: BudgetCliche }
export type EntreeFiger = { readonly motif: string; readonly auteur: string; readonly budget: BudgetAFiger }

/** Construit et valide le snapshot sans rien écrire ; `CLI-AAAA-NN` = prochain ID libre (sous le verrou de l'appelant). */
export const preparerCliche = async (deps: DepsCliches, depot: DepotDocumentsFiges<Cliche>, entree: EntreeFiger): Promise<Result<Cliche, ErreurCommande>>
/** `preparerCliche` puis `depot.ajouter`. À appeler sous le verrou d'écriture. */
export const figer = async (deps: DepsCliches, depot: DepotDocumentsFiges<Cliche>, entree: EntreeFiger): Promise<Result<Cliche, ErreurCommande>>
```

Comportement : `{ id, date: horloge.aujourdhui(), auteur, motif, horodatage: horloge.maintenant(), nature, officiel, restaure, budget }` validé par `Cliche.safeParse` ; échec → `validation(<chemin>, 'valeur_invalide')` (inchangé). Plus aucune lecture de l'index (ni scénarios, ni initiatives) : un snapshot ne coûte plus le calcul d'une roadmap composée.

---

## 6. Ports

| Port | Changement |
| --- | --- |
| `Assistant` (`application/src/ports/assistant.ts:4`) | `USAGES_ASSISTANT` perd `rediger_lissage` (changement de contrat, n° 4). |
| `DepotDocumentsFiges<T>` (`application/src/ports/depot-documents-figes.ts`) | Interface **inchangée** ; ne sert plus que `Cliche` (commentaire mis à jour). |
| `LecteurClasseur`, `EcrivainClasseur` (`application/src/ports/import.ts`) | Inchangés (gardés pour la notation du parc). |
| `RenduDocuments` | Inchangé (L2 l'a déjà réduit). |
| Dépendances de composition | `DepsCompositions` supprimé (→ `DepsPortefeuilles`) ; `DepsApplication` perd `compositions` ; `DepsLissage`, `DepsEchangesCapacite` supprimés avec leurs fichiers. |

Aucun port nouveau.

---

## 7. Adaptateurs

### 7.1 Fichiers

- `chemins.ts` : plus de dossier `scenarios/`. Un dossier `scenarios/` ou `compositions/` resté dans un référentiel n'est plus ni lu, ni indexé, ni exporté (RG-RSC-05) : aucun code ne le supprime (aucune migration).
- `migration.ts` : `ETAPES_MIGRATION` sans `scenarios_reference`. Un journal de migration qui cite cette étape reste lisible (le code d'étape n'est pas une énumération fermée : vérifier dans `migration.test.ts` et retirer seulement les cas propres à l'étape).
- `depot-documents-figes.ts` : dossier `'cliches'` seul. Lecture d'un cliché d'avant (avec partie roadmap) : rejet comme tout fichier invalide, comportement d'erreur existant inchangé.
- `export-referentiel.ts` : `LISEZMOI.md` sans `scenarios/`, `compositions/` ; manifeste sans la catégorie `composition`.

### 7.2 Assistant

Suppression du prompt `prompts/fr/rediger_lissage.md` et de son entrée dans `src/prompts.ts` (l. 16, 23). Le test des prompts (un prompt par usage) suit.

### 7.3 SQLite, xlsx, rendu

Aucun changement. L'index se reconstruit (`reindexer`) sans le type `scenario`.

### 7.4 Générateur de seeds (`api/scripts/generer-seeds.ts`)

- Bloc des scénarios et `DEC-013` (l. 578-611) retiré ; `placementsSouhaites`, `construireCliche`, `calculerRoadmap` retirés des imports (l. 13 et suivants).
- Snapshot d'ouverture `CLI-2026-01` (l. 763-778) : `Cliche.parse({ id, date, auteur, motif, horodatage, nature: 'ouverture_exercice', officiel: true, restaure: null, budget: photographierBudget(…) })`, sans `calculerRoadmap`.
- `pnpm seeds:generer` régénère `seeds/referentiel/` (le script vide le dossier, l. 710) ; les comptes des tests de seeds suivent (`scenario` disparaît, `decision` 17 → 16).
- **Ne pas toucher** : `rang` des initiatives et `DEC-011` (L4).

---

## 8. API

### 8.1 Routes supprimées (aucune redirection : 404 de Fastify)

| Méthode | Route | `routes.ts` |
| --- | --- | --- |
| GET | `/capacite/parametres`, `/capacite/:scenario`, `/capacite/:scenario/lissage`, `/capacite/:scenario/transverse`, `/capacite/:scenario/squads`, `/capacite/comparaison` | 100, 126, 107, 110, 112, 201 |
| POST | `/commandes/definirChargeInitiative`, `definirChargeLot`, `ajouterSquadScenario`, `retirerSquadScenario`, `lireCapacite`, `proposerPlacementLisse`, `proposerDecisionLissage`, `definirSurchargeTransverse`, `retirerSurchargeTransverse`, `exporterCapacite`, `previsualiserImportCapacite`, `appliquerImportCapacite` | 101-109, 113-125 |
| POST | `/commandes/creerScenario`, `placerLot`, `retirerPlacement`, `changerStatutScenario`, `proposerElection` | 189-196 |
| GET | `/scenarios`, `/scenarios/:id`, `/planification/:id` | 197-200 |
| GET | `/roadmap`, `/capacitaire/roadmap`, `/compositions` ; POST `/commandes/enregistrerComposition` | 213, 215, 227, 228 |
| POST | `/commandes/creerCliche` ; GET `/cliches`, `/cliches/:id`, `/cliches/:id/comparaison` | 231-234 |

**Gardées** : `GET /roadmap/vues`, `POST /commandes/exporterRoadmap` (L2), `GET /budget/exercices/:id/roadmap-capacitaire`, toutes les routes `/budget/snapshots…` (`routes-budget.ts:110-113`). Aucune route nouvelle ; aucun schéma d'entrée ou de sortie gardé ne change, sauf le contenu de `ObjetId`/`TypeObjet` (plus de `scenario`) et de `TypeDecision` (plus de `planification`) dans les entrées qui les valident.

### 8.2 Droits retirés (`application/src/securite/permissions.ts`)

`creerScenario`, `placerLot`, `retirerPlacement`, `changerStatutScenario`, `proposerElection` (l. 76-81) ; `lireRoadmap`, `listerCompositions`, `enregistrerComposition` (l. 82-85) ; `creerCliche`, `listerCliches`, `lireCliche`, `comparerAvecCliche` (l. 86-90) ; `listerScenarios`, `lireScenario` (l. 91-92) ; `lirePlanification` (l. 93-94) ; `lireParametresCapacite`, `lireCapacite`, `comparerCapacite`, `definirChargeInitiative`, `definirChargeLot`, `ajouterSquadScenario`, `retirerSquadScenario`, `lireTransverse`, `lireCapacitaireSquads`, `lireCapacitaireRoadmap`, `definirSurchargeTransverse`, `retirerSurchargeTransverse` (l. 99-113) ; `exporterCapacite`, `previsualiserImportCapacite`, `appliquerImportCapacite`, `lireLissage`, `proposerPlacementLisse`, `proposerDecisionLissage` (l. 178-185). Commentaires des blocs retirés avec eux.

**Gardés** : `lireRoadmapVues`, `exporterRoadmap` (l. 95-98), `lireRoadmapCapacitaire` (campagne, l. 158), `proposerLissageCampagne`, `appliquerLissageCampagne`, `prendreSnapshot`, `acterSnapshot`, `listerSnapshots`, `comparerSnapshot`, `previsualiserActe`. **Ne pas toucher** les droits de priorisation (l. 58-68, L4).

CSRF : inchangé (les commandes retirées disparaissent avec leur route ; le mécanisme du BFF ne change pas).

---

## 9. Sécurité

| Point de `securite.md` | Application en L3 |
| --- | --- |
| Surface d'attaque | Diminue : 30 routes et 34 droits retirés, deux téléversements xlsx (`previsualiserImportCapacite`, `appliquerImportCapacite`, `bodyLimit` élevé) et un appel LLM (`proposerDecisionLissage`, limite stricte) disparaissent. |
| Entrées validées | Inchangé : les schémas gardés se resserrent (`TypeObjet`, `TypeDecision`, `ObjetId`). Un ID `SCN-…` ou `CMP-…` est refusé par validation, jamais une erreur 500. |
| Contrôle d'accès | Chaque use case gardé garde son `autoriser` ; `controle-acces.test.ts` vérifie que la matrice ne cite plus d'action retirée et que toute action restante a son use case. |
| Anciennes adresses | Front : 404 de l'application ; API : 404 de Fastify. Aucune redirection (R6), donc aucune redirection ouverte possible. |
| « Aucune trace » des extensions | L'extension Capacité reste : `masquerCapacite` garde le retrait des champs de l'initiative et du lot (`extensions-aucune-trace.test.ts` adapté, cas `scenario` retirés). |
| IA | Usage `rediger_lissage` retiré du port, du prompt et de l'observabilité : plus aucun appel LLM sur un scénario. |
| Fichiers | Écriture atomique et création exclusive des clichés inchangées ; un fichier d'avant non conforme est rejeté par le schéma (pas de lecture partielle). |
| Journal | Inchangé ; l'observabilité ne compte plus de commandes Capacité. |

---

## 10. Tests

### 10.1 Supprimés (fichiers entiers)

- Domaine : `domaine/tests/scenarios.test.ts`, `compositions.test.ts`, `planification.test.ts`, `chaines-planification.test.ts`, `capacite-moteur.test.ts`, `capacite-squads.test.ts`, `capacite-roadmap.test.ts`, `capacite-lissage.test.ts`, `capacite-transverse.test.ts`, `capacite-echanges.test.ts` (après déplacement des cas de `textePourTableur`, `trimestresDepuis`, `rangerBlocs`, `fenetreDe`, `anneeDeDepart`, `chevauchements`, `periodeEstimee`, `trimestreDeDate`).
- Application : `application/tests/scenarios.test.ts`, `compositions.test.ts`, `cliches.test.ts`, `planification.test.ts`, `capacite.test.ts`, `capacitaire.test.ts`, `capacite-echanges.test.ts`, `lissage.test.ts`, `transverse.test.ts`.
- API : `api/tests/scenarios.test.ts`, `planification.test.ts`, `capacite.test.ts`.
- Front (L3 front) : `front/tests/socle/scenarios.test.ts`, `planification.test.ts`, `capacite.test.ts`, `capacitaire.test.ts`.

### 10.2 Adaptés (cas retirés ou attendus changés)

- Domaine : `cliches.test.ts` (réécrit : schéma réduit, `budget` requis, `officiel`/`restaure`), `budget-snapshots.test.ts` (fabrique de cliché sans roadmap), `capacite.test.ts` (fonctions retirées), `couples.test.ts`, `decisions.test.ts` (plus de `planification`, plus d'`election_sans_effet`), `cycles-de-vie.test.ts`, `id.test.ts`, `export.test.ts`, `observabilite.test.ts` (l. 122 : route d'exemple), `lots-dates.test.ts` (`placementsDeToutes`, `periodeEstimee`, `DUREE_PAR_DEFAUT`), `graphe-dependances.test.ts`, `budget.test.ts`, `fixtures/exemples.ts`, tests de `roadmap.ts` et `validation.ts` (C9).
- Application : `controle-acces.test.ts`, `extensions-aucune-trace.test.ts`, `snapshots.test.ts`, `cloture-campagne.test.ts`, `exercice.test.ts`, `passage-exercice-atomicite.test.ts`, `historique-exercice.test.ts`, `dependances.test.ts`, `adherences.test.ts`, `registre-decisions.test.ts`, `decisions-seances.test.ts`, `chat.test.ts`, `importer-collecte.test.ts`, `exporter-referentiel.test.ts`, `sante.test.ts`, `roadmap-vues.test.ts`, `budget-initiative.test.ts` et `outils.ts` (dépôt `compositions` retiré, l. 80).
- API : `seeds.test.ts`, `historique-snapshots.test.ts`, `cloture-campagne.test.ts`, `budget.test.ts`, `observabilite.test.ts`, `validation.test.ts`, `roadmap-vues.test.ts`, `priorisation.test.ts` (fixtures seulement).
- Adaptateurs : `fichiers/tests/migration.test.ts` (étape retirée), `seeds.test.ts`, `depot-documents-figes.test.ts`, `export-referentiel.test.ts` ; `assistant/tests/assistant.test.ts` (prompts).
- Front (L3 front) : `utils.test.ts` (menu, l. 106, 126), `fiche.test.ts` (l. 37), `gardes-socle.test.ts` (exceptions des fichiers supprimés, l. 25-46), `decisions-instances.test.ts`, `snapshots.test.ts`, `capacites.test.ts`, `capacites-orphelines.test.ts`, `cles-i18n.test.ts` (garde des clés orphelines).

### 10.3 Nouveaux cas

| Couche | Cas |
| --- | --- |
| Domaine | `Cliche` : refuse un cliché sans `budget` ; refuse une clé de l'ancienne partie roadmap (`portefeuilles`) ; accepte le snapshot d'ouverture des seeds. |
| Domaine | `placementsDeToutes` : réunion de `placementsDeInitiative` ; initiative sans portefeuille comprise ; initiative à dater absente. |
| Domaine | `TypeDecision` refuse `planification` ; `Lien` refuse `elit` ; `TYPES_OBJET` ne contient pas `scenario`. |
| Use case (mémoire) | `chargerDependances` : une dépendance entre une initiative sans portefeuille et une autre est calculée (V4). |
| Use case (mémoire) | `prendreSnapshot` et `creerExercice` : le cliché écrit n'a que les champs du § 3.1 ; aucune lecture de scénario (index sans scénario). |
| Use case (mémoire) | `deciderAdr` sur une décision d'arbitrage : aucune écriture hors de la décision (non-régression de l'effet retiré). |
| Contrat d'adaptateur | `DepotDocumentsFigesFichiers` : un ancien cliché avec partie roadmap est rejeté sans exception. |
| API | Les routes du § 8.1 répondent 404 (un cas par famille : `/scenarios`, `/planification/:id`, `/cliches`, `/capacite/parametres`, `POST /commandes/creerCliche`). |
| Seeds | Régénération : aucun dossier `scenarios/`, 16 décisions, `CLI-2026-01` relu par `Cliche` et listé par `listerSnapshots`. |
| Front | `rubriquesVisibles` : plus de Planification, Scénarios, Capacité, ni de groupe `extension_capacite` ; `Priorisation` encore présente (L4). |

Playwright : aucun parcours nouveau (aucun écran) ; si une suite e2e cite `/planification`, `/scenarios` ou `/capacite`, retirer ces étapes (aucune trouvée dans le dépôt).

---

## 11. Découpage pour le parallélisme

Règle des branches : un seul agent écrit sur `lot/UX-E12-L3` à la fois ; « en parallèle » ne vaut que dans des worktrees séparés, fusionnés dans l'ordre. Le domaine et ses contrats se font **en séquence**. **Chaque commit passe seul `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise`** (et `pytest` s'il est touché : il ne l'est pas).

### 11.1 Agent `dev-back` (maintenant, seul sur la branche ; ne dépend pas du front de L2)

Le back ne touche **aucun fichier `front/`** : la suppression des routes ne casse pas le typecheck du front (il appelle l'API par chaînes). Entre le back et le front de L3, les anciennes pages appellent des routes absentes : c'est attendu sur la branche de lot.

**Commit 1 — déplacements sans changement de comportement** : `domaine/src/fenetre.ts`, `tableur.ts` (créés), `consolidation.ts`, `lots-dates.ts` (`DUREE_PAR_DEFAUT`, `periodeEstimee`), `roadmap.ts`, `graphe-dependances.ts`, `index.ts` ; `application/src/commandes/cliches.ts` (`prochainIdFige`), `cloture-campagne.ts`, `import-notation.ts`, `budget-initiative.ts`, `requetes/roadmap-vues.ts`, `requetes/dependances.ts` (imports) ; restes L2 § 2.4 (C9) ; tests déplacés. Les anciens emplacements réexportent provisoirement si nécessaire, retirés au commit concerné.

**Commit 2 — capacité sur scénario (F05, RG-RSC-03)** : domaine `capacite-moteur.ts`, `capacite-squads.ts`, `capacite-roadmap.ts`, `capacite-lissage.ts`, `capacite-transverse.ts`, `capacite-echanges.ts` (S), `capacite.ts`, `observabilite.ts`, `index.ts` (M) ; application `commandes/capacite.ts`, `capacite-echanges.ts`, `lissage.ts`, `requetes/capacite.ts`, `capacite-contexte.ts`, `capacitaire.ts`, `transverse.ts`, `lissage.ts`, `lissage-contexte.ts` (S), `ports/assistant.ts`, `permissions.ts`, `composition.ts`, `index.ts` (M) ; `adaptateurs/assistant` (prompt) ; `api/src/routes.ts`, `sorties.ts` ; tests § 10.

**Commit 3 — clichés de roadmap et compositions (F06 et compositions de F05)** : `domaine/src/cliches.ts` (contrat n° 1), `compositions.ts` (S), `export.ts`, `lots-dates.ts` (`placementsDeToutes`) ; application `commandes/cliches.ts`, `commandes/compositions.ts` (S), `requetes/cliches.ts` (S), `requetes/compositions.ts` (S), `DepsCompositions` → `DepsPortefeuilles` (15 fichiers, § 2.2), `requetes/dependances.ts`, `adherences.ts` (C3, C4), `commandes/exercice.ts`, `composition.ts`, `permissions.ts`, `index.ts` ; `api/src/main.ts`, `routes.ts`, `sorties.ts` ; adaptateurs `depot-documents-figes.ts`, `export-referentiel.ts` ; `api/scripts/generer-seeds.ts` (snapshot d'ouverture) **et régénération des seeds** (`CLI-2026-01`) ; tests.

**Commit 4 — scénarios, Planification, `elit` (F05)** : domaine `objets/scenario.ts`, `scenarios.ts`, `planification.ts`, `chaines-planification.ts` (S), `id.ts`, `objets/index.ts`, `objets/decision.ts`, `decisions.ts`, `liens.ts`, `couples.ts`, `liens-gerables.ts`, `cycles-de-vie.ts`, `modifiable.ts`, `statuts-directs.ts`, `coherence.ts`, `export.ts`, `lots-dates.ts`, `index.ts` (contrats n° 2, 3) ; application `commandes/scenarios.ts`, `scenarios-sync.ts`, `requetes/scenarios.ts`, `planification.ts` (S), `commandes/decisions.ts`, les six commandes synchronisées, `modifier-objet.ts`, `requetes/registre-decisions.ts`, `lister.ts`, `chat/creation.ts`, `permissions.ts`, `composition.ts`, `index.ts` ; `api/src/routes.ts`, `sorties.ts` ; adaptateurs `chemins.ts`, `migration.ts`, `export-referentiel.ts` ; `api/scripts/generer-seeds.ts`, `generer-metamodele.ts` **et régénération** des seeds (`scenarios/`, `DEC-013`) et du métamodèle ; tests.

Les commits 2, 3 et 4 touchent tous `permissions.ts`, `composition.ts`, `index.ts`, `routes.ts`, `sorties.ts` : **séquence obligatoire**, pas de worktrees parallèles pour le back.

### 11.2 Agent `dev-front` (après la fusion du front de L2 dans `lot/UX-E12-L3`)

**Dépend du front de L2** : `pages/roadmap.vue` réécrite (plus d'import de `utils/scenarios`, `utils/capacitaire`, `CapaciteRoadmap`, `InsightsPlanification`, `LegendeOrigines`, plus de `creerCliche`) ; `components/roadmap/RoadmapSimplifiee.vue`, `BarreComposition.vue`, `CorrespondancesRoadmap.vue` supprimés ; `RoadmapDependances.vue`, `fiches/OngletPlanning.vue`, `utils/roadmap.ts`, `locales/fr/roadmap.json` modifiés. L3 front déplace `GrilleTemps.vue` et les aides de `utils/planification.ts` utilisées par ces fichiers : **il doit partir de leur version L2**. Avant de commencer : `grep` des imports de `components/scenarios/`, `components/planification/`, `components/capacite/`, `utils/scenarios`, `utils/capacite`, `utils/capacitaire`, `utils/planification` ; tout appelant hors des fichiers supprimés est un reste de L2 à signaler.

Deux commits sur des fichiers disjoints (deux worktrees possibles, fusion dans l'ordre) :

- **Commit 5 — pages et menu** : `pages/planification.vue`, `scenarios.vue`, `capacite.vue`, `components/scenarios/`, `components/planification/`, `components/capacite/`, `utils/scenarios.ts`, `capacite.ts`, `capacitaire.ts`, `planification.ts` (S) ; `components/roadmap/GrilleTemps.vue` (D), `utils/piste.ts` (C) et leurs importeurs (`OngletPlanning.vue`, `BlocCampagne.vue`, `PisteTrimestres.vue`, `RoadmapDependances.vue`, `utils/roadmap.ts`) ; `utils/menu.ts`, `components/socle/AppMenu.vue` ; `locales/fr/scenarios.json`, `planification.json`, `capacite.json` (S), `planning.json`, `navigation.json`, `erreur.json` ; tests `scenarios`, `planification`, `capacite`, `capacitaire` (S), `utils.test.ts`, `gardes-socle.test.ts`.
- **Commit 6 — types d'objet et de décision** : `pages/fiches/[id].vue`, `utils/fiches/configuration.ts`, `utils/fiches/onglets.ts`, `utils/edition.ts`, `utils/actions.ts`, `utils/listes.ts`, `utils/ids.ts`, `utils/statuts.ts`, `composables/useI18nStatut.ts`, `composables/useRecherche.ts` ; `locales/fr/fiche.json`, `statut.json`, `choix.json`, `code.json`, `instances.json` ; tests `fiche.test.ts`, `decisions-instances.test.ts`. Dépend du commit 5 seulement pour `PanneauScenario.vue` : le commit 6 retire son import de `pages/fiches/[id].vue` ; si les deux sont faits en parallèle, le commit 5 laisse `components/scenarios/PanneauScenario.vue` en place et le commit 6 le supprime.

### 11.3 Clôture du lot (après 5 et 6)

**Commit 7 — documentation** : `docs/conventions/stockage.md`, `typage.md` (§ 2.7), `front-nuxt.md` (une ligne : menu sans Planification, Scénarios, Capacité ; anciennes adresses en 404) ; `EPIC.md` (lien de ce LLD, correction `CLI-2026-01`, avancement « L3 fait »), cases cochées de F05 et F06. Vérification finale des critères : `grep -rn "scenario\|placerLot\|elit" packages --include=*.ts` ne trouve plus que des mentions historiques (commentaires datés, `docs/adr/`), aucune exportée ; aucune trace de cliché de roadmap dans le front, l'API et le domaine.

---

## 12. À valider (réponse proposée par défaut)

| N° | Question | Réponse proposée |
| --- | --- | --- |
| V1 | `CLI-2026-01` est un snapshot de budget (ouverture 2027), pas un cliché de roadmap comme l'écrit l'EPIC. | **Gardé**, régénéré sans partie roadmap ; l'EPIC est corrigé au commit 7. |
| V2 | Renommer `Cliche` / `ClicheId` / `cliches/` / `CLI-` en « snapshot » ? | **Non** : même objet, aucune migration, ~40 fichiers budget sans gain. Le mot « cliché » ne désigne plus que le stockage d'un snapshot. |
| V3 | `estSnapshot`, `ClicheBudget`, erreur `snapshot_sans_budget` deviennent toujours vrais / jamais émis. | **Gardés en L3** (aucun code budget touché, tests de snapshots inchangés) ; nettoyage noté en une ligne dans l'EPIC, à faire plus tard. |
| V4 | Les dépendances d'une initiative **sans portefeuille** étaient ignorées (compositions par portefeuille) ; avec `placementsDeToutes` elles sont calculées. | **Oui, calculées** : c'est la règle de L1 (« dates lues sur l'initiative ») ; règle aussi V10 de L2. |
| V5 | Champs de l'extension Capacité (`taille`, `chargeJh`, `confiance`, `accompagnementPct`, `chargeTransverse`, `parametresCaf`, `gabarits`, `equipesTransverses`) : plus aucun écran ni calcul ne les lit ni ne les écrit. | **Gardés dans les schémas et les fichiers** (Q9), masqués sans l'extension ; l'onglet Lots continue d'afficher `taille` et `confiance` s'ils existent (`SortieLots`). Leur retrait éventuel est une idée notée en une ligne, hors epic. |
| V6 | Seeds : l'EPIC les régénère en L4 (F08). | **Régénérés aussi en L3** pour ce que L3 retire (sinon `DEC-013` ne se lit plus et les tests de seeds échouent) ; L4 régénère pour la priorisation. |
| V7 | Menu : l'EPIC retire les entrées en L4 (F08). | **Planification, Scénarios, Capacité et le groupe « Capacité » retirés en L3** avec leurs pages (pas de lien mort) ; Priorisation et l'ordre final en L4. |
| V8 | Noms des fichiers qui reçoivent les fonctions déplacées. | Domaine `fenetre.ts` (fenêtre de huit trimestres, rangement, chevauchements) et `tableur.ts` ; front `utils/piste.ts`. « planification » disparaît des noms de fichiers pour ne plus se confondre avec l'étape Planifier. |
| V9 | Observabilité : le préfixe `/capacite` n'a plus de route. | Retirer `/capacitaire` (plus de route) et garder la table `PREFIXES_ROUTES.capacite` vide ou réduite à `[]` ; aucune route Capacité ne reste hors `/budget`. |
| V10 | Type de décision `planification` (Q10, par défaut) | **Retiré** de `TypeDecision` (contrat n° 3), en L3 avec `elit`. `priorisation` reste jusqu'à L4. |
| V11 | Page Capacité (Q9, par défaut) | **Retirée**, avec la saisie des tailles et charges, des squads, des transverses et les échanges xlsx. La vue en ETP de Planifier et le Capacitaire de la Roadmap (L2) restent, avec et sans l'extension (critère F05). |
| V12 | Un `scenarios/` ou `compositions/` resté dans un référentiel local | Ignoré (ni lu, ni exporté), jamais supprimé par le code ; `pnpm seeds` repart de zéro. |
