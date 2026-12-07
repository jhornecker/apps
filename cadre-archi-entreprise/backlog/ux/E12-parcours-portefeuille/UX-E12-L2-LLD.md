# UX-E12-L2 · Conception détaillée : Roadmap en lecture seule et onglet Lots (F03, F04)

**Epic** : [UX-E12](EPIC.md) · **Features** : [F03](UX-E12-F03-roadmap-en-lecture-seule.md), [F04](UX-E12-F04-onglet-lots-de-la-fiche.md)
**Branche** : `lot/UX-E12-L2`, depuis la branche d'épique après la fusion de L1 ([`UX-E12-L1-LLD.md`](UX-E12-L1-LLD.md)).
**Maquette** : `docs/maquettes/parcours-portefeuille/index.html`, écrans 2, 3, 3b, 3c et 5 (Roadmap) et 4 (onglet Lots), validée le 7 décembre 2026. Les encadrés « Ce qui change » ne sont pas à reproduire.
**Pas d'ADR**, **aucune migration**, aucun champ stocké nouveau : L2 ne fait que lire le contrat posé par L1 (`demarrage`, `equipe`, `lots-dates.ts`, source `initiatives`).
Ce LLD remplace le « LLD court `docs/lld/UX-E12-F03.md` » prévu par l'EPIC (un seul LLD pour le lot, comme L1) ; le lien du tableau de lotissement de `EPIC.md` est à corriger au dernier commit.

Chemins relatifs à `packages/` sauf mention contraire. Tous les chemins cités ont été vérifiés dans le code du lot.

> **Changements de contrat (à faire en séquence, back avant front)**
> 1. **Port `RenduDocuments`** : le type `DonneesRoadmap` (`application/src/ports/rendu-documents.ts`) est **remplacé** (vision simple seulement) et `DonneesCapaciteRoadmap` est retiré ; le modèle Python `DemandeRoadmap` (`services/rendu-python/rendu/modeles.py`) suit.
> 2. **Requête `lireRoadmapVues`** et route `GET /roadmap/vues` : entrée et sortie **remplacées** (nouvelle sortie zod `LectureRoadmap`). `exporterRoadmap` : entrée remplacée.
> 3. **`LotVue`** (sortie de `lireLotsInitiative`, `GET /objets/:id/lots`) gagne `suiteDe` (additif).
> 4. **Domaine** : nouveau fichier `domaine/src/roadmap-lecture.ts`, nouvelle fonction `precedentsDesLots` dans `lots-dates.ts` (additifs).

---

## 1. Objectif

Remplacer la Roadmap composée par scénarios par une **photo en lecture seule** du travail fait en amont (campagne et fiches) : quatre vues (Simple, Détaillée, Dépendances, Capacitaire), initiatives par portefeuille avec Budget et par priorité sans, liste « À dater », export pptx de la vision simple. Permettre de **dater les lots dans la fiche** (onglet Lots : trimestre ou « à la suite », équipe facultative suggérée, alerte non bloquante), et corriger l'onglet Planning qui enchaînait les lots sans lire leur date.

Features : [UX-E12-F03](UX-E12-F03-roadmap-en-lecture-seule.md), [UX-E12-F04](UX-E12-F04-onglet-lots-de-la-fiche.md).

### 1.1 Décisions de conception

| N° | Décision | Pourquoi |
| --- | --- | --- |
| C1 | **`lireRoadmapVues` est réécrite sur place** (même nom, même permission `TOUS`, même route `GET /roadmap/vues`), sur les **dates des initiatives** seules (`placementsDeInitiative`), sans composition, sans sélection, sans scénario. | Le seul consommateur est `pages/roadmap.vue`, refaite ici ; garder le nom évite un use case mort à retirer plus tard et ne touche pas aux compositions (L3). |
| C2 | **Barre d'une initiative** (Simple) = `demarrage` sur `dureeTrimestres ?? 1` (`dureeReference`). Les lots ne changent pas la barre ; ils ont leurs propres lignes en Détaillée. | Critère F03 « même date dans la grille de la campagne et sur la Roadmap » : la grille lit `debutEffectif` et `dureeReference` (`domaine/src/budget-montants.ts:223, 229`). Conforme à la maquette (INI-004 : T3 2027 sur 4 trimestres malgré un lot au T2). |
| C3 | **« À dater »** = initiative non abandonnée **sans `demarrage`**, même si un de ses lots est daté. Elle n'a aucune ligne sur la piste ; elle est listée sous la piste avec sa date souhaitée. | Point connu : une initiative sans démarrage n'a aucun placement en source `initiatives` et disparaissait sans marquage (RG-RMP-09, Q2). |
| C4 | **Avec Budget**, la Roadmap est celle d'un **exercice** : fenêtre = horizon de huit trimestres de l'exercice (`trimestresDeLHorizon`, comme Planifier), situation de chaque initiative (`retenue`, `projetee`, `non_retenue`) calculée par les règles de campagne existantes. Exercice par défaut = celui de `campagneParDefaut`. | RG-RMP-07 ; maquette « Roadmap · exercice 2027 » ; même fenêtre que les ETP de Planifier affichés dans le Capacitaire. |
| C5 | **Capacitaire** : la lecture de la Roadmap n'envoie **aucun ETP** ; elle annonce seulement `capacitaire.etp = { exercice, campagne }` (campagne annuelle de l'exercice si elle existe), que le front passe tel quel à `GET /budget/exercices/:id/roadmap-capacitaire` (lecture existante, `lireRoadmapCapacitaire`). Le tableau « lots par équipe » est calculé par la lecture de la Roadmap. | R8, Q17 : « sans nouveau calcul », même lecture que `CampagneCapacitaire.vue:32`. |
| C6 | **Dépendances, par lot** (V4, porteur) : la vue métro suit la maquette (`docs/maquettes/parcours-portefeuille/index.html`, écran Dépendances) : un **point par lot** placé à son trimestre effectif sur la ligne de son portefeuille, les dépendances entre lots en flèches, le tableau « Lot / Dépend de / Nature / État » dessous. Le bloc `metro` porte tout (points avec leur rang dans le trimestre, liens résolus) : le front ne calcule ni placement ni résolution. Lecture seule ; « Proposer un arbitrage », la matrice des flux, les nœuds d'adhérence et les initiatives masquées quittent la page. | RG-RMP-05, RG-RMP-01 (aucun geste d'écriture). |
| C7 | **Export pptx** : vision simple seulement, mêmes lignes que l'écran ; les diapositives Dépendances et Capacitaire et leurs faits sont retirés du port et du service. | R4. Effet de bord utile : `exporter-roadmap.ts` ne dépend plus de `requetes/capacitaire.ts` (retiré en L3). |
| C8 | Filtres (origine, maturité, priorité), insights (bandeau et lecture), losanges de porte et pastille d'état (`officielle`, `simulee`, `non_arbitree`) **quittent la Roadmap** : absents de la maquette validée. Les fonctions du domaine qui ne servaient qu'à eux sont retirées avec leurs tests (§ 2.4). | Fidélité à la maquette ; pas de code mort laissé par la réécriture. Voir « À valider » V3. |
| C9 | Onglet Lots : le **trimestre effectif**, le lot précédent d'un lot « à la suite » (`suiteDe`) et l'alerte viennent du serveur ; le front n'affiche que ce qu'il reçoit. L'onglet Planning lit la `periode` servie au repos ; seul l'aperçu pendant un tirage reste calculé côté client (§ 6.4). | `front-nuxt.md` : pas de logique métier dans le front ; point connu sur `utils/planning-initiative.ts`. |

### 1.2 Ce que L2 laisse en place (retiré en L3, L4)

