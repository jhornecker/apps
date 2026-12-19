# Typage des objets

## Une seule source de vérité par type

Chaque type d'objet (`regle`, `enjeu`, `capacite`, `gap`, `initiative`, `application`, `decision`, `instance`, `nc`, `exercice`, `technologie`, `idee` ; le type `scenario` est retiré par UX-E12-L3, le type `evaluation` par UX-E19) est défini **une seule fois**, par un schéma zod dans `packages/domaine/objets/<type>.ts`. On en dérive :

- le type TypeScript (`z.infer`) ;
- la validation à la lecture des fichiers YAML (adaptateur `fichiers`) ;
- le schéma JSON (`z.toJSONSchema`) qui alimente les formulaires du front et le paramétrage.

**Interdit** : déclarer un type ou une interface à la main à côté de son schéma, ou dupliquer un schéma dans le front.

Les schémas suivent exactement la section « Schémas YAML du MVP » de `docs/spec.md`.

## ID typés (branded types)

```ts
const id = <P extends string>(prefixe: P, motif: RegExp) =>
  z.string().regex(motif).brand<P>()

export const IniId = id('INI', /^INI-\d{3,}$/)
export const DecisionId = id('DEC', /^(?:DEC|ADR)-\d{3,}$/)   // ADR-NNN : ID d'avant le registre, conservés
export const RegId = id('REG', /^REG-[A-Z]+-\d{2,}$/)
export const GapId = id('G', /^G-\d{2,}$/)
export const EnjId = id('ENJ', /^ENJ-\d{2,}$/)
export const CapId = id('CAP', /^CAP-\d{2,}$/)
export const AppId = id('APP', /^APP-\d{3,}$/)
export const RevId = id('REV', /^REV-\d{4}-\d{2}$/)
export const NcId  = id('NC', /^NC-\d{3,}$/)
export const ClicheId = z.string().regex(/^CLI-\d{4}-\d{2,}$/).brand<'CLI'>()   // UX-E04-F04 : défini dans id.ts, réexporté par cliches.ts
export const CampagneId = z.string().regex(/^EXE-\d{4}-(?:A|T[1-4]|S[12])$/).brand<'CPG'>()   // UX-E04-F11 : dérivé (exercice + période), jamais stocké ; pas un ObjetId
export type IniId = z.infer<typeof IniId>
```

Le compilateur refuse de passer un `DecisionId` là où un `IniId` est attendu. Les motifs d'ID servent aussi à la sécurité (aucun ID ne peut contenir `/` ou `..`).

## Énumérations

- Unions de littéraux égales aux **codes neutres** des YAML : `z.enum(['brouillon', 'propose', 'accepte', 'refuse', 'remplace', 'deprecie'])`.
- Exemple : `capacite.niveau` vaut `zone | quartier | ilot | capacite_metier` (ADR projet `ADR-PROJET-niveaux-capacites-pos.md`), libellés « Zone fonctionnelle », « Quartier », « Îlot », « Capacité métier » dans `locales/fr`. `capacite.parent` est nullable : hors zone, l'absence de parent désigne une orpheline (état dérivé, `docs/adr/ADR-PROJET-capacites-orphelines.md`).
- Jamais de libellé dans le domaine : les libellés sont dans les fichiers de langue (`statut.decision.soumise`).
- Pas d'`enum` TypeScript.

## Types de décision

`decision.type` : `arbitrage`, `porte`, `avis_architecture`, `adr`, `arbitrage_budgetaire` (`planification` est retiré par UX-E12-L3 avec le lien `elit` et l'élection d'un scénario ; `priorisation` est retiré par UX-E12-L4 avec le lien `priorise`, le rang des P1 et la page Priorisation). … `arbitrage_budgetaire` est **réservé à l'extension Budget** et n'est créé que par les commandes `acterSnapshot`, `cloturerCampagne` et `cloturerExercice` (UX-E04-F15) (`redigerBrouillonDecision` le refuse, `type_reserve`). La décision porte `arbitrage_budgetaire` (`{ exercice, snapshot, depuis, comparaison, campagne, ecartAtterrissage }`, les deux derniers nuls pour un acte manuel), le différentiel depuis le snapshot de référence ; elle se rattache à une séance par le lien existant `inscrit_a` (facultatif pour une clôture, F15 Q2). Le motif de l'écart d'une clôture est écrit dans le corps markdown, sous le titre `## Motif de l'écart` (aucun champ).

## Liens typés

```ts
export const COUPLES = [
  ['gap', 'sert', 'enjeu'],
  ['initiative', 'sert', 'enjeu'],
  ['gap', 'porte_sur', 'application'],
  ['gap', 'porte_sur', 'capacite'],
  ['enjeu', 'vise', 'capacite'],
  ['application', 'sert', 'capacite'],
  ['initiative', 'vise', 'gap'],
  ['initiative', 'touche', 'application'],
  ['initiative', 'evaluee_sur', 'regle'],
  ['decision', 'decide_pour', 'initiative'],
  ['decision', 'inscrit_a', 'instance'],
  ['decision', 'agit_sur', 'regle'],   // action : cree | modifie
  ['decision', 'modifie', 'application'],
  ['decision', 'accepte', 'nc'],
  ['decision', 'remplace', 'decision'],
  ['decision', 'franchit', 'initiative'],   // L4-E10 : décision de porte (ADR projet « cycle de validation »)
  ['decision', 'avis_sur', 'initiative'],   // L4-E10 : avis d'architecture
  ['initiative', 'depend_de', 'initiative'], // L4-E02 : cible initiative, lot (INI-009-L1) ou décision ; ADR projet « dépendances »
  ['initiative', 'depend_de', 'decision'],
  ['initiative', 'adherence', 'initiative'], // L4-E03 : qualification d'une adhérence, rangée dans l'initiative de plus petit ID ; ADR projet « adhérences »
  ['nc', 'viole', 'regle'],
  ['nc', 'concerne', 'initiative'],
  ['nc', 'concerne', 'application'],
  ['nc', 'remediee_par', 'gap'],
  ['instance', 'traite', 'initiative'],
] as const
```

Chaque type de lien a son schéma d'attributs (`vise` → `niveau: 'reduit' | 'contribue'` (requis pour `initiative vise gap`, nul pour `enjeu vise capacite`), `sert` → `couverture: 'totale' | 'partielle'` (requise pour `application sert capacite`; voir `docs/adr/ADR-PROJET-liens-capacites.md`), `decide_pour` → `bloquant`, `requis_avant`, `modifie` → `champ` + `valeur`…). Un lien hors table est rejeté par le domaine.

## Dates et nombres

- Dates en **chaînes ISO** (`'2026-12-03'`), jamais en objets `Date` dans le domaine ni dans les fichiers. Le parseur YAML est configuré pour ne pas convertir les dates (`yaml` avec `schema: 'core'` ou équivalent).
- Instants (horodatage d'une écriture, d'un snapshot, d'une ligne d'historique) : type `Instant` (`z.iso.datetime()`, `'2027-01-09T11:04:00.000Z'`), défini dans `domaine/src/temps.ts` (et réexporté par `conversation.ts`). Une date de séance ou d'exercice reste une date ISO sans heure.
- Montants en nombres entiers dans l'unité indiquée (`devise: EUR`) ; extension Budget : euros entiers dans les fichiers, arrondi à l'euro en sortie seulement.

## Champs budget de l'initiative (extension Budget)

`champsBudgetInitiative` (`domaine/src/budget.ts`) porte les champs propres à l'extension ; `CLES_BUDGET_INITIATIVE` les liste pour le masquage (`masquerExtensions`) et le test `extensions-aucune-trace`. UX-E04-F07 y ajoute `annotationArbitrage` (`AnnotationArbitrage`, `string` de 1 à 500 caractères après `trim`, nul par défaut) : la liste compte huit clés. UX-E04-F12 y ajoute `campagneRetenue` (`CampagneId`, nul par défaut) : la liste compte neuf clés. UX-E04-F14 y ajoute `resteAFaire` (`ResteAFaire` : `{ exercice, arrete, passe: { trimestre, montant }[], featuresLivreesPct }`, nul par défaut) : la liste compte **dix clés**. Les règles d'étalement et d'ajustement (RG-ETA, RG-AJU ; L6) sont des fonctions pures de `budget-arbitrage-gestes.ts` ; l'aperçu et les commandes rejouent les mêmes.

## Date de démarrage et lots datés (UX-E12-L1 : F01, F02)