L2 ne retire **que** ce que sa propre réécriture rend mort (composants de l'ancienne page Roadmap, faits d'export retirés, helpers de domaine propres à l'ancienne Roadmap, § 2.4 et § 6). Il laisse en place et compilant :

| Laissé en place | Où | Retiré par |
| --- | --- | --- |
| Compositions et `lireRoadmap` (`GET /roadmap`), `enregistrerComposition`, `listerCompositions` ; `composerRoadmap`, `etatRoadmap`, `Choix`, `SourcePortefeuille` | `application/src/requetes/compositions.ts`, `commandes/compositions.ts`, `domaine/src/compositions.ts` ; écran `components/scenarios/CompositionRoadmap.vue` | L3 (F05) |
| `chargerDependances` passe toujours par `calculerRoadmap` (source par défaut `initiatives`) : la nouvelle Roadmap l'appelle **sans sélection** | `application/src/requetes/dependances.ts:28` | L3 (à rebrancher sur `placementsDesInitiatives` en retirant les compositions) |
| Capacité sur scénario : `lireCapacitaireRoadmap`, `calculerCapacitaireRoadmap`, `GET /capacitaire/roadmap` ; `components/capacite/CapaciteRoadmap.vue`, `utils/capacitaire.ts` (plus importés par la Roadmap après L2) | `application/src/requetes/capacitaire.ts:102-111`, `api/src/routes.ts:215` | L3 (F05) |
| Clichés de roadmap (`creerCliche`, `listerCliches`, `lireCliche`, `comparerAvecCliche`, routes `/cliches…`) : seul le geste « Figer » quitte la page | `application/src/commandes/cliches.ts`, `requetes/cliches.ts`, `api/src/routes.ts:229-232` | L3 (F06) |
| Composants de la Planification réutilisés par l'ancienne Roadmap (`components/planification/InsightsPlanification.vue`, `LegendeOrigines.vue`, `GrilleTemps.vue`) | `front/components/planification/` | L3 (F05) ; `GrilleTemps.vue` reste utilisé par `RoadmapDependances.vue`, à déplacer dans `components/roadmap/` en L3 |
| `DUREE_PAR_DEFAUT` importé de `scenarios.ts` par `lots-dates.ts` ; `fenetreDe`, `anneeDeDepart`, `rangerBlocs`, `Fenetre` de `domaine/src/planification.ts` utilisés par la nouvelle Roadmap | `domaine/src/lots-dates.ts:4`, `domaine/src/planification.ts` | L3 doit les garder ou les déplacer avant de retirer ces fichiers |
| `rang`, `priorise`, classement des P1 ; `PRIORITES` du front (`utils/priorisation.ts`) que la Roadmap sans Budget lit pour l'ordre et les libellés | `domaine/src/priorisation.ts`, `front/utils/priorisation.ts` | L4 (F07) : garder `Priorite`, `PRIORITES` ; la Roadmap ne lit jamais `rang` |
| Fonctions du domaine devenues sans appelant front après le retrait des insights et de la matrice des flux : `barresDeBande`, `niveauxNonTenus`, `noeudsRoadmap`, `adherencesParInitiative`, `ETATS_CORRESPONDANCE` (`domaine/src/`) ; le front de L2 n'en retire que le code mort (textes d'insights, clés i18n `roadmap.insight.*`, `roadmap.composition.*`, `roadmap.etat.*`) | `domaine/src/roadmap.ts` | L3 |
| Menu et adresses (`/planification`, `/priorisation`, `/scenarios`, `/capacite`) | `front/utils/menu.ts` | L4 (F08) |

---

## 2. Domaine

### 2.1 `domaine/src/lots-dates.ts` (modifié)

```ts
/**
 * RG-OLO-03 : pour chaque lot non abandonné **non daté** et placé, le lot qui le précède dans la liste (non abandonné) ; `null` s'il est
 * le premier (il suit le démarrage de l'initiative). Les lots datés, abandonnés ou « à dater » n'ont pas d'entrée. Même parcours que
 * `placementsDeInitiative` (une seule définition de « à la suite »).
 */
export const precedentsDesLots = (i: InitiativeDatee): Readonly<Partial<Record<LotIniId, LotIniId | null>>>
```

Aucune autre fonction de L1 ne change.

### 2.2 `domaine/src/roadmap-lecture.ts` (créé, < 200 lignes, fonctions pures)

Types structurels (ce module n'importe pas `Initiative` en entier, comme `lots-dates.ts`) :

```ts
type IniRoadmap = InitiativeDatee & { readonly titre: string; readonly portefeuille: string | null; readonly priorite: Priorite; readonly dateSouhaitee: DateSouhaitee | null; readonly lots: readonly (LotDate & { readonly titre: string; readonly equipe: string | null })[] }

/** RG-RMP-03 (C2) : barre de l'initiative ; `null` sans démarrage (« à dater »). */
export const barreInitiative = (i: IniRoadmap): { readonly debut: Trimestre; readonly duree: number; readonly fin: Trimestre } | null

/** RG-RMP-04 : lots placés, dans l'ordre de la liste, avec trimestre effectif, « à la suite », lot précédent et alerte (placementsDeInitiative, precedentsDesLots, lotsAvantDemarrage). Abandonnés exclus. */
export const lotsDeLaRoadmap = (i: IniRoadmap): readonly LotLu[]   // LotLu = { lot, titre, statut, equipe, debut, duree, fin, aLaSuite, suiteDe, avantDemarrage }

/** RG-RMP-09 (C3) : non abandonnées sans démarrage, triées par ID. */
export const initiativesADater = <T extends IniRoadmap>(initiatives: readonly T[]): readonly T[]

/** RG-RMP-08 : bandes P1 → P3 (seulement les non vides), puis par démarrage croissant, puis par ID. */
export const rangerParPriorite = <T extends { readonly priorite: Priorite; readonly debut: Trimestre; readonly initiative: string }>(lignes: readonly T[]): readonly { readonly code: Priorite; readonly lignes: readonly T[] }[]

/** RG-RMP-07 : bandes dans l'ordre des codes donnés, puis les codes inconnus (tri), puis « sans portefeuille » (`code: null`) ; dans une bande, par démarrage puis par ID. */
export const rangerParPortefeuille = <T extends { readonly portefeuille: string | null; readonly debut: Trimestre; readonly initiative: string }>(lignes: readonly T[], ordre: readonly string[]): readonly { readonly code: string | null; readonly lignes: readonly T[] }[]

/** RG-RMP-06 : nombre de lots (explicites, non abandonnés) dont la période couvre chaque trimestre, par équipe ; une ligne par équipe saisie (graphie de `equipesSuggerees`, casse et accents ignorés), triée, puis `equipe: null` (« sans équipe ») en dernier ; une équipe sans aucun lot dans la fenêtre n'a pas de ligne. */
export const lotsParEquipe = (lots: readonly Pick<LotLu, 'equipe' | 'debut' | 'duree'>[], trimestres: readonly Trimestre[]): readonly { readonly equipe: string | null; readonly trimestres: readonly number[] }[]

/** RG-RMP-07 : situation dans l'exercice (extension Budget) : retenue (`estRetenueSurExercice`), sinon projetée (`estProjetee` des montants), sinon non retenue. */
export const situationDansExercice = (i: Pick<Initiative, 'campagneRetenue'>, m: Pick<MontantsInitiative, 'dansLaCampagne' | 'statutBudget'>, exercice: ExerciceId): SituationRoadmap
```

Énumération (code neutre) : `export const SITUATIONS_ROADMAP = ['retenue', 'projetee', 'non_retenue'] as const` ; `SituationRoadmap = z.enum(SITUATIONS_ROADMAP)`.

Dédoublonnage des équipes de `lotsParEquipe` : réutiliser la normalisation de `equipesSuggerees` (extraire `normaliserEquipe` dans `lots-dates.ts`, exportée, sans changer son comportement).

### 2.3 Invariants

- Rien n'est stocké ni écrit ; aucune règle ne bloque. L'alerte `lot_avant_demarrage` reste une lecture (`ALERTES_LOT`, L1).
- Une même initiative a la même barre partout (Simple, Détaillée, export) : `barreInitiative` est la seule source.
- `lotsParEquipe` ne compte que des lots, jamais une charge (R8).

### 2.4 Retraits du domaine dus à la réécriture (C8)

Retirés (V3 confirmé par le porteur) : `insightsRoadmap`, `insightsCorrespondances`, `matriceFlux`, `moisDansFenetre` (`domaine/src/roadmap.ts`), `losangesDePorte` (`domaine/src/validation.ts`), leurs types (`CelluleFlux`, `MatriceFlux`, `EntreeInsightsRoadmap`, `LosangePorte`), leurs tests, et les codes d'insight qui ne servaient qu'à eux (`roadmap_*`, `correspondances`, `correspondances_non_tenues`, `noeuds`, `noeud`, `flux_tenu`, `flux_centre` dans `CODES_INSIGHT` ; `p1_demarrees` et `p1_non_placees` restent, ils relèvent de la Planification, L3). Les libellés du service Python sont retirés avec les diapositives Dépendances et Capacitaire. **Gardées** : `chevauchements`, `teinteDeRang`, `initiativeDeLot`, `maturiteChiffrage`, `resteADecouper`, `margeDependance`. **Orphelines depuis V4 par lot, non retirées (à confirmer)** : `barresDeBande`, `correspondances` (avec `Correspondance`, `InfoInitiative`, `ETATS_CORRESPONDANCE`), `niveauxNonTenus`, `noeudsRoadmap`, `adherencesParInitiative` : plus aucun appelant hors de leurs tests.

---

## 3. Types

### 3.1 Sortie de la Roadmap (`application/src/requetes/roadmap-vues.ts`, schémas zod, type = `z.infer`)

```ts
export const LotRoadmap = z.object({
  lot: LotIniId, titre: z.string(), statut: StatutLot, equipe: z.string().nullable(),
  debut: Trimestre, duree: z.number().int().min(1), fin: Trimestre, horsFenetre: z.boolean(),
  aLaSuite: z.boolean(), suiteDe: LotIniId.nullable(), avantDemarrage: z.boolean(),
})
export const LigneRoadmap = z.object({
  initiative: IniId, titre: z.string(), portefeuille: z.string().nullable(), priorite: Priorite,
  /** Rang du portefeuille (teinte), `teinteDeRang` : ordre de l'exercice avec Budget, du paramétrage sans. */
  teinte: z.number().int().min(0),
  debut: Trimestre, duree: z.number().int().min(1), fin: Trimestre, horsFenetre: z.boolean(),
  situation: SituationRoadmap.nullable(),           // nulle sans Budget (aucune trace)
  dependances: z.object({ nombre: z.number().int().min(1), niveau: NiveauAlerte }).nullable(), // badge : non tenues et non classées
  lots: z.array(LotRoadmap),                          // vide sans lot explicite
})
export const BandeRoadmap = z.object({ genre: z.enum(['portefeuille', 'priorite']), code: z.string().nullable(), lignes: z.array(LigneRoadmap) })
export const ADaterRoadmap = z.object({
  initiative: IniId, titre: z.string(), portefeuille: z.string().nullable(), priorite: Priorite, dateSouhaitee: DateSouhaitee.nullable(),
  situation: SituationRoadmap.nullable(),
})
export const LectureRoadmap = z.object({
  fenetre: z.object({ annee: z.number().int(), trimestres: z.array(Trimestre).length(8), annees: z.array(z.number().int()) }), // `annees` vide avec Budget
  budget: z.object({
    exercice: ExerciceId, annee: z.number().int(),
    exercices: z.array(z.object({ id: ExerciceId, annee: z.number().int(), statut: z.string() })),
    nonRetenues: z.boolean(),          // case cochée (écho de l'entrée)
    nonRetenuesMasquees: z.number().int().min(0),
  }).nullable(),                       // nul sans Budget ou sans exercice
  bandes: z.array(BandeRoadmap),
  aDater: z.array(ADaterRoadmap),
  metro: z.object({                    // V4 : un point par lot
    bandes: z.array(z.object({ portefeuille: z.string().nullable(), noeuds: z.array(NoeudMetroVue) })),  // ordre des portefeuilles de la page ; « sans portefeuille » en dernier
    liens: z.array(LienMetro),
  }),
  capacitaire: z.object({
    etp: z.object({ exercice: ExerciceId, campagne: CampagneId.nullable() }).nullable(), // nul sans Budget ou sans Capacité
    equipes: z.array(z.object({ equipe: z.string().nullable(), trimestres: z.array(z.number().int().min(0)).length(8) })),
  }),
}) satisfies z.ZodType
```

`NoeudMetroVue` = `{ noeud, initiative, lot: LotIniId.nullable(), titre, equipe, debut, duree, fin, horsFenetre, avantDemarrage, rang, nonTenu: NiveauAlerte.nullable() }` : `noeud` est l'ID du lot, ou de l'initiative sans lot (`lot: null`) ; `rang` (0, 1, 2…) est l'ordre d'arrivée parmi les points du même portefeuille au même trimestre (le front en tire le décalage vertical, comme la maquette) ; `nonTenu` est la pire alerte non classée des dépendances où ce point attend.
`LienMetro` = `{ id, attend, attendTitre, fournit: string.nullable(), cible, cibleTitre, nature, criticite, etat, niveau, classee, ecartTrimestres, dateTenable }` : `attend` dépend de `fournit` (flèche de `fournit` vers `attend`, comme la maquette) ; `fournit` nul quand la cible n'a pas de point (orpheline, décision, initiative non datée, hors périmètre) : le lien reste dans le tableau, sans flèche. `etat` est l'état du domaine (`tenue`, `non_tenue`, `en_retard`, `orpheline`…), `classee` : une dérogation acceptée l'a classée.
Les anciens types TS écrits à la main de ce fichier (`BarreRoadmap`, `BandeRoadmap`, `VueRoadmapAgregee`, `LosangeRoadmap`) sont **supprimés** : une seule source, les schémas ci-dessus. `api/src/sorties.ts` : `SortieVueRoadmap = LectureRoadmap` (réexport, plus de schéma recopié).

### 3.2 Entrées

```ts
const EntreeRoadmapVues = z.strictObject({
  exercice: ExerciceId.optional(),                        // Budget : défaut = règle de `campagneParDefaut` ; ignoré sans Budget
  annee: z.number().int().min(2000).max(2100).optional(), // sans Budget : défaut `anneeDeDepart` ; ignorée avec Budget
  nonRetenues: z.boolean().optional(),                    // Budget : défaut faux
})
```

`exporterRoadmap` prend **la même entrée** (plus de `vues`, de `selection`, de `composition`, de filtres).

### 3.3 Onglet Lots

`LotVue` (`application/src/requetes/lire-lots.ts`) gagne :

```ts
/** RG-OLO-03 : lot précédent d'un lot « à la suite » (`null` : premier, il suit le démarrage de l'initiative) ; absent (`undefined` → `null` en sortie) pour un lot daté ou à dater. */
readonly suiteDe: LotIniId | null
```

`api/src/sorties.ts` (`SortieLotsInitiative`) suit. Le front (`utils/lots.ts`) ajoute à `LotInitApi` les champs déjà servis par L1 mais non typés : `demarrage`, `equipe`, `suiteDe` ; à `LotsInitiativeApi` : `equipes`.

### 3.4 Port de rendu (`application/src/ports/rendu-documents.ts`)

```ts
/** Faits de l'export pptx de la Roadmap (UX-E12-F03, R4) : vision simple seulement, les lignes de l'écran. Codes neutres, le service traduit. */
export type DonneesRoadmap = {
  readonly photographie: { readonly date: string }
  readonly exercice: number | null                     // « Roadmap · exercice 2027 » ; nul sans Budget : « Roadmap »
  readonly fenetre: { readonly trimestres: readonly string[] }
  readonly bandes: readonly {
    readonly genre: 'portefeuille' | 'priorite'
    readonly code: string | null
    readonly libelle: string | null                    // libellé du portefeuille (paramétrage) ; nul : le service compose (« Priorité 1 », « Sans portefeuille »)
    readonly lignes: readonly {
      readonly initiative: string; readonly titre: string; readonly teinte: number
      readonly debut: string; readonly duree: number
      readonly situation: 'retenue' | 'projetee' | 'non_retenue' | null
      readonly dependancesNonTenues: number
    }[]
  }[]
  readonly aDater: readonly { readonly initiative: string; readonly titre: string; readonly portefeuille: string | null; readonly dateSouhaitee: string | null }[]
}
```

`DonneesCapaciteRoadmap` est supprimé. La signature de `roadmap(donnees)` ne change pas ; son commentaire devient « Roadmap, vision simple : une diapositive paysage ».

---

## 4. Règles de gestion (domaine)

| RG | Règle | Fonction pure |
| --- | --- | --- |
| RG-RMP-03 | Une barre par initiative datée, de `demarrage` sur `dureeTrimestres ?? 1` | `barreInitiative` |
| RG-RMP-04 | Lots à leur trimestre effectif ; « à la suite » et lot précédent ; alerte avant démarrage | `lotsDeLaRoadmap` (← `placementsDeInitiative`, `precedentsDesLots`, `lotsAvantDemarrage`) |
| RG-RMP-06 | Lots par équipe et par trimestre, sans charge | `lotsParEquipe` |
| RG-RMP-07 | Avec Budget : retenues et projetées de l'exercice, non retenues sur demande | `situationDansExercice`, `rangerParPortefeuille` |
| RG-RMP-08 | Sans Budget : par priorité puis démarrage | `rangerParPriorite` |
| RG-RMP-09 | « À dater » : sans démarrage | `initiativesADater` |
| RG-OLO-03 | Lot « à la suite de L1 » | `precedentsDesLots` |
| RG-OLO-04 | Lot avant le démarrage : alerte, jamais de refus | `lotsAvantDemarrage` (L1, inchangée) |

Badge de dépendance (RG-RMP-03) : nombre et pire niveau des dépendances dont l'initiative (ou un de ses lots) est la **source**, avec une alerte non classée par une dérogation (`pireNiveauDependances`, `domaine/src/graphe-dependances.ts:392`, déjà utilisée par `lire-lots.ts`). Toutes les dépendances comptent, pas seulement celles entre portefeuilles.

---

## 5. Use cases

### 5.1 `lireRoadmapVues` (requête, réécrite) — `application/src/requetes/roadmap-vues.ts`

- **Entrée** : `EntreeRoadmapVues` (§ 3.2). **Sortie** : `Result<LectureRoadmap, ErreurCommande>`.
- **Rôle** : `autoriser(deps, 'lireRoadmapVues')`, `TOUS` (inchangé). Lecture seule.
- **Ports** : `Index` (initiatives, exercices, décisions via `chargerAdherences`), `LecteurParametragePortefeuilles` (ordre et teintes sans Budget), `Horloge` (`anneeDeDepart`, dépendances). Deps : `DepsCompositions` (inchangé, pour `chargerAdherences`).
- **Déroulé** (`calculerVuesRoadmap(deps, entree)` sans contrôle d'accès, réutilisé par l'export) :
  1. Valider l'entrée (`validation`, `valeur_invalide`).
  2. Initiatives : `tousVisibles(deps, 'initiative')`, abandonnées exclues.
  3. **Avec Budget** (`budgetActif`) : exercices `tousVisibles(deps, 'exercice')` ; exercice demandé (`objet_introuvable` s'il n'existe pas) ou par défaut (`exerciceParDefaut`, extraite de `listerExercices`, § 5.4). Fenêtre = `trimestresDeLHorizon(contexteMontants(exercice, null).trimestres[0])`. Pour chaque initiative : `montantsInitiative(i, contexteMontants(exercice, i.portefeuille))`, puis `situationDansExercice`. Périmètre : `retenue` et `projetee`, plus `non_retenue` si `nonRetenues` ; `nonRetenuesMasquees` compte les autres (datées ou à dater). Bandes `rangerParPortefeuille` dans l'ordre des portefeuilles de l'exercice (`exercice.portefeuilles`), teinte `teinteDeRang` sur ce même ordre (comme la campagne). Sans exercice : comme sans Budget (V5).
  4. **Sans Budget** : `annee` ou `anneeDeDepart(débuts, aujourdhui)`, fenêtre `fenetreDe(annee).trimestres`, `annees` comme aujourd'hui ; toutes les initiatives non abandonnées ; bandes `rangerParPriorite` ; teinte sur l'ordre du paramétrage ; `situation: null`, `budget: null`, aucune clé Budget lue ni rendue.
  5. Lignes : `barreInitiative` (sinon → « À dater ») et `lotsDeLaRoadmap` ; `horsFenetre` comme `barresDeBande` (fin avant la fenêtre ou début après) ; une ligne hors fenêtre reste rendue (le front l'indique), un lot hors fenêtre aussi.
  6. Dépendances : `chargerAdherences(deps)` **sans sélection** pour les initiatives ; puis `dependancesSurPlacements` (extrait de `chargerDependances`) sur les **dates des initiatives et des lots** (`placementsDeInitiative` de chaque initiative : mêmes dates que les barres et les points du métro). Badge par initiative (§ 4) et liens du métro lus sur ce seul calcul. Points : `noeudsMetro` des initiatives datées du périmètre (une initiative « à dater » n'a aucun point, comme elle n'a aucune barre), `rangsDansLeTrimestre`, `nonTenu` par point. Liens : toute dépendance dont la source a un point (`noeudDeSource`), `fournit` = la cible résolue (RG-DEP-02) si elle a un point.
  7. Capacitaire : `equipes = lotsParEquipe(lots des lignes du périmètre, fenêtre)` ; `etp` = `{ exercice, campagne: campagneDe(exercice, 'annuelle') ? idCampagne(exercice.id, 'annuelle') : null }` si Budget **et** Capacité actives et un exercice choisi, sinon `null`.
- **Erreurs métier** : `validation` (entrée), `objet_introuvable` (exercice inconnu), refus de rôle (impossible : `TOUS`). Aucune autre ; un exercice clos se lit.

### 5.2 `exporterRoadmap` (commande sans écriture, réécrite) — `application/src/requetes/exporter-roadmap.ts`

- **Entrée** : `EntreeRoadmapVues`. **Sortie** : `Result<{ nom: string; contenu: Uint8Array }, ErreurCommande>` (inchangée).
- **Rôle** : `exporterRoadmap`, `TOUS` (inchangé). **Ports** : ceux de 5.1 + `RenduDocuments`.
- `calculerVuesRoadmap` puis `donneesRoadmap(lecture, date, libelles)` (fonction pure, testée) : les **mêmes bandes et lignes que l'écran**, lots exclus, `aDater` repris, libellé du portefeuille depuis le paramétrage (code tel quel s'il est inconnu). Plus de `vues`, plus de `donneesCapaciteRoadmap`, plus d'import de `capacitaire.ts`, plus de `PARAMS_PORTEFEUILLE` ni d'insights. `VUES_EXPORTABLES` est supprimé.
- **Erreurs** : celles de 5.1 ; `ErreurRendu` du port (inchangé).

### 5.3 `lireLotsInitiative` (requête, modifiée) — `application/src/requetes/lire-lots.ts`

Ajoute `suiteDe: precedentsDesLots(objet)[l.id] ?? null` à chaque `LotVue`. Rien d'autre : `periode`, `demarrage`, `equipe`, `equipes`, `alertes` (dont `lot_avant_demarrage`) et `modifiable` sont déjà servis par L1.

### 5.4 `listerExercices` (requête, refactorisée sans changement de comportement) — `application/src/requetes/exercice.ts`

La règle de l'exercice par défaut (`exercice.ts:34`) est extraite en `export const exerciceParDefaut = (exercices: readonly Exercice[]): Exercice | undefined` (même module) et réutilisée par 5.1. Sortie inchangée.

### 5.5 Commandes utilisées par l'onglet Lots (inchangées)

`definirDemarrage` (`{ id, demarrage }`, `ARCHITECTE_PORTEUR`, refus `etat_incompatible` sur exercice clos avec Budget), `ajouterLot` et `modifierLot` (champs partiels `demarrage`, `equipe`, `dureeTrimestres` ; `ARCHITECTE_PORTEUR` et rôle sur l'initiative ; équipe de 61 caractères → `validation`). Aucune commande nouvelle.

---

## 6. Front

### 6.1 Page Roadmap — `front/pages/roadmap.vue` (réécrite, < 250 lignes)

- Lit `GET roadmap/vues` avec `exercice`, `annee`, `nonRetenues` de l'URL ; écrit `?vue=` (`simple | detaillee | dependances | capacitaire`), `?exercice=`, `?annee=`, `?nonRetenues=1` dans l'URL (`replaceState`). Une vue inconnue → `simple`. Dernier appel gagnant.
- Aucune écriture : pas de `useSession().aRole`, pas de `figer`, pas de `comparer`, pas de `choisir`. Le seul appel `POST` est `commandes/exporterRoadmap` (export, n'écrit rien).
- Composants (`front/components/roadmap/`) :

| Fichier | Créé / modifié | Rôle |
| --- | --- | --- |
| `EnteteRoadmap.vue` | créé | Titre (« Roadmap · exercice 2027 » ou « Roadmap »), pastille « Lecture seule », `InterrupteurChoix` des quatre vues, sélecteur d'exercice (Budget, `budget.exercices`) ou d'année (`fenetre.annees`), case « Afficher les non retenues » (Budget ; compte `nonRetenuesMasquees`), lien « Exporter : PowerPoint (vision simple) », lien « Modifier dans la campagne → » (`/arbitrage?exercice=…`, seulement si `budget` non nul). |
| `RoadmapLignes.vue` | créé | Vues Simple et Détaillée sur `PisteTrimestres` : en-tête de bande (point teinté + libellé du portefeuille, ou pastille de priorité), une rangée par initiative (`IdLink` avec titre → fiche), barre pleine (`retenue`), hachurée (`projetee`, `MotifHachure`), grisée (`non_retenue`), badge de dépendance (`Infobulle`) ; prop `detail` : rangées de lots en dessous (équipe dans la barre, bordure pointillée « à la suite », contour d'alerte et ⚠ avant démarrage, `Infobulle` « Avant le démarrage de l'initiative »). |
| `LegendeRoadmap.vue` | créé | Légendes des écrans 2 et 3 (portefeuilles, retenue / projetée, badge ; lot daté / à la suite / avant démarrage). |
| `ADaterRoadmap.vue` | créé | Carte « À dater » : pastilles « ID · titre · portefeuille · souhaitée T1 2028 / sans date souhaitée ». État vide : la carte n'est pas affichée. |
| `TableauRoadmap.vue` | créé | Tableau équivalent (`details`, `Tableau`) des vues Simple et Détaillée : initiative, portefeuille ou priorité, début, fin, situation, lots. |
| `RoadmapDependances.vue` | réécrit | Prend `metro` et `trimestres` ; SVG de la maquette : une ligne par portefeuille, un point par `noeud` (x = trimestre de `debut`, décalage vertical d'après `rang`, contour rouge si `avantDemarrage` ou `nonTenu`), une flèche par lien avec `fournit` (pleine grise si `etat` = `tenue`, rouge pointillée sinon) ; tableau « Lot / Dépend de / Nature / État » sous le métro. Aucun calcul de date ni de résolution. |
| `DependancesRoadmapTableau.vue` | créé (remplace `CorrespondancesRoadmap.vue`) | Tableau des correspondances dans un `details` (fournit, attend, nature, état), **sans** « Proposer un arbitrage » ni matrice des flux. |
| `RoadmapCapacitaire.vue` | créé | Si `capacitaire.etp` : `CampagneCapacitaire` (`components/budget/roadmap/`) avec la nouvelle prop `lectureSeule` (§ 6.2), sur `etp.exercice` et `etp.campagne` ; dessous `LotsParEquipe.vue`. Sinon `LotsParEquipe.vue` seul. |
| `LotsParEquipe.vue` | créé | `Tableau` équipe × trimestre (« Sans équipe » en dernier, en discret ; zéro rendu « · »). |
| `RoadmapSimplifiee.vue`, `BarreComposition.vue`, `CorrespondancesRoadmap.vue` | **supprimés** | Remplacés ci-dessus ; plus aucun appelant (vérifié). |
| `PisteTrimestres.vue` | inchangé | Partagé avec `CampagneSimplifiee.vue`. |

- `front/utils/roadmap.ts` (modifié) : types de la sortie (`LectureRoadmapApi`, `LigneRoadmapApi`, `LotRoadmapApi`, `MetroRoadmapApi`…), `VUES_ROADMAP = ['simple', 'detaillee', 'dependances', 'capacitaire']` (le Capacitaire est **toujours** offert : sans Capacité il ne montre que le tableau, RG-RMP-06), `estVueRoadmap` ; géométrie et teintes gardées ; `MATURITES`, et tout ce qui ne servait qu'aux filtres et aux insights, retirés.
- 390 px : la piste défile dans son conteneur (`.defile`), la page ne défile jamais horizontalement.

### 6.2 `components/budget/roadmap/CampagneCapacitaire.vue` (modifié, additif)

Prop `lectureSeule?: boolean` (défaut faux) : masque `LissageCampagne` et rend les infobulles non ouvrables (pas d'`ouvrir`). Sans la prop, rendu et comportement inchangés dans Planifier.

### 6.3 Onglet Lots — `front/components/fiches/`

| Fichier | Créé / modifié | Rôle |
| --- | --- | --- |
| `OngletLots.vue` | modifié, **ramené sous 250 lignes** (298 aujourd'hui) | Ajoute `DemarrageLots` en tête et `FriseLots` sous la liste ; la carte de consolidation passe dans `ConsolidationLots.vue`, les deux dialogues (livrables, alertes) dans `PopupsLots.vue`. |
| `DemarrageLots.vue` | créé | RG-OLO-01 : « Démarrage de l'initiative » (sélecteur : « À dater » et trimestres proposés) appelant `commandes/definirDemarrage` `{ id, demarrage }`, puis relecture ; rappel « Même date que dans la campagne. La décaler décale aussi les lots datés. » ; « + Lot » (le `BoutonPlus` actuel y migre). Hors `modifiable` : texte seul. |
| `DatesLot.vue` | créé | RG-OLO-02 à 04, inséré dans `CarteLot.vue` : Trimestre (sélecteur « À la suite du précédent » + trimestres) → `modifierLot { lot, demarrage }` ; Durée (sélecteur sur place, V6) ; Équipe (`input` `list=` vers un `datalist` des `equipes` du serveur, `maxlength` 60, envoi `modifierLot { lot, equipe }` au changement validé : Entrée ou perte du focus, rien si inchangé) ; aide grise « À la suite de INI-004-L1 : T3 2027 » (ou « Au démarrage de l'initiative : … » si `suiteDe` est nul) ; pastille d'alerte « Avant le démarrage de l'initiative » et phrase d'aide (trimestre du lot, démarrage de l'initiative, « Vous pouvez enregistrer »). Hors `modifiable` : valeurs en texte. |
| `CarteLot.vue` | modifié | Monte `DatesLot` ; reste sous 250 lignes. |
| `FormulaireLot.vue` | modifié, **ramené sous 250 lignes** (291) | Ajoute Trimestre et Équipe à la création et à la modification (mêmes champs que `DatesLot`, via un sous-composant partagé `ChampsDatesLot.vue`) ; la partie dépendances passe dans `DependancesFormulaireLot.vue`. |
| `ChampsDatesLot.vue` | créé | Les deux champs (sélecteur de trimestre, saisie d'équipe + `datalist`), sans envoi : `v-model`. Partagé par `DatesLot` et `FormulaireLot`. |
| `FriseLots.vue` | créé | RG-OLO-05 : frise compacte sur `PisteTrimestres` (lots à leur `periode`, mêmes classes que la Détaillée) et liste équivalente masquée visuellement ; lots sans `periode` : mention « à dater ». |

- `front/utils/lots.ts` (modifié) : types § 3.3 ; `trimestresProposes(demarrage, lots, aujourdhui)` : liste de présentation (de l'année qui précède le démarrage, ou l'année du jour, à deux ans après, plus toute date déjà saisie hors de cette plage), sans règle de gestion.
- Les textes vont dans `locales/fr/lots.json` (`lots.dates.*`) ; `lots.alerte.lot_avant_demarrage` existe déjà.

### 6.4 Onglet Planning — `front/utils/planning-initiative.ts` et `components/fiches/OngletPlanning.vue` (modifiés)

Point connu : `sequenceLots` (`planning-initiative.ts:59`) met les lots bout à bout sans lire `demarrage`, et `departPlanning` repart du trimestre du jour pour une initiative à dater.

- **Au repos** (aucun tirage en cours) : les lots sont dessinés à leur `periode` servie ; un lot sans `periode` est marqué « à dater » et n'a pas de barre ; l'enveloppe est celle de la consolidation servie (`consolidation.periode`).
- **Pendant un tirage** (décalage de la barre de l'initiative, redimensionnement d'un lot) : `apercuPlacements(lots, depart, decalage, durees)` remplace `sequenceLots` et reproduit, pour l'aperçu seulement, la règle de `placementsDeInitiative` et de `decalerDemarrage` (lot daté à sa date, décalé sauf s'il est livré ; lot non daté à la suite ; abandonné ignoré). Au relâcher, la commande part et la relecture du serveur fait foi. Les cas de test sont **les mêmes** que ceux de `domaine/tests/lots-dates.test.ts` (tests miroirs, V7).
- `sequenceLots` et `departPlanning` sont supprimés (plus d'appelant) ; leurs tests aussi.

### 6.5 Textes, thèmes

- `locales/fr/roadmap.json` : clés de la nouvelle page (`roadmap.lecture_seule`, `roadmap.vue.{simple,detaillee,dependances,capacitaire}`, `roadmap.exercice`, `roadmap.non_retenues`, `roadmap.exporter_simple`, `roadmap.modifier_campagne`, `roadmap.a_dater.*`, `roadmap.situation.*`, `roadmap.lot.*`, `roadmap.capacitaire.*`, `roadmap.priorite.{p1,p2,p3}`, `roadmap.sans_portefeuille`) ; clés des filtres, insights, composition, cliché et flux retirées (le test `cles-i18n.test.ts` le vérifie).
- Variables de thème : réutiliser `--portefeuille-N`, `--graphe-hachure` et `--couleur-ko` ; si une variable nouvelle est nécessaire (lot « à la suite », barre non retenue), la définir dans les **quatre thèmes** (garde de parité existante) et vérifier le contraste dans `contraste-grille.test.ts`.

---

## 7. Adaptateurs

### 7.1 Rendu (`adaptateurs/rendu/src/index.ts`, méthode `roadmap`)

Envoie la nouvelle forme en `snake_case` : `photographie`, `exercice`, `fenetre`, `bandes[] { genre, code, libelle, lignes[] { initiative, titre, teinte, debut, duree, situation, dependances_non_tenues } }`, `a_dater[] { initiative, titre, portefeuille, date_souhaitee }`. Bornes avant envoi : 100 bandes, 300 lignes par bande, 200 « à dater », titres coupés (`TITRE_MAX`). Plus de `composition`, `filtres`, `origines`, `vues`, `correspondances`, `flux`, `insights_*`, `capacite`. Erreurs techniques inchangées (`ErreurRendu`).

### 7.2 Service Python (`services/rendu-python/rendu/`)

- `modeles.py` : `DemandeRoadmap` remplacé (`extra="forbid"` comme aujourd'hui) : `photographie`, `exercice: int | None` (2000–2100), `fenetre.trimestres` (1 à 8), `bandes` (`genre: Literal["portefeuille","priorite"]`, `code`, `libelle`, `lignes` avec `situation: Literal["retenue","projetee","non_retenue"] | None`, `dependances_non_tenues: int ≥ 0`, `teinte: int 0..6`), `a_dater` (200 au plus). Supprimés : `CompositionRoadmap`, `FiltresRoadmap`, `LosangeRoadmap`, `CorrespondanceRoadmap`, `CelluleFlux`, `InsightRoadmap`, `InsightsRoadmap`, tous les `Capa*`, `CapaciteRoadmap`, le validateur `_capacite_si_vue`.
- `roadmap.py` (636 lignes) : une seule diapositive `_simple` : titre « Roadmap · exercice 2027 » ou « Roadmap », date de la photographie, grille des trimestres, bandes (libellé ; « Priorité 1 » ou « Sans portefeuille » composés par `libelles/fr.py`), une barre par ligne nommée `barre-<ID>` (pleine ; `projetee` hachurée ; `non_retenue` claire), pastille du nombre de dépendances non tenues, bloc « À dater » en pied, légende. `_dependances`, `_capacitaire`, `_tableaux`, `_correspondance`, `phrase` et les aides devenues orphelines sont supprimés ; fichier sous 300 lignes.
- `libelles/fr.py` : clés `etat_roadmap`, `insight_roadmap`, capacité retirées ; ajout `titre_roadmap`, `titre_roadmap_exercice`, `priorite`, `sans_portefeuille`, `a_dater`, `souhaitee`, `sans_date_souhaitee`, légende retenue / projetée / non retenue.
- `app.py` : route `/rendu/roadmap` inchangée.

### 7.3 Fichiers, SQLite

Aucun changement : rien n'est écrit, aucune clé nouvelle.

---

## 8. API

| Route | Méthode | Entrée (zod) | Sortie | Rôle | CSRF |
| --- | --- | --- | --- | --- | --- |
| `/roadmap/vues` | GET | `{ exercice: optionnel(ExerciceId), annee: optionnel(z.coerce.number().int().min(2000).max(2100)), nonRetenues: optionnel(z.enum(['1','0']).transform(v => v === '1')) }` (remplace `selection`, `composition`, `origine`, `maturite`, `priorite`) | `SortieVueRoadmap` = `LectureRoadmap` | tous (use case) | non (lecture) |
| `/commandes/exporterRoadmap` | POST | `strict({ exercice: optionnel(ExerciceId), annee: optionnel(int 2000..2100), nonRetenues: optionnel(z.boolean()) })` ; `bodyLimit` 4 Kio | `SortieExportRoadmap` (inchangée : `nom`, `type`, `contenuBase64`) | tous (use case) | oui (jeton anti-CSRF du BFF, comme aujourd'hui) |
| `/objets/:id/lots` | GET | inchangée | `SortieLotsInitiative` + `suiteDe` | tous | non |
| `/budget/exercices/:id/roadmap-capacitaire` | GET | inchangée | inchangée | tous ; Budget et Capacité exigées (inchangé) | non |
| `definirDemarrage`, `ajouterLot`, `modifierLot` | POST | inchangées (L1) | inchangées | `ARCHITECTE_PORTEUR` | oui |

Fichiers : `api/src/routes.ts:216-225` (deux routes), `api/src/sorties.ts:210-252` (`SortieVueRoadmap` remplacée par le réexport), `api/src/sorties.ts:132` (`SortieLotsInitiative`). Rien dans `routes-budget.ts`.

---

## 9. Sécurité

- **Contrôle d'accès dans le use case** : `lireRoadmapVues`, `exporterRoadmap`, `lireLotsInitiative` gardent `autoriser` en tête ; aucun contrôle de rôle dans la page Roadmap (elle n'a rien à masquer). L'onglet Lots n'affiche les champs modifiables que si le serveur annonce `modifiable` ; `definirDemarrage` et `modifierLot` revalident rôle, initiative et exercice clos.
- **Entrées validées par zod** dans la route et dans le use case (`strictObject`) ; `exercice` par son motif d'ID ; aucun chemin construit depuis une saisie.
- **Extension inactive, aucune trace** : sans Budget, `budget`, `situation` et `capacitaire.etp` sont nuls, aucune clé Budget n'est lue dans la réponse ni envoyée au service de rendu ; sans Capacité, `etp` est nul et le front n'appelle pas `roadmap-capacitaire` (qui le refuserait, `extension_inactive`). Test dédié (§ 10).
- **Visibilité** : initiatives et exercices lus par `tousVisibles`. Les équipes du tableau sont des noms d'équipe déjà visibles dans les lots (comme `equipesSuggerees`, L1).
- **Export** : faits seulement, aucune IA, rien d'écrit ; bornes de taille côté adaptateur et côté service (pydantic) ; le service reste sur le réseau interne. `Content-Disposition` inchangé (le BFF télécharge depuis le base64).
- **Front** : aucun `v-html` ; titres et équipes en texte ; la saisie d'équipe est bornée à 60 caractères côté client, le serveur reste l'autorité ; aucun `style` en ligne (CSP) : positions par classes (`debut-N`, `duree-N`) ou CSSOM, comme `PisteTrimestres`.
- **CSRF** : écritures inchangées (`definirDemarrage`, `ajouterLot`, `modifierLot`) et `exporterRoadmap` (POST) passent par le jeton du BFF.

---

## 10. Tests

| Couche | Fichier | Cas |
| --- | --- | --- |
| Domaine | `domaine/tests/roadmap-lecture.test.ts` (créé) | Barre = démarrage + durée (lots hors barre sans effet) ; pas de barre sans démarrage ; lots : daté, à la suite (précédent, premier → `null`), avant démarrage, abandonné exclu ; à dater : sans démarrage même avec un lot daté, abandonnée exclue ; tri par priorité puis démarrage puis ID, bandes vides omises ; tri par portefeuille : ordre donné, inconnus, sans portefeuille en dernier ; lots par équipe : chevauchement de trimestres, deux graphies d'une équipe fusionnées, « sans équipe » en dernier, lot hors fenêtre non compté ; situation : retenue sur l'exercice, retenue d'un autre exercice ≠ retenue, projetée, non retenue. |
| Domaine | `domaine/tests/lots-dates.test.ts` (complété) | `precedentsDesLots` : trois lots dont le deuxième daté ; abandonné sauté ; initiative à dater (lot « à la suite » non placé : pas d'entrée). |
| Domaine | tests de `roadmap.ts` et `validation.ts` | retrait des cas des fonctions supprimées (§ 2.4). |
| Use case | `application/tests/roadmap-vues.test.ts` (réécrit, adaptateurs en mémoire) | **Sans Budget** : bandes P1 → P3, aucune clé `situation` non nulle, `budget` nul, `etp` nul ; **avec Budget** : exercice par défaut (règle de `campagneParDefaut`), exercice demandé, exercice inconnu → `objet_introuvable`, fenêtre = horizon de l'exercice, non retenues masquées puis affichées (`nonRetenuesMasquees`), même début que `montantsInitiative(...).debutEffectif` pour une initiative datée (critère « même date ») ; à dater listée avec sa date souhaitée et absente des bandes ; badge de dépendance non tenue, et classé par une dérogation → absent ; métro par lot : un point par lot daté (l'initiative sans lot est son point), rang dans le trimestre, lien rattaché au premier lot pour une dépendance d'initiative, `fournit` nul sans point, dérogation = `classee` ; Capacitaire : `etp` avec campagne annuelle ouverte, `campagne: null` sans annuelle, nul sans Capacité ; **aucun scénario** dans le référentiel ; entrée invalide → `validation`. |
| Use case | `application/tests/exporter-roadmap.test.ts` (réécrit) | `donneesRoadmap` : mêmes bandes et lignes que la lecture, lots absents, libellés de portefeuille, `exercice` nul sans Budget ; `exporterRoadmap` avec `RenduDocuments` factice : faits reçus, nom `roadmap-<date>.pptx` ; aucune donnée de capacité ni de Budget sans l'extension. |
| Use case | `application/tests/lire-lots.test.ts` (complété) | `suiteDe` : premier lot non daté → `null`, deuxième → L1, lot daté → `null`. |
| Use case | `application/tests/exercice.test.ts` ou existant de `listerExercices` | `exerciceParDefaut` : même résultat qu'avant l'extraction. |
| Contrôle d'accès | `application/tests/controle-acces.test.ts` | entrées de `lireRoadmapVues` et `exporterRoadmap` mises à jour (plus de `compositions`). |
| Fixtures | `application/tests/roadmap-fixtures.test.ts`, `application/tests/lots-fixtures.test.ts` (créés) | Génèrent `front/tests/socle/roadmap-fixtures.ts` (avec Budget, sans Budget, sans Capacité) et `front/tests/socle/lots-fixtures.ts` (lot daté, à la suite, avant démarrage, équipes) depuis les vraies requêtes ; `-u` régénère. |
| Adaptateur | `adaptateurs/rendu/tests/rendu.test.ts` | Corps envoyé en `snake_case`, bornes (101e bande coupée), aucun champ retiré n'est envoyé. |
| API | `api/tests/roadmap-vues.test.ts` (réécrit), `api/tests/routes.test.ts` | `GET /roadmap/vues?exercice=&nonRetenues=1` : 200 et sortie conforme ; ancien paramètre `selection` → 400 ; `POST exporterRoadmap` sans CSRF → refusé, avec → base64 ; `extensions-aucune-trace` : sans Budget, la réponse ne contient aucune clé Budget. |
| Rendu Python | `services/rendu-python/tests/test_rendu.py` | Une diapositive ; titre « Roadmap · exercice 2027 » (et « Roadmap » sans exercice) ; **nombre de formes `barre-*` = nombre de lignes** ; projetée hachurée (nom de forme ou motif) ; bande « Priorité 1 » sans Budget ; bloc « À dater » et date souhaitée ; demande vide sans planter ; champ inconnu (ancien `vues`) → 422. Les tests des diapositives Dépendances et Capacitaire sont supprimés. |
| Front (composants) | `front/tests/socle/roadmap.test.ts` (réécrit) | Les quatre vues depuis l'URL ; **aucun bouton d'écriture pour aucun rôle** (seuls boutons : interrupteur de vues et export) ; pas de « Modifier dans la campagne » ni de case non retenues sans Budget ; projetée hachurée ; badge ; Détaillée : lot à la suite et lot en alerte ; À dater ; Capacitaire : `CampagneCapacitaire` en lecture seule (aucun lissage) avec `etp`, tableau seul sans ; tableau équivalent présent ; aucun texte en dur. |
| Front | `front/tests/socle/campagne-roadmap.test.ts` (complété) | `CampagneCapacitaire` avec `lectureSeule` : pas de `LissageCampagne` ; sans la prop : inchangé. |
| Front | `front/tests/socle/lots.test.ts` (complété) | En-tête de démarrage : choix → `definirDemarrage { id, demarrage }` puis relecture ; trimestre → `modifierLot { lot, demarrage }` ; « à la suite » → `demarrage: null` ; équipe → `modifierLot { lot, equipe }` (rien si inchangée), `datalist` = `equipes` du serveur, saisie libre acceptée ; alerte et phrase d'aide sur le lot avant démarrage ; aide « À la suite de … » ; hors `modifiable` : aucun champ ; frise et liste équivalente. |
| Front | `front/tests/socle/planning-initiative.test.ts` (réécrit) | Au repos : `periode` servie ; lot sans `periode` « à dater » ; `apercuPlacements` : mêmes cas que `lots-dates.test.ts` (daté, à la suite, livré non décalé, abandonné). |
| Front | `front/tests/socle/gardes-socle.test.ts`, `cles-i18n.test.ts` | Composants sous 250 lignes (dont `OngletLots`, `FormulaireLot`, `pages/roadmap.vue`) ; clés i18n utilisées et définies. |
| Parcours (Playwright) | aucun dossier Playwright dans le dépôt à ce jour | Remplacé par les tests de composants ci-dessus et les captures de l'audit (écrans 2, 3, 3b, 3c, 4, 5 ; 390 px sans défilement horizontal de la page). |

---

## 11. Découpage pour le parallélisme

Le contrat (domaine, sortie zod, port de rendu) se fait **en premier et en séquence** ; ensuite back et front ne partagent aucun fichier. Un seul agent écrit sur `lot/UX-E12-L2` à la fois (règle des branches) : les étapes ci-dessous s'enchaînent ; le « parallélisme » ne vaut que si l'orchestrateur ouvre un worktree par agent sur des fichiers disjoints, puis fusionne dans l'ordre.

### 11.1 Agent `dev-back` (en premier, seul sur la branche)

**Commit 1 — domaine** (contrat) :
- `domaine/src/roadmap-lecture.ts` (créé), `domaine/src/lots-dates.ts` (`precedentsDesLots`, `normaliserEquipe` exportée), `domaine/src/index.ts` (exports) ;
- retraits § 2.4 dans `domaine/src/roadmap.ts`, `domaine/src/validation.ts` ;
- tests `domaine/tests/roadmap-lecture.test.ts`, `domaine/tests/lots-dates.test.ts`, tests de `roadmap.ts` et `validation.ts`.

**Commit 2 — application, API, rendu** :
- `application/src/requetes/roadmap-vues.ts` (réécrit : schémas zod § 3.1, `calculerVuesRoadmap`, `lireRoadmapVues`) ;
- `application/src/requetes/exporter-roadmap.ts` (réécrit) ; `application/src/ports/rendu-documents.ts` (`DonneesRoadmap` remplacé, `DonneesCapaciteRoadmap` retiré) ;
- `application/src/requetes/lire-lots.ts` (`suiteDe`) ; `application/src/requetes/exercice.ts` (`exerciceParDefaut`) ; `application/src/index.ts` si les exports changent ;
- `adaptateurs/rendu/src/index.ts` (méthode `roadmap`) ;
- `api/src/routes.ts` (deux routes), `api/src/sorties.ts` (`SortieVueRoadmap`, `SortieLotsInitiative`) ;
- `services/rendu-python/rendu/modeles.py`, `roadmap.py`, `libelles/fr.py` ;
- tests : `application/tests/roadmap-vues.test.ts`, `exporter-roadmap.test.ts`, `lire-lots.test.ts`, `controle-acces.test.ts`, test de `listerExercices` ; `adaptateurs/rendu/tests/rendu.test.ts` ; `api/tests/roadmap-vues.test.ts`, `routes.test.ts`, test « aucune trace » ; `services/rendu-python/tests/test_rendu.py` ;
- générateurs de fixtures `application/tests/roadmap-fixtures.test.ts` et `lots-fixtures.test.ts`, et leur sortie `front/tests/socle/roadmap-fixtures.ts`, `lots-fixtures.ts` (le back les produit, le front les consomme).

Fin du back : `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` et `pytest` passent. **Le typecheck du front casse à ce stade** (`pages/roadmap.vue` lit l'ancienne sortie) sauf si le front est fait dans le même commit : pour que chaque commit passe seul (règle de l'EPIC), le commit 2 inclut l'adaptation **minimale** de `front/utils/roadmap.ts` (types de la nouvelle sortie) et de `pages/roadmap.vue` limitée à compiler (V8) — ou bien back et front de la Roadmap sont livrés dans un même commit par l'agent front, à la suite du back. Choix proposé : V8.

### 11.2 Agent `dev-front` (après le back, fichiers disjoints du back)

**Commit 3 — Roadmap** (peut se faire dans un worktree séparé du commit 4) :
- `front/pages/roadmap.vue` (réécrite) ; `front/components/roadmap/` : `EnteteRoadmap.vue`, `RoadmapLignes.vue`, `LegendeRoadmap.vue`, `ADaterRoadmap.vue`, `TableauRoadmap.vue`, `DependancesRoadmapTableau.vue`, `RoadmapCapacitaire.vue`, `LotsParEquipe.vue` (créés), `RoadmapDependances.vue` (modifié), `RoadmapSimplifiee.vue`, `BarreComposition.vue`, `CorrespondancesRoadmap.vue` (supprimés) ;
- `front/components/budget/roadmap/CampagneCapacitaire.vue` (prop `lectureSeule`) ;
- `front/utils/roadmap.ts` ; `front/locales/fr/roadmap.json` ; thèmes si variable nouvelle ;
- tests `front/tests/socle/roadmap.test.ts`, `campagne-roadmap.test.ts`, `piste-trimestres.test.ts` si touché.

**Commit 4 — onglet Lots et Planning** (fichiers disjoints du commit 3) :
- `front/components/fiches/` : `OngletLots.vue`, `CarteLot.vue`, `FormulaireLot.vue` (modifiés), `ConsolidationLots.vue`, `PopupsLots.vue`, `DemarrageLots.vue`, `DatesLot.vue`, `ChampsDatesLot.vue`, `DependancesFormulaireLot.vue`, `FriseLots.vue` (créés), `OngletPlanning.vue` (modifié) ;
- `front/utils/lots.ts`, `front/utils/planning-initiative.ts` ; `front/locales/fr/lots.json`, `planning.json` si un texte change ;
- tests `front/tests/socle/lots.test.ts`, `planning-initiative.test.ts`.

Seul point commun aux commits 3 et 4 : `front/components/roadmap/PisteTrimestres.vue`, **en lecture** (aucun des deux ne le modifie) ; si l'un doit le modifier, les deux passent en séquence.

### 11.3 Clôture du lot (agent `dev-front` ou orchestrateur, après 3 et 4)

**Commit 5 — documentation** : `docs/conventions/front-nuxt.md` (section « Roadmap en lecture seule et onglet Lots (UX-E12-L2) » : composants, prop `lectureSeule`, aperçu de tirage du Planning, pas de geste d'écriture), `docs/conventions/typage.md` (sortie `LectureRoadmap`, `SituationRoadmap`, `suiteDe`, port `DonneesRoadmap` vision simple), `EPIC.md` (lien du LLD, avancement), cases cochées de F03 et F04.

---

## 12. À valider (réponse proposée par défaut)

| N° | Question | Réponse proposée |
| --- | --- | --- |
| V1 | Initiative **sans démarrage mais avec un lot daté** : sur la piste ou « À dater » ? | « À dater » (C3, RG-RMP-09 à la lettre) ; ses lots datés ne sont pas dessinés sur la Roadmap mais restent pris en compte par les dépendances (L1). |
| V2 | Barre de l'initiative : `demarrage` + `dureeTrimestres`, ou enveloppe des lots (un lot avant le démarrage allongerait la barre) ? | `demarrage` + `dureeTrimestres ?? 1` (C2) : même date et même durée que la grille de la campagne ; les lots se lisent en Détaillée. |
| V3 | Filtres (origine, maturité, priorité), insights, losanges de porte, pastille d'état et matrice des flux de l'ancienne Roadmap | **Confirmé par le porteur** : retirés (absents de la maquette validée), avec les fonctions du domaine qui ne servaient qu'à eux (§ 2.4, fait au commit « Retire du domaine… »). |
| V4 | Vue Dépendances : maquette « par lot » ou vue métro « par initiative » ? | **Par lot, comme la maquette (décision du porteur, inverse de la réponse proposée).** Les dépendances existent déjà au niveau du lot dans le domaine (`LienLot`, nœuds `lot`, `implicite`, `initiative`) : rien à inventer pour les lots. Seule la dépendance **déclarée sur l'initiative qui a des lots** (nœud agrégé) n'a pas de point : règle la plus simple, **rattachée à son premier lot placé** (celui qui démarre avec l'initiative) ; sa cible garde RG-DEP-02 (dernier lot, ou lot porteur du livrable). États et pastilles sont recalculés sur les dates réelles des lots (plus sur la composition). Tableau sous le métro, sans « Proposer un arbitrage ». |
| V5 | Budget actif mais **aucun exercice** | La page se lit comme sans Budget (par priorité, `budget: null`), sans message d'erreur. |
| V6 | Durée d'un lot dans l'onglet Lots : modifiable sur place (maquette : sélecteur) ou par « Modifier » ? | **Sur place, comme la maquette (décision du porteur).** Sélecteur de durée dans `DatesLot.vue` → `modifierLot { lot, dureeTrimestres }` (déjà accepté par la commande, aucun changement back) ; le front garde l'avertissement de croissance de la taille de l'initiative avant d'enregistrer. |
| V7 | Aperçu du Planning pendant un tirage : reproduire la règle de placement côté client ? | Oui, pour l'aperçu seulement (`apercuPlacements`), avec tests miroirs des cas du domaine ; au repos et après relâcher, seules les périodes du serveur sont affichées. Écart à `front-nuxt.md` à consigner dans la convention. |
| V8 | Commits qui passent seuls alors que la sortie de `/roadmap/vues` change | Le commit back adapte `utils/roadmap.ts` et `pages/roadmap.vue` au strict minimum pour compiler (sans le nouvel écran) ; le commit front fait l'écran. |
| V9 | Priorités : la maquette montre P4, le domaine n'a que P1 à P3 (`domaine/src/priorisation.ts:11`) | Trois bandes P1 à P3, aucun P4 ajouté. |
| V10 | Initiatives **sans portefeuille** (« à rattacher ») | Avec Budget : bande « Sans portefeuille » en dernier ; sans Budget : dans leur bande de priorité. Dans le métro, leurs points forment une dernière ligne « sans portefeuille » (`portefeuille: null`) ; leurs dépendances sont calculées comme les autres (le calcul porte sur les dates, plus sur les compositions). |
| V11 | Lots par équipe : périmètre et lot implicite | Les lots explicites des initiatives affichées (même périmètre que la piste, non retenues comprises si la case est cochée), livrés compris, abandonnés exclus ; une initiative sans lot n'est pas comptée (comme la maquette). |
| V12 | Exercice dont l'annuelle n'est pas ouverte | `etp.campagne` nul : les ETP de tout l'exercice (lecture `roadmap-capacitaire` sans `campagne`, comportement existant). |