- `Initiative.demarrage` (`Trimestre` nullable, nul par défaut) est un **champ de base** de l'initiative, plus un champ de l'extension Budget : `CLES_BUDGET_INITIATIVE` compte neuf clés. `Trimestre`, `indexDe` et `trimestreDe` vivent dans `domaine/src/temps.ts` (réexportés par `consolidation.ts`). `definirDemarrage` ne requiert plus l'extension ; c'est l'unique chemin d'écriture (grille de campagne, lissage et fiche passent par `decalerDemarrage`).
- `LotInitiative` gagne `demarrage` (`Trimestre` nullable) et `equipe` (`EquipeLot`, 1 à 60 caractères après `trim`, nulle si blanche). Un lot daté ancre les suivants, même si l'initiative n'est pas datée ; un lot livré ne bouge pas au décalage.
- Règles pures dans `domaine/src/lots-dates.ts` : `placementsDeInitiative`, `placementsDesInitiatives`, `lotsAvantDemarrage`, `decalerDemarrage`, `sansDatesVides`. Alerte `lot_avant_demarrage` (`ALERTES_LOT`), jamais bloquante.
- Roadmap : les initiatives sont la seule source (scénarios et compositions retirés par UX-E12-L3).
- **Équipes (registre unique, maquette Équipes)** : `Equipe` (`domaine/src/equipes.ts` : `code`, `libelle`, `portefeuille` nul pour une transverse, `personnes` entier ≥ 0, `active`) est déclarée dans `ParametragePortefeuilles.equipes`, à côté des portefeuilles. `Initiative.equipe` (code, nul par défaut) ; `LotInitiative.equipe` est un code d'équipe déclarée et active (`equipe_inconnue` sinon), nul = celle de l'initiative (`equipeEffective`). Un ancien texte libre se reconnaît par son libellé normalisé (`reconnaitreEquipe`), sinon il est « non reconnu » et se rattache par `rattacherEquipe`. Capacité d'un portefeuille = somme des personnes de ses équipes actives (`capaciteEquipesPortefeuille`). Charge (`chargeDesEquipes`, fonction pure) : les jours estimés d'un lot (`chargeJh`) sont répartis sur sa durée à 50 jours par ETP et par trimestre ; un lot sans estimation compte 1 ETP pendant sa durée ; les lots abandonnés ou livrés ne chargent rien ; avec Budget, la charge de base de l'initiative est son ETP budgétaire (`chargeBudgetEtp`, pas encore branché sur la lecture Budget). Niveaux servis : orange sous 50 % (sous-occupation), rouge au-delà de 100 % (surcharge), calculés sur le pourcentage entier arrondi affiché. Les fonctions transverses du Budget deviendront des équipes sans portefeuille (même code) : à faire côté vrai serveur.

## TJM interne et externe (UX-E34, LLD `docs/lld/tjm-parametrage.md`)

- `domaine/src/tjm.ts` porte les schémas et les règles (fonctions pures) : `Tjm` (entier de 1 à 99 999 €/jour, borne basse 1 car j/h = € ÷ TJM), `NatureTjm` `interne | externe`, `OrigineTjm` `equipe | portefeuille | global`, `TjmGlobal` (`interne` 700 par défaut, `externe` nul = non renseigné), `SurchargeTjm` (nul = hérite), `TjmDesNiveaux` (global, portefeuilles et équipes indexés par code), `InstantaneTjm` (la photo : niveaux, `le`, `raison` `cloture | conversion`), `TjmResolu` (`valeur`, `origine`), `JoursValorises` (> 0, 100 000 au plus, deux décimales) et `Valorisation`. `Tj` (`budget.ts`) n'est plus qu'un réexport de `Tjm` : une seule source.
- Résolution : **équipe > portefeuille > global**, par nature, une valeur vide hérite (`resoudreTjm`). Le portefeuille de référence est celui de la cible (l'initiative), sinon celui de l'équipe ; un code inconnu est ignoré. Seul l'externe global peut manquer (`null`) ; l'interne est toujours résolu (`tjmInterne`). Valorisation : `Math.round(jours × TJM)`, euros entiers (`valoriser`).
- Où ils vivent : `parametrage/portefeuilles.yaml` (clé `tjm`, et `tjmInterne` / `tjmExterne` sur `Portefeuille` et `Equipe`, nuls par défaut ; une équipe inactive garde sa valeur). L'exercice n'a plus de TJM : `Exercice.tjInterne` et `ParametresPortefeuilleExercice.tj` sont retirés (un envoi qui les porte est refusé), `Exercice.tjmFige` (nul par défaut, omis du fichier tant qu'il est nul) garde la photo posée par la clôture de l'exercice (`cloturerExercice`) ou par la conversion. `heriterTjmExercice` (architecte) la retire d'un exercice ouvert.
- Calcul : tout calcul de montants lit un `ExerciceCalcul` (`Exercice & { tjm: TjmDesNiveaux }`, `budget-exercice.ts`), construit par l'application (`exerciceCalcul`, `application/src/requetes/tjm-exercice.ts` : la photo de l'exercice sinon le Paramétrage courant, défauts du domaine sans lecteur câblé). `contexteMontants(exercice, portefeuille, equipe)` : TJ interne résolu de l'initiative ; les fonctions transverses restent au TJ interne **global**. `LigneCampagne.tjInterne` porte le TJ de chaque initiative ; l'en-tête de portefeuille convertit ligne par ligne. L'externe ne change aucun calcul existant.

## Vocabulaire

- **Métier en français**, identique aux YAML : `initiative`, `regle`, `requisAvant`, `deciderAdr`.
- **Technique en anglais standard** : `repository`, `handler`, `middleware`.
- Champs YAML en `snake_case`, propriétés TypeScript en `camelCase` ; la conversion est faite une seule fois, dans l'adaptateur `fichiers`.

## Interdits

- `any`, `as unknown as`, `// @ts-ignore` (sauf justification écrite dans le code et validée en audit).
- `!` (non-null assertion) dans le domaine et l'application.

## Passage d'exercice et Roadmap de campagne (UX-E04-F09, F10)

`Exercice.reprise` (nullable, omis tant que nul), `NatureCliche` gagne `cloture_exercice`. Les sorties des trois vues Roadmap, du lissage et du passage sont des schémas zod (`sorties-budget.ts`, `satisfies z.ZodType`) ; les indicateurs sans base valent `null`, jamais 0.

## Campagnes de l'exercice et retenue par campagne (UX-E04-F11, F12)

- `Exercice.campagnes` : tableau de `Campagne` (`{ periode, portefeuilles, etat }`, 7 au plus, une par période), vide par défaut. `PeriodeCampagne` vaut `annuelle | t1 … t4 | s1 | s2` ; `NatureCampagne` `annuelle | periode` ; `EtatCampagne` `en_cours | cloturee` (aucune campagne « prévue » n'est stockée : elle se calcule, `periodesAOuvrir`). Le `superRefine` de l'exercice refuse une période en double, des portefeuilles sur l'annuelle, une campagne de période sans portefeuille, un code en double.
- La campagne n'est pas un objet du référentiel : elle se désigne par `CampagneId` (`EXE-2027-T1`, `EXE-2027-S2`, `EXE-2027-A`), calculé par `idCampagne` et relu par `lireCampagneId`.
- **Pas de cadence** (retirée en L9, décision du porteur, F16 Q1) : `ParametresPortefeuilleExercice` n'a plus de `cadence`. À l'ouverture d'une campagne de période, les portefeuilles proposés (`portefeuillesProposes`) sont ceux de la dernière campagne de période de même durée, ouverte ou clôturée ; les périodes « à ouvrir » (`periodesAOuvrir`) sont l'annuelle si elle manque et les périodes non ouvertes d'une durée déjà pratiquée.
- « Projetée » (`estProjetee`, l'ancienne `estRetenue`) : dans la campagne et pas `non_retenue`. « Retenue » : `campagneRetenue` renseignée. Les règles sont des fonctions pures de `budget-campagnes.ts`.
- RV33 : la restauration des snapshots est retirée (`estRestaurable`, `planRestauration`, `alertesRestauration`, `snapshotAvantRestauration` n'existent plus). La nature `avant_restauration` et l'action `restaurerSnapshot` restent pour lire l'existant.

## Calculs de période et reste à faire (UX-E04-F13, F14)

- `ResteAFaire` (`budget.ts`) : l'exercice et le trimestre d'arrêt de la revue, le **passé figé** (euros entiers, trimestres croissants, aucun après l'arrêt : `superRefine`), le % de features livrées (facultatif). Le reste à faire et la durée restante ne sont pas stockés : le reste = `coutTotalAlloue − Σ passé`, réparti à parts égales jusqu'à la fin (`dureeTrimestres`) ; c'est `phasageRevu` (`budget-montants.ts`) qui le calcule. Règles : `budget-reste-a-faire.ts` (arrêt, passé, durée par défaut, revue, aperçu `ApercuResteAFaire`, `aRevoir`).
- `budget-periode.ts` : `LignePeriode` (consommation = build + run nouveau par rang, `runTrimestre` à part pour la consolidation), `CadrePeriode` (bilans figés : vides avant F15 ; `runExistant`), `SyntheseDeCampagne.annuelle.run` (`{ existant, nouveau, annee }`, affichage seulement), sorties zod `SyntheseDeCampagne`, `PortefeuilleCampagne`, `AtterrissageExercice`, `AtterrissagePortefeuille`, `EtpArrondi`. Un indicateur sans base (portefeuille sans enveloppe, enveloppe globale non saisie) vaut `null`, jamais 0.
- `RoadmapBudget.reperes` (huit valeurs, `null` hors exercice) remplace le `repere` scalaire (retiré en L11, avec `indicateurs`, `tableau`, `suivant` et `capexOpex`) ; `SerieCharge.trimestres[].arrondi` et `PoolTransverse.chargeArrondie` (demi-ETP supérieur, `arrondirEtp`) ; `depasse` d'une série et d'un pool compare l'arrondi, le total d'un trimestre est la somme des arrondis.
- Sorties d'API : `SortieSynthesesCampagnes`, `SortieSyntheseCampagnePeriode`, `SortieApercuResteAFaire` (`sorties-budget.ts`, `satisfies z.ZodType`).

## Notation des applications (UX-E10-L1 : F01, F02, F03)

- `domaine/src/notation.ts` porte les schémas et les règles (fonctions pures, date du jour et seuils en paramètre). `Application` gagne `champsNotationApplication` : `criteres` (`CriteresNotation` : `dette`, `stabilite`, `completude`, `satisfaction`, `contournements`, chacun `{ valeur, provenance, par, le }` ou nul), `nombreUtilisateurs` (même trace), `retenueSante` / `retenueAdequation` (`NoteRetenue` : `mode`, `proposee`, `motif` facultatif de 500 caractères au plus, `provenance`, `par`, `le`), `revueNotationLe`. La valeur retenue reste dans `santeTechnique` / `adequationFonctionnelle`, qui sortent de `CHAMPS_MODIFIABLES.application` (elles passent par `retenirNotes`, sauf à la création). Une note sans `retenue*` se lit en mode `manuelle` implicite.
- Codes neutres : `NiveauDette` `faible | moyenne | forte`, `NiveauStabilite` et `NiveauSatisfaction` `bonne | moyenne | mauvaise`, `NiveauCompletude` `complete | partielle | insuffisante`, `NiveauContournements` `aucun | quelques_uns | nombreux`, `NiveauFinDeSupport` `supportee | moins_de_2_ans | hors_support`, `ProvenanceNotation` `saisi | importe | assistant | calcul`, `ModeNote` `proposee | forcee | manuelle`, `PrioriteRefonte` `haute | moyenne | basse`, `MotifRevue` `revue_planifiee | livraison | fin_support | referentiel_techno | revue_architecture`, `StatutRevue` `a_noter | a_jour | a_revoir`. Libellés : `locales/fr/notation.json`.
- « À revoir » est **dérivé** (`etatRevue`), jamais stocké : seuls le sont `revueNotationLe` et les dates de livraison `Initiative.livreeLe` et `LotInitiative.livreLe`, posées par le code au passage à l'état livré (dans `preparer`).
- Seuils : `SeuilsNotation` (`prioriteRefonte.{ adequationMax }` (les seuils d'utilisateurs ont disparu : décision A8, UX-E19), `delaiRevueMois`, `horizonFinSupportMois`), chaque clé avec son défaut (3, 1 000, 300, 12, 6) ; les calculs les reçoivent en paramètre. Sorties d'API : `NotationApplication`, `EtatSeuilsNotation` (`notation.ts`).

## Clôture de campagne (UX-E04-F15) et écran Exercice (F16)

- `budget-bilan.ts` : `BilanCampagne` (base, retenu, écart, par portefeuille enveloppe, passé, base, retenu, écart ; disponible, atterrissage, écart d'atterrissage, projection ; euros entiers) et `ClotureCampagne` (`{ le, par, snapshot, projection, decision, seance, bilan }`). `Campagne.cloture` est nulle par défaut ; le `superRefine` de l'exercice refuse une clôture sur une campagne en cours (`cloture_exige_cloturee`). Le bilan figé **fait foi** pour la base et le retenu affichés de la campagne clôturée (`bilansFiges` alimente `CadrePeriode.bilans`) ; le passé d'une campagne suivante et la base réévaluée lisent le **constaté** (Q3).
- `NatureCliche` gagne `cloture_campagne` (snapshot final) et `projection_periode` (« Projection après »), ni officiels ni actables. `BudgetCliche.campagne` (`{ campagne, bilan }`) et `InitiativeSnapshot.resteAFaire` sont nuls par défaut.
- `ArbitrageBudgetaire.campagne` (`CampagneId`) et `ecartAtterrissage` : nuls par défaut.
- Erreur `campagnes_de_periode_ouvertes` (`{ exercice, campagnes }`, 409) : l'annuelle ne se clôture pas tant qu'une campagne de période est en cours (Q4).
- Règles : `budget-cloture.ts` (`bilanDeCampagne`, `controlerCloture`, `controlerClotureExercice`, `cloturer`, `campagneSuivante`, `etApres`, `lecturePortefeuilles`, `dernierTraite`, `periodesAOuvrirLues`, `apercuOuverture`). Sorties zod `EtApres`, `LecturePortefeuille` (avec `periode`), `PeriodeAOuvrirLue` (`portefeuilles: { portefeuille, base }[]`), `ApercuOuvertureCampagne` ; `ordreCampagnes` ; `AtterrissageExercice.ecartPart` (écart ÷ disponible, nul sans disponible). API `SortieCloture`, `SortieApercuCloture`, `SortieApercuOuvertureCampagne`, `SortieSynthesesCampagnes` (gagne `aOuvrir`, `portefeuilles`, `dernierTraite`, `ordre`) ; `ComplementsExerciceSortie.disponibleParMois`.
- Lot L11 (F18, F19, audit) : `SerieCharge.trimestres[]` gagne `excedent` (arrondi − capacité, nul sans capacité), `projete` (projetées de l'annuelle, nul ailleurs ; `besoin` ne compte alors que les retenues) et `depasseAvecProjetees` ; `LectureBudget` et `LectureCapacite` gagnent `anneeSuivante` ; `InfobulleTrimestre.ecart` = total − référence ; `RefusDecalage` gagne `hors_campagne`, `PerimetreLissage` (portefeuilles, initiatives ; nuls = l'exercice) ; `EtApres.depassement` (−marge si négative, sinon nul) ; le bilan de l'exercice de l'aperçu n'a plus de ligne sans portefeuille (`portefeuille: CodeParametre`) et ses périodes portent `portefeuilles`. `RoadmapCapacitaire.selection`, `SortieBandeauCampagne` et `lireBandeauCampagne` sont retirés.

## Référentiel des technologies et endoflife.date (UX-E10-L2 : F04, F05)

- Nouveau type `technologie` (`objets/technologie.ts`), ID `TecId` (`TEC-\d{3,}`), statuts `active | retiree`. `CategorieTechnologie` `socle_execution | base_de_donnees | systeme | integration_plateforme | framework | progiciel | autre` ; `PositionTechnologie` `invest | strategic | tolerate | decommission` (libellés anglais du porteur dans `locales/fr/technologie.json`, nulle = non positionnée) ; `SourceVersion` `endoflife | manuelle`. Une version (`VersionTechnologie`, 100 au plus, `cycle` unique) porte ses dates (`DatesVersion`), `source`, `motif`, `position`, `valeurSource` (dates de la source gardées à côté d'une correction), `synchroniseeLe`, `finModifieeLe` (posé par `preparer`, signal `referentiel_techno`).
- Couple `['application', 'utilise', 'technologie']`, attribut `versions` (1 à 20 cycles distincts) : un seul lien par technologie (clé de l'index). Une version absente du catalogue est refusée (`version_inconnue`).
- Fin de support calculée (`technologies.ts`) : fin retenue d'une version = `finSecurite`, nulle si « sans calendrier » ; critère de l'application = la plus proche des versions citées, repli sur `application.finSupport` (année → 31 décembre). `NotationApplication.finDeSupport` (`{ niveau, le, ref, source: technologie | repli }`).
- endoflife.date (`cycle-de-vie.ts`) : réponse validée par zod (`lireReponseEndoflife`, 500 cycles au plus, rejetée entière si invalide ; `cycle` numérique entier seulement). Aucune date fabriquée : `eol: true` → `finAtteinte` (hors support, date inconnue ; `FinDeSupportApplication { le: null, atteinte: true, connueLe }`), `eol: false` → `sansCalendrier` ; `support` / `extendedSupport` `false` → `supportActifTermine` / `supportEtenduTermine`, `true` → en cours sans date. Réglage `SeuilsNotation.synchronisationAuto` (booléen, `true` par défaut). Sorties : `JournalSynchronisation`, `EtatSynchronisation` (`etat` effectif, `verrouille`, `reglage`, `erreur`), `CatalogueTechnologies` (`finAtteinte` par ligne), `CorrespondanceStack`, `LectureTechnologie` (application).
- UX-E10-F15 (rattachement, `rattachement.ts`) : `Technologie.suiviEndoflife` (`SuiviEndoflife` `manuel`, nul par défaut), exclusif d'un produit (`suivi_incoherent`, `superRefine`) ; `EtatRattachement` `rattachee | manuel | non_rattachee`, **calculé** (`etatRattachement`), jamais stocké. `ListeProduitsEndoflife` (`all.json`, 2 000 noms au plus, motif `ProduitEndoflife`, rejetée entière si un nom est invalide), `PropositionProduit` (`{ produit, verifie }`), `distanceEdition`, `rechercherProduits`, `vouliezVousDire`, `propositionProduit`. `EtatRattachement` et `etatRattachement` vivent dans `objets/technologie.ts` ; `LigneCatalogue.rattachement` (calculé) alimente le filtre « non rattachées ».
- Écran du référentiel (`application/requetes/ecran-technologies.ts`) : `FiltrePosition` = une `PositionTechnologie`, `aucune` (versions non positionnées) ou `classee` (versions positionnées des technologies actives) ; `CatalogueTechnologies.compteurs.classees` compte les technologies actives dont au moins une version a une position : sous `position=classee`, les technologies listées sont exactement celles-là. La route `GET /technologies/ecran` valide ses critères par ces schémas (`categorie`, `position`, `fin`, `tri`, `sens`, `rattachement`, `q` de 80 caractères au plus) : une valeur ou un paramètre inconnu est refusé (400).

## Adéquation fonctionnelle et technique de l'application (UX-E19, LLD `docs/lld/UX-E19.md`)

- **Plus d'évaluation datée** : le type `evaluation`, `EvaId`, le lien `cite` et le couple `evaluation porte_sur application` sont retirés (Q3 : sans conversion). Verdicts, graphe et schémas sont portés par l'application, mis à jour en place ; l'onglet Historique (journal) remplace l'historisation.
- `Application.conformite` (`NotationConformite`, `domaine/src/adequation.ts`) : `verdicts` (`VerdictApplication` : `regle`, `niveau` `NiveauConformite` = `conforme | moyennement_conforme | non_conforme | non_applicable`, `raison` requise si et seulement si `non_applicable`, `explication`, `preuve`, `appui`, `nc` seulement si `non_conforme`, `provenance`, `par`, `le` ; une règle une fois), `familles` (`NiveauFamille`, motif facultatif), `globale` (`NoteGlobaleArchitecture`, note 1 à 5, motif facultatif), `graphe` (`GrapheApplication` : éléments, échanges, contradictions, `valideLe` / `validePar`) et `propositionsVerdicts`.
- Cascade (fonctions pures, `noteArchitectureCascade`) : les règles notées donnent le niveau de leur famille, les familles donnent la note globale ; un niveau saisi ou forcé l'emporte (`EtatFamille` `calcule | saisi | force | vide`). Barème `BAREME_CONFORMITE` (5 / 3 / 1, N/A ne compte pas) et `niveauDepuisNote` : **servis à l'écran** (`conformite.bareme`, `conformite.niveauxDesNotes`), jamais recopiés dans le front.
- Avis général par onglet (`avisFonctionnel`, `avisTechnique` : `AvisGeneral`, exigé par `noterAdequation*`, jamais rédigé par l'assistant) et date de mise à jour par onglet (`revueFonctionnelLe`, `revueTechniqueLe`, posées par le code ; Q1).
- Sorties d'API : `SyntheseAdequation`, `AdequationFonctionnelle`, `AdequationTechnique` (`application/requetes/adequation.ts`) ; les aperçus `apercuAdequation*` rendent la même forme, calculée sur la saisie sans rien écrire. Gestes servis : `noter`, `graphe`, `validerGraphe` (raisons `role`, `graphe_valide`, `contradictions`), `exporter`, `ouvrirNc` (`extension_inactive`, `aucune_nc`).

## Note d'architecture et évaluation datée (UX-E10-L3 : F06, F07) — retiré par UX-E19

> Section historique : l'évaluation datée n'existe plus (voir la section UX-E19 ci-dessus). Restent à retirer dans un lot séparé : le champ `architecture` de l'application, `revueNotationLe` et la valeur `evaluation` de `SourceNc`.


- `Application.architecture` (`NotationArchitecture`, `notation-champs.ts`) : `noteArchitecte` (`{ note 1..5, commentaire (1 000), provenance saisi | assistant, par, le }` ou nulle) et `avisFamilles` (`{ cible, avis, par, le }`, 50 au plus, cible unique). Cible (`CibleAvis`) : code de `FamilleRegle` ou ID d'une règle active de niveau `principe` (aucune famille ajoutée). `AvisFamilleArchitecture` `conforme | ecarts_mineurs | ecart_majeur`.
- Note d'architecture (`architecture.ts`, fonctions pures) : **la plus fine compte** (règles, sinon familles, sinon architecte ; aucune moyenne entre niveaux). Barèmes : avis 5 / 3 / 1, verdict effectif `conforme` 5, `ecart` 1 (`a_confirmer`, `non_applicable` ignorés). Seule la **dernière évaluation validée** compte (`derniereEvaluationValidee`). Elle alimente le critère `architecture` de la santé (`entreesProposition`). Sortie `NiveauNoteArchitecture` `architecte | familles | regles`.
- Nouveau type `evaluation` (`objets/evaluation.ts`), ID `EvaId` (`EVA-\d{3,}`), statuts `brouillon → validee`. Graphe propre (`GrapheEvaluation` : éléments `acteur | systeme_externe | conteneur`, échanges `ModeEchange` `utilisation | api_synchrone | api_asynchrone | commande | evenement | batch`, `Preuve`, `ConfianceGraphe` `haute | moyenne | basse`, contradictions avec issue `retenue | ignoree | question` ; 40 / 80 / 20 au plus). C1 et C2 en sont **dérivés** (`schemasEvaluation` → `ContenuSchema`, `disposer`) : `ElementSchema` et `RelationSchema` ne changent pas. Verdicts (`VerdictRegle` `conforme | ecart | a_confirmer | non_applicable`, gravité pour un écart, raison pour une règle non applicable, NC créée), 300 au plus, une règle une fois.
- Couples `['evaluation', 'porte_sur', 'application']` et `['decision', 'cite', 'evaluation']` (nouveau type de lien `cite`, sans attribut). `SourceNc` gagne `evaluation`. Le signal `revue_architecture` est dérivé de chaque évaluation validée (`signauxRevueArchitecture`).
- Sorties d'API : `NoteArchitectureApplication`, `LectureEvaluation`, `ResumeEvaluation` (schémas zod de `packages/application`).

## Valeur des initiatives (UX-E08-L1 : F01, F02)

- `priorisation.ts` ne porte plus que la priorité P1 à P3, le plafond de P1 et le WSJF (UX-E12-L4 : plus de `Rang`, de classement des P1 ni d'effet de décision ; `Initiative.rang` et `InitiativeSnapshot.rang` n'existent plus, un fichier qui porte `rang:` est refusé à la lecture). `Wsjf` : quatre **axes de valeur** (`AXES_VALEUR` : `valeurMetier`, `urgence`, `reductionRisque`, `effetLevier`), chacun `NoteValeur` (1 à 5, `ECHELLE_VALEUR`) ou nul, et `taille` (`NoteTaille`, 1, 2, 3, 5, 8, `ECHELLE_TAILLE`) ; `ECHELLE_WSJF` est retirée. Clé YAML `wsjf.effet_levier`, toujours écrite (même nulle) : elle marque un fichier déjà sur 5. Cinq notes nulles : `wsjf` nul (`compacterWsjf`). L'effet de levier n'entre pas dans `scoreWsjf`.
- `SaisieWsjf` : entrée partielle de `noterWsjf` (clé absente inchangée, `null` efface ; `fusionnerWsjf`). `NiveauValeur` (`niveauValeur`) : `{ valeur, notes, comptees, total: 4 }`, moyenne des notes saisies **arrondie au dixième**, nulle sans note.
- Ancienne échelle : `CORRESPONDANCE_ECHELLE_WSJF` (5 → 4, 8 → 5), `noteSurCinq`, `wsjfDepuisAncienneEchelle` (lecture tolérante et migration, `stockage.md`).
- Attendu calculé `valeur_declaree` de la porte B (`attendusDerives`, `statutValeurDeclaree`) : fourni dès les quatre notes (valeur attendue décrite ou non, décision du 7 décembre 2026), partiel dès une note ; ajouté à `PORTE_B.attendus` après `chiffrage_ferme`. Libellé `validation.attendu.valeur_declaree`.
- UX-E08-L3 (RG-VPB-06, exception à RG-GAT-04) : `refusFranchissement(initiative, porte, issue)` rend `valeur_non_declaree` (`RefusFranchissement`) pour un go ou go avec réserves de la porte B sans valeur déclarée, sinon `null` ; refus `validation` de `proposerPorte` (`issue`) et de l'acceptation (`issuePorte`). `PorteVue` gagne `proposer` (`Geste`) et `issuesProposables` (`{ issue, geste }`) ; `RaisonGeste` gagne `valeur_non_declaree`. Écran de décision : `refusAcceptationPorte(lien, initiative)` (domaine) et sortie `GestesDecision` (`{ issues: { issue: IssueDecision, geste }[] }`, `lireGestesDecision`, `GET /objets/:id/decision/gestes`).
- Sorties : `ApercuValeur` (`application/requetes/valeur.ts` : `niveau`, `coutDuRetard`, `score`, `valeurDeclaree`, `modifiable` depuis UX-E08-F03 : même garde que `noterValeur`), `ValidationVue.valeurDeclaree` (`valeur`, `comptees`, `total`, `decrite`).
- Vue Coût × valeur (UX-E08-F04, LLD `docs/lld/UX-E08-F04.md`) : `budget-cout-valeur.ts` du domaine (`SEUIL_VALEUR` = 3, `QuadrantCoutValeur` `quick_wins | projets_majeurs | petits_gains | a_questionner`, `medianeBasse`, `quadrantCoutValeur`, `effectifsQuadrants`) ; sortie `CoutValeurCampagne` (`application/requetes/cout-valeur-campagne.ts` ; API `SortieCoutValeurCampagne`) : `portefeuilles` (options du filtre), `ordrePortefeuilles` (ceux de l'exercice, dans son ordre : rang de la teinte et de la forme), `portefeuille` (nul = tous, code inconnu ignoré), `seuilValeur`, `medianeCout` (nulle sans point), `effectifs`, `points` (`cout` en euros, `valeur`, `notes`, `comptees`, `dedans`, `situation` `retenue | projetee | non_retenue`, `quadrant`), `nonPlacees`. `FicheArbitrage.valeur` (`NiveauValeur`).

## Propositions de l'assistant et import du parc (UX-E10-L6 : F12, F13, F14)

- `Application.propositionsNotation` (`PropositionsNotation`, `notation-champs.ts`) : `{ demandeeLe, demandeePar, modele, versionPrompt, sources, propositions }` ; `sources` (10 au plus) sont des descripteurs `SourceProposition` posés par le code (`nom` du bloc, `nature` : `fiche | document | transcription | initiative | graphe | regles`, `objet`, `titre`, `date`), dont l'écran compose les libellés, nul par défaut ; une proposition (`PropositionCritere`) porte `critere` (`CritereProposable` : les cinq critères saisis et `architecture`), `valeur` (code neutre, ou note 1..5), `motif` (300), `citations` (1 à 3 : `source`, `repere`, `locuteur`, `extrait` de 600 au plus, repère et locuteur repris du passage retrouvé) et `statut` (`propose | retenue | ecartee`). Une nouvelle demande remplace le bloc.
- `Evaluation.propositionsVerdicts` (`PropositionsVerdicts`) : même en-tête (dont `sources`, 12 au plus), `propositions: VerdictPropose[]` (`regle`, `statut` sans `non_applicable`, `gravite` pour un écart, `question`, `explication`, `preuve`, `appui`, `etat`), une règle une fois.
- Règles pures : `notation-propositions.ts` (`axeDuCritere`, `avecPropositions`, `propositionDejaEnPlace`, `extraitPresent`). Sorties d'écran : `PropositionsEcran` (état `propose | retenue | ecartee | deja`, effet sur la note proposée), `AssistantAxe` (case ✓ du parc), `RaisonGeste` gagne `assistant_inactif`.
- Classeur de notation : `FEUILLE_NOTATION` (`application/import/gabarit-notation.ts`), codes neutres dans les cellules ; `titre`, `time`, `revue` en lecture seule (`Colonne.lectureSeule`).

## Collecte en masse (UX-E11-L1)

- Genre de cellule `montant` (import) : entier signé de 13 chiffres au plus, borné par `MontantSigne` ; sert à `coutBuild`, `runAnnuel` et `utilisateurs`. Une décimale ou un séparateur : `nombre_invalide`.
- `TypeFeuille` = `TypePrepare | 'portefeuille'` : la feuille `portefeuilles` n'est lue que par la collecte ; `TYPES_PREPARES` ne change pas.
- Chat : `FORMATS_FICHIER_CHAT` gagne `xlsx` ; `Proposition.collecte` (`{ fichier, comptes }`, nulle par défaut ; objets vides pour une collecte) ; `SyntheseObjet.type` accepte `portefeuille` et `lot`. `PropositionVue.modifiable` : faux pour une collecte.
- `ObjetPrepare.avertissements` (`{ colonne, code: extension_inactive }`, vide par défaut).
- Aucun champ ajouté aux objets : chaque colonne écrit un champ existant (`collecte.ts`).

## Roadmap en lecture seule (UX-E12-L2 : F03, F04)

- Sortie `LectureRoadmap` (`GET /roadmap/vues`, schéma zod) : bandes par portefeuille (genre `portefeuille`) ou par priorité (genre `priorite`, sans Budget), lignes d'initiative avec `situation` (`SituationRoadmap` : nulle pour une retenue, sinon projetée ou non retenue), lots (`debut`, `fin`, `duree`, `equipe`, `aLaSuite`, `avantDemarrage`), badge de dépendances, liste « à dater », métro des dépendances par lot (points et liens) et capacité par équipe. Aucun champ calculé par le front.
- `LotVue.suiteDe` : lot précédent d'un lot « à la suite » (`null` : il suit le démarrage de l'initiative). `periode`, `demarrage`, `equipe`, `equipes` et l'alerte `lot_avant_demarrage` sont servis par `GET /objets/:id/lots`.
- Export pptx de la vision simple : port `DonneesRoadmap` (vision simple seule), corps `{ exercice, nonRetenues }` ou `{ annee }`.
- `GET /roadmap/vues` et `GET /matrice-gaps` (paramètres `colonnes`, `portee`, `portefeuilles`, `statuts`, `priorites`) sont les seules lectures dont l'entrée est un `strictObject` : un paramètre inconnu est refusé (voulu, pas d'alignement sur les autres lectures).

## Retrait des scénarios, de la Planification et des clichés de roadmap (UX-E12-L3 : F05, F06)

- `TYPES_OBJET` perd `scenario` ; `Objet` perd `Scenario` ; `ObjetId` perd `ScnId` (et `CmpId` disparaît avec les compositions). Tous les `Record<TypeObjet, …>` suivent (domaine, application, chat, front).
- `TypeDecision` perd `planification` ; `Lien` perd `elit` ; `COUPLES` perd `['decision', 'elit', 'scenario']` ; `ALERTES_DECISION` perd `election_sans_effet`. `priorisation` et `priorise` sont retirés par UX-E12-L4 : `TypeDecision` perd `priorisation`, `Lien` perd `priorise`, `COUPLES` perd `['decision', 'priorise', 'initiative']` (28 couples, 22 types de lien), `ALERTES_DECISION` perd `priorisation_sans_effet`, `definirPriorite` perd le refus `priorite_par_decision`.
- `Cliche` (`domaine/src/cliches.ts`) garde son nom, son ID `CLI-…` et son dossier ; la partie « roadmap » (`composition`, `etat`, `simules`, `nonArbitres`, `portefeuilles`, `initiatives`, `verdicts`) est retirée et `budget` devient **requis** : un cliché n'est plus qu'un snapshot d'exercice. Les gardes `estSnapshot`, `ClicheBudget` et l'erreur `snapshot_sans_budget` restent (toujours vraies, nettoyage ultérieur).
- Énumérations retirées sans remplacement : `StatutScenario`, `ETATS_ROADMAP`, `ALERTES_SCENARIO`, `ETATS_VERDICT`, les codes d'alerte de capacité et les colonnes des échanges xlsx. Les champs de l'extension Capacité (`taille`, `chargeJh`, `confiance`, `accompagnementPct`, `chargeTransverse` ; `parametresCaf`, `gabarits`, `equipesTransverses` du portefeuille) restent dans les schémas, sans écran ni calcul.
- Usage d'assistant `rediger_lissage` retiré. Anciennes adresses du front (`/planification`, `/scenarios`, `/capacite`) supprimées sans redirection.

## Saisie par l'assistant (UX-E13-L1 : F01, F02, F03)

- `catalogue-saisie.ts` (domaine) est la **seule** description de ce que le chat peut modifier : `TYPES_SAISIE`, `CibleSaisie` (objet ou lot `INI-009-L1`), `COMMANDES_SAISIE` et `ORDRE_COMMANDES`, `CATALOGUE_SAISIE` par type (`ChampSaisie` : champ, commande, genre, valeurs, liste paramétrable, extension, ambiguïtés connues). Les champs de `modifierObjet` dérivent de `CHAMPS_MODIFIABLES` et des schémas zod : aucune liste recopiée.
- `ContextePage` (domaine, union discriminée sur `page` : `fiche`, `liste`, `campagne`, `autre`, `ignore`) est **revalidé par le serveur** et rangé avec le message de l'utilisateur ; jamais un texte libre de la page. Le modèle le reçoit dans le bloc de données `page`.
- `ModificationProposee` (cible, type, titre, empreinte, changements normalisés, lignes « avant → après » en `ValeurAffichee` typées, alertes et infos en `SignalSaisie` : code neutre et paramètres, bilan par commande) est portée par `Proposition.modification` ; une proposition porte exactement un des trois : objets (création), collecte ou modification. L'API n'expose ni l'empreinte ni les changements normalisés.
- Les valeurs sont **normalisées par le code** (`normaliserValeur`) : codes, euros entiers, trimestres `AAAA-Tn` ; une valeur qui n'est ni un code, ni un libellé, ni un synonyme admis est refusée avec les codes proches ; une ambiguïté connue (`AmbiguiteSaisie`) est une question, jamais une supposition. Libellés et synonymes : `chat/modele/libelles-modele.ts`.
- `NoteModification` gagne `canal: 'assistant' | null` et `saisie: RepereSaisie | null` (`CNV-xxxxxxxxxxxx.PRO-n`), posés par `tracerSaisie` (enveloppe du dépôt), jamais fournis par le client ni le modèle. `lireHistoriqueObjet` accepte `canal`.

## Valeurs sans correspondance et création alignée (UX-E13-L2 : F04, F05)

- `catalogue-saisie.ts` gagne `FamilleListe` (`parametrable` | `fixe`, dérivée du genre du champ par `familleListe`, jamais stockée), `COMMANDE_CREATION_PARAMETRE` (`portefeuilles` → `creerPortefeuille`, `origines` → aucune), `COMMANDES_PREALABLES` (`creerPortefeuille`), `COMPLEMENTS_CREATION` (`initiative` : `priorite`, `demarrage`, posés après la création par leurs commandes) et `codeDepuisLibelle` (code neutre de 40 caractères au plus, `_2` si pris, nul pour un libellé sans lettre).
- `conversation.ts` gagne `CorrespondanceValeur` (id `COR-n`, statut `en_attente | retenue | refusee | remplacee`, `ChoixCorrespondance` `existante | creer | aucune`, valeur dite, famille, plus proche, existantes, création offerte ou sa raison), le bloc `correspondance`, `Conversation.correspondances` (50 au plus), `PrealableSaisie` (`creer_portefeuille`), `Proposition.prealables`, `ObjetCree`, `CreationProposee` (`objets`, `complements` normalisés jamais rendus au client, `bilan`) et `Proposition.creation`. Une proposition porte exactement un de : objets (création d'avant L2, sans carte), collecte, modification, création alignée (objets de mêmes clés que la carte). `BilanEtape.commande` accepte `creerPortefeuille`.
- `RefusValeur.valeur_inconnue` porte `famille` ; `rapprocher`, `plusProche`, `resoudreValeur` et `reponseTapee` (`application/chat/correspondance.ts`) sont des fonctions pures. `ReponseCorrespondance` (`{ correspondance, choix }`) est l'entrée facultative de `envoyerMessage`.

## Remplir depuis une source (UX-E13-L3 : F06, F07)

- `conversation.ts` gagne `GenreSource` (`texte_colle`, `document`, `qualification`), `SourceNote` (`{ genre, nom }`, ce que la note d'écriture garde de la source), `RepereSource` (`message`, `passage` avec son repère, `question` avec son code et `validee`), `ExtraitAppui` (extrait de 200 caractères au plus et son repère), `AppuiSaisie` (`extraits`, `motif` de la Qualification, `remplace`), `RaisonEcartSource` (`extrait_introuvable`, `champ_hors_cible`, `valeur_illisible`, `appui_insuffisant`, `a_preciser`, `contradiction`, `deja_a_cette_valeur`), `SourceSaisie` (lecture, genre, fichier, nom, champs non trouvés, valeurs écartées, contradictions) et `LectureSource` (`SRC-n`).
- `ModificationProposee.source` (`SourceSaisie`, nul par défaut) et `LigneSaisie.appui` (`AppuiSaisie`, nul par défaut, jamais sur une ligne dérivée) : une proposition d'avant se relit sans changement. `Conversation.lectures` : 20 au plus, jamais rendues par l'API (ni extraits ni texte de la source au client au-delà de la carte).
- `NoteModification.source` (`SourceNote`, nulle par défaut) ne porte **que** le genre et le nom du fichier : jamais le texte de la source.
- `catalogue-saisie.ts` : `champsRemplissables(type, genre)` dérive les champs qu'une source peut remplir (jamais `statut`, `priorite` ni `statutBudget`, `CHAMPS_HORS_SOURCE` ; la Qualification : `CHAMPS_VALEUR_QUALIFICATION`). Sorties zod du modèle d'analyse : `SortieLectureSource` (`application/chat/source/schemas.ts`) ; entrée de l'outil : `EntreeRemplirDepuisSource`. `LIMITES_CHAT` gagne `sourceCaracteres` (30 000), `lecturesConversation`, `extraitSource`, `reponseAppuiMin` (15), `champsSource` (40) et `changementsSaisie` (12).
- `ApercuValeur.remplirAssistant` (`Geste`) est calculé : `assistant_inactif`, puis `role`, puis `qualification_vide`.
- Format de fichier du chat : `txt` (`FORMATS_FICHIER_CHAT`).

## Masse par segment (UX-E13-L4 : F08)

- `conversation.ts` gagne `MasseProposee` (`origine`, `lignes`, `comptes`, `alertes`, `infos`, `traitees`, `bilan`, `progresLe`, `arretDemande`), `OrigineMasse` (union sur `genre`, le seul genre étant `segment`), `SegmentMasse`, `LigneMasse` (`cible`, `rang`, `empreinte`, `issue`, `raison`, `motif`, `valeurs` avant/après, `cibles`, `bilan`), `RaisonLigneMasse`, `MotifInchange`, `BilanLigneMasse`, `ComptesMasse` et `BilanMasse`. Règle croisée : les comptes sont ceux des lignes, 1 à 2 000 lignes, 3 champs au plus par ligne pour un segment. `Proposition.masse` (nul par défaut) : exactement un parmi objets, collecte, modification, masse.
- `empreinte` et `cibles` ne sont jamais rendues au client (`vueLigneMasse`). `BilanMasse.nonAppliquees` est **servi** (conflits + échecs + non tentées) : le client ne somme pas.
- `domaine/src/masse.ts` : `RegleMasse` (`valeur`, `pourcentage` de −90 à 500 avec nature, `decalage` de ±12 non nul), `appliquerRegle` (pure) et le catalogue des champs de masse. Application : `chat/masse/` (`resoudreSegment`, `normaliserConsigne`, `lignesMasse`, `alertesMasse`, `executerMasse`), outil `proposer_masse`, commandes `confirmerMasse` et `reprendreMasse`, requête `lireLignesMasse` (pages de 100, `issue` facultatif).
- `MasseVue.affichage` (`resume` | `complet`) est **servi** : `resume` au-delà de `SEUIL_RESUME_MASSE` (20 lignes, `chat/limites.ts`, décision du porteur du 8 décembre 2026), le tableau est alors replié sous « Voir le détail ».
- `EvenementChat` `erreur` gagne `parametres` (facultatif) : `segment_trop_grand { nombre, plafond }`.
- `LIMITES_CHAT` : `lignesMasse` (2 000), `paquetMasse` (100), `idsMasse` (50).

## Source libre (UX-E13-L5)

- `domaine/src/source-tableau.ts` porte les types **sans cellule** d'un tableau lu : `ProfilColonne` (nombres, genre, motif ; jamais une valeur), `CorrespondanceColonne` (rôle, champ, état `sure | incertaine | refusee`, raison), les codes de problème (`CodeProbleme`, `CodeQuestionLigne`), `DecisionArbitrage` et `RefusSourceTableau`. Constantes : `SEUIL_PROBLEMES_CHAT` (5), `LIGNES_SOURCE_MAX` (2 000), `COLONNES_SOURCE_MAX` (150), `ENTETES_ENVOYES_MAX` (150 ; décision du porteur du 8 décembre 2026), `CHAMPS_SOURCE_MAX` (12). Tout code est neutre : le texte est dans `locales/fr/chat.json` (ou, pour le fichier d'arbitrage, dans `TEXTES_ARBITRAGE_FR` côté serveur).
- `OrigineMasse` est une union `segment | source`. `SourceMasse` garde les lignes à arbitrer (`aProbleme`) ; `SourceMasseVue = SourceMasse.omit({ aProbleme })` est le **seul** type que le client reçoit, et `vueOrigineMasse` le seul point de sortie : libellés, valeurs brutes et candidats d'une ligne à arbitrer ne sortent jamais. Le « télécharger » est un geste servi (`gestes.telecharger`, `fichierDisponible`).
- Les comptes d'une source sont **ceux des lignes** (règle croisée de `MasseProposee`) : le client ne somme rien ; fichier seulement au-delà de `SEUIL_PROBLEMES_CHAT` décisions, chat en deçà ; pas de second fichier pour un redépôt.
- Une question directe (`QuestionTableau`, `QST-n`, rangée dans `Conversation.tableaux[]` avec sa lecture `TAB-n`) porte des **clés** de choix posées par le code ; la réponse (`ReponseQuestion`) n'accepte qu'une de ces clés. Un candidat (`ChoixQuestion.objet` + `titre`) n'est jamais un objet invisible. Le message de l'utilisateur gagne `tableau` ; le client lit `tableauMasque` (jamais l'identifiant de lecture).
- Le modèle `colonnes_source` (usage d'assistant, niveau `analyse`) reçoit `EntreeColonnesSource` (en-têtes et profils, 150 colonnes au plus) et rend `SortieColonnesSource` (un rôle par colonne) : **aucune cellule**, et aucune colonne masquée, sensible ou non utilisée.
- Formules d'un classeur : seule la valeur calculée par Excel est lue (`OptionsLecture.formules = 'valeur_en_cache'`) ; une formule sans valeur en cache est comptée (`Feuille.formulesSansValeur`), jamais évaluée.

## Écart accepté, sans notion de dérogation (lot « suppression des dérogations »)

- Il n'existe plus de type de décision `derogation`, de lien `deroge`, d'action `agit_sur` `deroge` ni d'alerte `derogation_sans_effet`. `COUPLES` compte 27 couples et 21 types de lien. Un écart à une règle est une **NC acceptée par un ADR** (lien `accepte`, date de revue) : c'est le seul mécanisme.
- Règle de cohérence `accepte_hors_adr` : seule une décision de type `adr` peut porter un lien `accepte` vers une NC. La commande `accepterNcParAdr` (décideur) la refuse (`accepte_hors_adr`, 422) et refuse un ADR sans rapport avec la NC (`adr_sans_rapport_avec_nc`) : le lien `accepte` existe déjà, ou l'ADR décide pour une initiative que la NC concerne, ou agit sur une règle qu'elle viole. Sans l'extension Architecture, elle répond `extension_inactive` (garde dans le use case : la liste de `observabilite.ts` ne sert qu'aux traces).
- Une dépendance non tenue n'est plus « classée » : l'écart assumé passe par l'arbitrage (option `assumer`), puis la dépendance est requalifiée `souhaitable` avec sa justification (alerte rouge → orange). Plus de champ `classeePar`.
- La relation de jurisprudence `accepte_ecart` est **dérivée** (ADR qui accepte une NC dont la règle est violée) ; elle n'est lue qu'avec l'extension Architecture.

## Enjeux à deux niveaux et résultats clés (LLD `docs/lld/enjeux-okr.md`)

- Un seul type `enjeu`, avec `niveau` (`strategique`, `operationnel` ; défaut `operationnel` à la lecture) et le lien `repond_a` (opérationnel → stratégique, un seul). `COUPLES` compte 29 couples et 22 types de lien (le lien direct `initiative sert enjeu` s'ajoute, voir plus bas). Le niveau ne change pas après création (absent de `modifiable.ts`) ; un stratégique naît `valide`, d'origine `sdsi`, sans résultat clé, gap ni capacité visée.
- Résultats clés embarqués dans l'enjeu opérationnel (`resultatsCles`, 5 au plus, ID local `KR-n` posé par le code) : mode `calcule`, `saisi` ou `jalon`, valeurs **numériques avec unité**, `misAJourLe` posé par le code. En mode `calcule`, `actuel` n'est jamais stocké : il est calculé à la lecture par un catalogue fermé de calculs (`part_applications_etiquette`, `part_applications_hors_support`, `part_applications_conformes`). La progression est calculée par le serveur (`progressionResultat`, RG-ENJ-07), jamais saisie.
- Plafond d'enjeux stratégiques par client : `parametrage/enjeux.yaml` (`max_strategiques`, de 1 à 6, 4 par défaut), contrôlé à la création (`maximum_strategiques_atteint`, 409). Abandonner un stratégique qui a des opérationnels actifs est refusé (`strategique_avec_operationnels`, 409).
- `Gap.echeance` : date facultative, nulle par défaut. L'ancien `indicateur` de l'enjeu n'est plus modifiable ; il est lu et ignoré jusqu'à la migration.
- Codes d'affichage (`S1`, `O1.2`, `KR-1`) : calculés par `lireArbreEnjeux` (`GET /enjeux/arbre`), jamais stockés ni acceptés en entrée.
- **Un seul état, le statut (UX-E42-F06)** : `StatutEnjeu` = `propose | valide | deprecie` ; le résultat clé a `statut: actif | deprecie`. Voir la section UX-E42 ci-dessous.

## Dépréciation des enjeux (UX-E42, LLD `docs/lld/depreciation.md` § 9)

- Règle générale : **un objet a un seul état, et c'est son statut** ; un état ne vit jamais dans un champ à côté du statut (EPIC technique E03, machines à états, appliquée d'abord aux enjeux).
- `deprecie` est une valeur de `StatutEnjeu` ; `StatutResultatCle` = `actif | deprecie` (défaut `actif`). `depreciation` est la **donnée de l'état** : `Depreciation` `{ le, par, motif, cascade, avant }` sur l'enjeu (`avant` : `StatutAvantDepreciation`, le statut que « Rétablir » rend), `DepreciationResultat` `{ le, par, motif, cascade }` sur le résultat clé. Invariant zod (`superRefine`, chemin `depreciation`, message `etat_incoherent`) : non nulle si et seulement si le statut vaut `deprecie`.
- Transitions de l'enjeu : `propose → valide | deprecie`, `valide → deprecie`, `deprecie → propose | valide` (vers `avant` seulement). `deprecie` ne se pose et ne se quitte que par `deprecierEnjeu` / `retablirEnjeu` (`STATUTS_PAR_COMMANDE`, `commandeDediee`) : `statutsDirects` ne le propose jamais et `changerStatut` répond `transition_par_commande_dediee` (`{ type, de, vers, commande }`, 409). Un enjeu déprécié reste modifiable (`STATUTS_MODIFIABLES`).
- Un seul prédicat lit l'état : `estActif(enjeu)` et `estResultatActif(resultat)` (`domaine/src/enjeux-okr.ts`). Une comparaison de `depreciation` à `null` est interdite hors du schéma, de l'adaptateur fichiers et de la migration (garde `garde-etat-deprecie.test.ts`). Le nom `depreciation` est gardé (LLD § 9.8).

## Lien direct initiative → enjeu, tags et export de la liste (LLD `docs/lld/initiative-enjeu-tags.md`)

- **Lien `sert` d'une initiative vers un enjeu** (stratégique ou opérationnel) : couple `['initiative', 'sert', 'enjeu']`, **sans couverture** (`couverture` toujours nulle, `couverture_sur_initiative` sinon). Règles RG-IEJ : 10 enjeux directs au plus (`trop_d_enjeux`) ; un enjeu abandonné ne reçoit plus de nouveau lien (`enjeu_abandonne`) ; un enjeu déjà servi par un gap actif visé par l'initiative n'est pas doublé (`deja_servi_via_gap`). Un gap abandonné ne compte pas pour « via un gap », comme dans l'arbre. Les enjeux servis (direct, puis via un gap, une fois chacun) sont calculés à la lecture, jamais stockés.
- **Tags « Famille : valeur »** : le champ `tags` reste une liste de chaînes ; `domaine/src/tags.ts` analyse chaque tag (famille, valeur, clé de comparaison sans casse ni accents) et porte les transformations (renommer une famille, fusionner ou supprimer des valeurs, par `transformerTags`, tout ou rien). Bornes RG-TAG-03 : 80 caractères par tag, 40 par famille, 30 tags par objet, **contrôlées seulement quand les tags changent** (jamais à la lecture, ni pour une écriture qui ne touche pas aux tags d'un objet déjà hors bornes).
- **Export de la liste** : xlsx ou csv produit par le serveur (`exporterListe`), mêmes filtres et mêmes droits que la liste ; une trace `export_liste` au journal, sans contenu.

## Périmètres du Flash (LLD `docs/lld/flash-profil.md`, lot F2)

- `ParametragePerimetres` (`domaine/src/perimetres.ts`, `parametrage/perimetres.yaml`) : `utilisateurs` de `PerimetreDeUtilisateur` (`id` : `IdUtilisateurPerimetre`, motif sans espace ni séparateur de chemin, 128 caractères au plus ; `PerimetreUtilisateur` : `portefeuilles` en `CodeParametre` et `directions` en texte, 20 au plus chacun), `id` unique (`identifiant_en_double`), défaut `PARAMETRAGE_PERIMETRES_PAR_DEFAUT` (vide). Types dérivés par `z.infer`.
- `EntreeDefinirPerimetre` : entrée de `definirPerimetre` (stricte) ; la route `PUT /parametrage/perimetres/:utilisateur` valide `:utilisateur` (`IdUtilisateurPerimetre`) et le corps (`PerimetreUtilisateur`) avant d'appeler le use case ; la sortie `SortiePerimetres` ajoute un `erreur` neutre.
- `PerimetreDeclare` (`domaine/src/flash-profil.ts`) n'est pas un schéma : c'est la vue en lecture seule du périmètre d'une personne (`perimetreDeclareDe`), qui nourrit `profilDe`. Port `ParametragePerimetres` (application) ; adaptateurs `ParametragePerimetresFichiers` et `ParametragePerimetresMemoire`.

UX-E16 : l'initiative gagne `documentsGouvernance`, `releases` et `compteurReleases` (schémas dans `packages/domaine/src/mises-en-production.ts`, ID de release `RelIniId` = `INI-001-R1`). Le type d'instance `comite_mep` et la source de NC `comite_mep` s'ajoutent aux codes ; la NC gagne `bloquante`, `motif`, `release`. Le rôle `responsable_production` est le 5e rôle de l'IdP.

## Personnes désignées (TECH-E02-F09, LLD `docs/lld/annuaire-partout.md` § 4)

- **`PersonneDesignee`** (`domaine/src/objets/commun.ts`) : union d'un texte libre (`trim`, 1 caractère au moins, comme avant) et d'un objet strict `{ annuaire: IdAnnuaire }`. `IdAnnuaire` : identifiant opaque (oid, sub), motif sans espace ni séparateur (`[A-Za-z0-9][A-Za-z0-9._@-]*`), 128 caractères au plus. Type dérivé par `z.infer`, aucune énumération ni ID typé : l'identifiant n'est pas vérifié contre l'annuaire à l'écriture (V1).
- **Champs concernés** : `Initiative.porteur`, `Enjeu.porteur`, `Nc.responsable`, `Capacite.responsableMetier`, `ActionRevue.responsable` (les actions d'une revue ; le texte garde sa borne de 200 caractères, `personneDesignee(200)`), et, depuis la suite du 14 décembre (`docs/lld/annuaire-partout-suite.md` § 2.2) : `Decision.decideur`, `TacheDecision.responsable` (tâches d'ADR), `Instance.membres` (liste : chaque membre est une personne désignée, textes libres et références d'annuaire peuvent se mêler), `Application.responsableMetier` et `Application.responsableIt`. **Inchangés** : `Initiative.sponsor` (texte : souvent une direction, comparée aux directions du directeur hors DSI), le schéma `Personne` des auteurs (`Commentaire.auteur`, `creePar`, `validePar`…), `Portefeuille.proprietaire` (texte du paramétrage, pas un objet), et les décideurs saisis par l'import et par les portes de validation (`proposerPorte`, `demanderAvisArchitecture`, `arbitrerObjetImporteParAdr`, arbitrage proposé : ils écrivent du texte, valide dans le nouveau schéma).
- **Aucune migration** : un texte existant reste valide. Une écriture (création, `modifierObjet`, `gererActionRevue`) accepte les deux formes, validées par zod ; une forme invalide est refusée sans rien écrire.
- **Pour comparer, trier, chercher ou exporter, on utilise le nom affiché** : le texte, ou le nom de l'annuaire (`NomsPersonnes`), avec repli sur l'identifiant (`nomPersonneDesignee`, `libellePersonne`) : listes et exports (`extrait`), slides et pack de revue, dossier de porte, fiche du chat. Pour reconnaître le porteur d'une initiative (droits, Flash), ou le décideur et les membres d'une revue (destinataires des notifications, `referencePersonneDesignee`), on compare le texte ou l'identifiant d'annuaire aux identifiants de l'utilisateur (`id`, `idAnnuaire`).
- **L'import et l'assistant (chat) écrivent du texte libre** : aucune résolution automatique vers l'annuaire en V1.

## Calendrier, coût et champs calculés de l'initiative (UX-E20, LLD `docs/lld/fiche-initiative-serveur.md`)

- **Début, durée, fin** : le début est `demarrage` (initiative datée) ou `dateSouhaitee`, la durée `dureeTrimestres` ; la **fin est calculée** (`calendrierDe`, `finCalendrier`, `domaine/src/calendrier-initiative.ts`), jamais stockée. `echeance` est retirée du schéma de l'initiative. L'écriture passe par la seule commande `definirCalendrier` (`resoudreCalendrier`, RG-CAL-01 à 06) ; `modifierObjet` refuse `echeance`, `dateSouhaitee`, `dureeTrimestres` (`champ_non_modifiable`, l'opération à utiliser dans le détail). Erreurs métier : `calendrier_incomplet` (`manque` : `duree`, `cout_build`, `cout_equipe`) et `duree_hors_bornes`.
- **Un seul coût** : le budget fait foi. Les lecteurs lisent `coutsInitiative(i, taux)` (coût total demandé et run annuel), plus `valeur.cout` (obsolète, sans lecteur hors `validation.ts`, retiré avec la revue d'engagement). Tout montant est en euros : plus de devise.
- **Champs calculés** : `taille`, `chargeJh` et `accompagnementPct` ne sont plus des champs de l'initiative (les lots gardent les leurs) ; la fiche les rend dans `calcules` (`tailleDepuisCharge` pour la taille). La `confiance` de l'extension Capacité reste.
- **Réponses déduites** (`reponsesDeduites`) : sponsor et catégorie répondent aux questions encore vides ; jamais stockées, comptées dans la complétude comme des réponses validées. Codes d'enjeux (`S1`, `O1.1`) : `codesEnjeux`, une seule définition.

## Revues d'engagement (UX-E21-R2b, LLD `docs/lld/revue-engagement.md`)

- `RevueEngagement` (`domaine/src/revues-engagement.ts`) est embarquée dans l'initiative (`revues`, 60 au plus, et `compteurRevues` jamais décrémenté), comme les lots ; ID `RevueIniId` (`INI-001-E3`, préfixe `E`). Le champ `portes` reste en place jusqu'à la bascule (R3/R4) : les deux modèles coexistent, aucun lecteur existant ne change.
- Codes neutres : `TypeRevue` `a | b | intermediaire` ; `IssueRevue` `go | go_reserves | go_partiel | ajourne | no_go | confirme | reduit | refuse | suspendu | arrete` (`ISSUES_PAR_TYPE`, `issueDuType`, `issuePermiseRevue`) ; `MotifDemandeRevue` `budget | perimetre | calendrier | arbitrage | autre` ; `DecisionVolet` `en_attente | valide | valide_en_partie | reporte | refuse | arrete | suspendu`. `ValidationInitiative` gagne `suspendue`.
- Refus des règles de revue : un seul code d'erreur `revue_refusee` avec une `raison` neutre (`RaisonRefusRevue`, une par règle : `chiffre_manquant`, `perimetre_lots_porte_a`, `partiel_sans_ecart`…), statut HTTP 422.
- Règles pures (jamais d'horloge ni de fichier) : `revues-lecture.ts` (`revueA`, `revueB`, `lotsCouverts`, `maturiteChiffrageRevues`, `etatRevueEngagement`, `porteNonPassee`), `revues-regles.ts` (RG-REV-01 à 05, 25, 26, 27, alertes), `revues-attendus.ts` (attendus dérivés, forçage), `revues-options.ts` (RG-REV-33, 34), `revues-volet.ts` (`voletBudget`, RG-REV-39, choix vers issue), `revues-effets.ts` (`appliquerIssueRevue`, qui écrit le budget par la règle d'ajustement de `budget-arbitrage-gestes.ts`).
- Lien `franchit` : un seul objet, désignant une porte (`porte`) ou une revue (`revue`, avec `issue`, `montant` et `dureeTrimestres` facultatifs) ; `avis_sur` gagne `revue` (facultatif). `ParametrageValidation` gagne `revues.intermediaire` ; l'issue `go_partiel` est ajoutée à la porte B à la lecture d'un fichier client qui ne la liste pas ; `trimestresFermes` n'est plus lu par les revues.

## Séance du comité de mise en production (UX-E37, LLD `docs/lld/seance-mep.md`)

- `Passage` (embarqué dans la release) porte `reponses` (`ReponsePoint` : clé du point, ou `<point>.<document>` pour une ligne de document), `ajouts` (`aj_<n>`, 20 au plus, ajoutés à ce passage seulement) et `figee` (`ChecklistFigee`, posée au verdict, jamais recalculée ensuite).
- Codes neutres : `EtatPoint` `fait | manque | na` ; `RubriqueMep` ; décisions `validee | validee_sous_reserve | reportee | rejetee`. Les lignes (`LigneChecklist`) et compteurs sont **calculés** par `ficheDePassage` (domaine pur) ; le front n'affiche que `LigneVue.marquable` et `FicheVue.gestes`, servis par le même `peutMarquer` que le contrôle des commandes.
- `ReserveVerdict` (libellé, responsable `PersonneDesignee`, échéance ISO, 20 au plus) devient une action de la séance (instance) liée à la release.

## Wizards du porteur (UX-E40, LLD `docs/lld/wizards-porteur-serveur.md`, 18 décembre 2026)

- **Jours productifs : un seul paramètre**, `Exercice.joursProductifsEtpAn` (défaut **210**), lu par `joursProductifsTrimestre` (52,5 j). `JOURS_PRODUCTIFS_TRIMESTRE` (domaine), la constante du wizard et `ParametresCaf.joursProductifsTrimestre` sont retirés ; `chargeDesEquipes` reçoit les jours du trimestre en paramètre.
- **Budget du lot** : `LotInitiative.budget` (`MontantEuros`, nullable, montant simple sans nature ni source), clé de l'extension Budget (`CLES_BUDGET_LOT`). **Build servi** (`buildDeInitiative`) : `Σ budgets` des lots actifs quand tous en ont un (`origine: lots`), sinon le build saisi (`origine: saisi`, `lotsSansBudget`). Une écriture qui change les lots réaligne le build dans la même version. Sans lot, le budget saisi à l'étape Planning est le build (aucune saisie de charge en jours).
- **Charge des équipes** (une seule fonction, Roadmap et wizard) : jours d'un lot = `chargeJh` saisi, sinon charge interne de son budget (`chargeInterne`), sinon part de la charge budgétaire de l'initiative, sinon 1 ETP ; sans lot : charge interne du build. Capacité = `personnes × joursProductifsTrimestre`.
- **Prévisions par trimestre** proposées (`proposerPrevisions`), jamais stockées : la modulation reste la seule saisie (UX-E36).
- **Qualification** : `etatQualification` (`repondues`, `total`, `manquantes`, `deduites`), seule source du « n sur 10 » ; une réponse déduite ne compte que si son champ est renseigné.
- **Attendus dérivés** `qualification` et `objectifs` (porte B) ; sans porte A franchie, `attendusDeLaPreparation` ajoute en tête les attendus de la demande d'opportunité et de la porte A (`qualification`, `valeur`, `objectifs`, `complexite`, `macro_chiffrage`). `reference.genre` du chiffrage : `porte_a | estimation_initiale`.
- **Directions** : `parametrage/directions.yaml` (`{ code, libelle, active }`, 60 au plus) ; `Initiative.sponsor` reste un texte (une valeur hors liste est signalée, `sponsor_hors_liste`).
- **Séances** : `delaiInscriptionJours` par type d'instance (défaut 7), `Instance.limiteInscription` (surcharge, nullable) ; `SeancePossibleVue.limiteInscription` et `inscriptionsCloses` servis.
