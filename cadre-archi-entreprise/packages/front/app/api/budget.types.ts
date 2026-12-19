import type { OrigineTjm, TjmGlobalApi, TjmResolusApi } from './tjm.types'
import type { AlerteLigneApi, PrioriteGrille, StatutBudgetGrille } from '~/utils/grille'
import type { NomsApi } from '~/utils/personnes'
import type { NiveauValeurApi, NotesValeurApi } from '~/utils/valeur'

/**
 * Types de réponse de l'API du domaine budget (exercice, snapshots, passage d'exercice, chiffrage d'une initiative). Le front n'importe pas le domaine : ces types
 * décrivent ce que `GET /budget/*` rend, le serveur reste l'autorité. Aucune règle ici. Déplacés de `utils/budget.ts` et `utils/passage.ts` (LLD clients d'API, étape 6).
 */
export type ResumeExerciceApi = { id: string; titre: string; annee: number; debutMois: number; statut: string }
/** `GET /budget/exercices` : les exercices (du plus récent au plus ancien), `peutCreer` (annoncé même sans exercice) et l'exercice qu'ouvre la page de la campagne par défaut. */
export type ListeExercicesApi = { exercices: readonly ResumeExerciceApi[]; peutCreer: boolean; campagneParDefaut: string | null }

/** Ligne d'une enveloppe saisie en lignes (UX-E04-F21) : nature capex par défaut, montant en euros. */
export type LigneEnveloppeApi = { libelle: string | null; nature: NatureMontant; montant: number }
/** `enveloppeLignes` est absent d'un serveur d'avant UX-E04-F21 (lu comme vide) ; le total reste `enveloppe`, calculé par le serveur. */
export type ParametresPortefeuilleApi = { portefeuille: string; enveloppe: number | null; enveloppeLignes?: readonly LigneEnveloppeApi[] }
export type FonctionTransverseApi = { code: string; libelle: string | null; pourcentage: number; capaciteEtp: number | null; active: boolean }
export type ExerciceApi = {
  id: string
  type: 'exercice'
  statut: string
  annee: number
  debutMois: number
  titre: string
  enveloppe: number | null
  /** UX-E04-F21 : option de saisie en lignes et lignes de l'enveloppe globale (absentes d'un serveur d'avant : option fausse, aucune ligne). */
  ventilation?: boolean
  enveloppeLignes?: readonly LigneEnveloppeApi[]
  fraisStructure: number | null
  runExistant: number | null
  joursProductifsEtpAn: number
  accompagnementExternePct: number
  plafondMonteeChargePct: number
  coutIntegrationEtpJours: number
  portefeuilles: readonly ParametresPortefeuilleApi[]
  transverses: readonly FonctionTransverseApi[]
}

export type LignePortefeuilleApi = {
  portefeuille: string
  enveloppe: number | null
  surReserve: boolean
  reference: number | null
  runNouveau: number
  referenceApresRun: number | null
  tjEffectif: number
  /** UX-E34 : les deux TJM résolus du portefeuille par le serveur, avec leur origine (l'externe est nul tant que le global n'est pas saisi). */
  tjm: TjmResolusApi
  capaciteEtp: number | null
  reliquatsEngages: number
}
export type AlerteExerciceApi =
  | { code: 'enveloppes_depassent_disponible'; somme: number; disponible: number }
  | { code: 'portefeuille_inconnu'; portefeuille: string }
  | { code: 'portefeuille_sans_parametres'; portefeuille: string }
  | { code: 'disponible_negatif'; disponible: number }
export type SyntheseExerciceApi = {
  detail: { enveloppe: number | null; fraisStructure: number; runExistant: number; reliquatsEngages: number; disponible: number | null }
  sommeEnveloppes: number
  reserve: number | null
  portefeuilles: readonly LignePortefeuilleApi[]
  transversesActives: readonly FonctionTransverseApi[]
  joursProductifsTrimestre: number
  trimestres: readonly string[]
  alertes: readonly AlerteExerciceApi[]
}
/** Consommation de la référence (enveloppe, ou réserve) par le demandé, calculée par le serveur : niveau, part en % et écart au-delà. */
export type NiveauConsommation = 'depasse' | 'attention' | 'ok'
export type ConsommationApi = { niveau: NiveauConsommation; pourcent: number; ecart: number }
/** Chiffres de l'écran Paramètres que la synthèse ne porte pas ; les champs de capacité sont absents sans l'extension Capacité. */
export type ComplementsExerciceApi = {
  reliquatsInitiatives: number
  chargesFixes: number
  /** Disponible ÷ 12, calculé par le serveur ; nul sans enveloppe globale. */
  disponibleParMois: number | null
  demande: number
  runNouveau: number
  portefeuilles: Readonly<Record<string, { demande: number; consommation: ConsommationApi | null; capaciteJh?: number; capaciteJhTrimestre?: number; capaciteEuros?: number }>>
  capacite?: { etp: number; jh: number; jhTrimestre: number; euros: number }
  transverses: { pourcentage: number; poolEtp?: number; chargeEtp?: number; parFonction: Readonly<Record<string, { chargeEtp?: number; depasse?: boolean }>> }
}
export type LectureExerciceApi = {
  exercice: ExerciceApi
  empreinte: string
  /** Exercice ouvert et rôle permettant la saisie : annoncé par le serveur. */
  modifiable: boolean
  synthese: SyntheseExerciceApi
  complements: ComplementsExerciceApi
  /** UX-E04-F10 : le run repris à l'ouverture de l'exercice (nul pour un exercice créé à la main). */
  reprise: RepriseApi | null
  /** Rôle de l'architecte et exercice ouvert : le passage à l'exercice suivant est possible (le serveur revalide). */
  peutPasser: boolean
  /** UX-E34 : les TJM de l'exercice viennent du Paramétrage ; `fige` quand une photo (clôture ou conversion) fait foi. */
  tjm: { fige: boolean; raison: 'cloture' | 'conversion' | null; le: string | null; global: TjmGlobalApi; parametrage: TjmGlobalApi; peutHeriter: boolean }
}

export type NatureMontant = 'capex' | 'opex'
export type SourceMontant = 'interne' | 'externe'
export type SousEnveloppeApi = { libelle: string | null; montant: number; nature: NatureMontant; source: SourceMontant }
export type RunApi = { annuel: number; debut: 'livraison' | 'demarrage'; nature: 'licences' | 'tma' | 'hebergement' | 'autre' }
export type StatutBudget = 'entrant_roadmap' | 'qualifiee' | 'engagee' | 'non_retenue'
export type CompositionApi = { interne: number; externe: number; accompagnement: number; capex: number; opex: number; chargeInterneEuros: number }
export type TrimestreMontantsApi = {
  trimestre: string
  build: number
  run: number
  total: number
  chargeInterneEuros: number
  chargeInterneJh: number
  chargeInterneEtp?: number
  transverses: readonly { code: string; jh: number; etp?: number }[]
}
export type AlerteMontantsApi =
  | { code: 'sans_trimestre' }
  | { code: 'statut_budget_incoherent'; statut: StatutBudget }
  | { code: 'transverse_inconnue'; fonction: string }
export type MontantsInitiativeApi = {
  initiative: string
  chiffree: boolean
  provisoire: boolean
  debutEffectif: string | null
  dureeReference: number
  dureeEffective: number
  etalee: boolean
  finEffective: string | null
  debutRun: string | null
  coutSaisi: number
  accompagnement: { demande: number; alloue: number; nature: NatureMontant }
  coutTotalDemande: number
  coutTotalAlloue: number
  /** `demandé − alloué`, signé : négatif quand le coût alloué dépasse le demandé (hausse actée). */
  reduction: number
  sousEnveloppesAllouees: readonly SousEnveloppeApi[]
  partAnterieure: number
  buildExercice: number
  report: number
  runExercice: number
  totalExercice: number
  compositionExercice: CompositionApi
  phasage: readonly { trimestre: string; build: number }[]
  trimestresExercice: readonly TrimestreMontantsApi[]
  statutBudget: StatutBudget | null
  alertes: readonly AlerteMontantsApi[]
}
export type ComplementsInitiativeApi = {
  tj: number
  /** UX-E34 : niveau dont vient le TJ interne de l'initiative. */
  tjOrigine: OrigineTjm
  tjTransverse: number
  joursProductifsTrimestre: number
  accompagnementPct: number
  composition: { interne: number; externe: number; accompagnement: number; capex: number; opex: number }
  partsExercice: { sousEnveloppes: readonly number[]; accompagnement: number }
  chargeInterne: { euros: number; jh: number }
  transverses: readonly { code: string; pourcentage: number; surcharge: boolean; euros: number; jh: number }[]
  /** Lignes affichées : architecture, sécurité et fonctions surchargées seules, les autres regroupées (`codes`). */
  transversesAffichees: readonly { codes: readonly string[]; pourcentage: number; surcharge: boolean; euros: number; jh: number }[]
  totalTransverses: { pourcentage: number; euros: number; jh: number }
  phasage: {
    trimestres: readonly { trimestre: string; dansExercice: boolean; build: number; run: number }[]
    parTrimestre: number
    bornes: { exercice: BornesApi | null; report: BornesApi | null }
  }
  chargeExercice: { jh: number; pic: { jh: number; etp?: number } }
  /** Ce que l'utilisateur peut saisir sur cette initiative (annoncé par le serveur). */
  droits: { chiffrer: boolean; statuer: boolean }
  /** Tableau des sous-enveloppes (UX-E04-F20, RV6) : deux découpages du coût, par colonne, calculés par le domaine ; vide sans coût. */
  tableau: readonly LigneSousEnveloppesApi[]
  /** UX-E36 : la même lecture que `GET /budget/initiatives/:id/landing` (l'en-tête y lit la part projetée et le dépassement). */
  atterrissage?: LectureAtterrissageApi
}
export type LigneSousEnveloppesApi = { ligne: 'capex' | 'opex' | 'total_nature' | 'interne' | 'externe' | 'total_realisation' | 'accompagnement' | 'transverses'; total: number; anterieur: number; exercice: number; report: number }
export type BornesApi = { debut: string; fin: string }
// --- Consommé et atterrissage d'une initiative (UX-E36) : réponses de `GET /budget/initiatives/:id/landing`, rien n'est recalculé ici ---

export type GesteAtterrissageApi = { permis: boolean; raison: string | null }
export type LigneAtterrissageApi = { trimestre: string; prevu: number; module: number | null; consomme: number | null; ecart: number | null; etat: 'clos' | 'en_cours' | 'a_venir' }
export type RallongeAtterrissageApi = {
  decision: string; statut: string; montant: number; capex: number; opex: number; justification: string; demandeLe: string; demandePar: string; budgetSiAccordee: number; ecartSiAccordee: number
}
export type LectureAtterrissageApi = {
  budget: number; consomme: number; atterrissage: number; ecart: number; releves: number; restants: number; finProjetee: string | null
  trimestres: readonly LigneAtterrissageApi[]
  dernierReleve: { trimestre: string; euros: number; le: string; par: string } | null
  noms?: NomsApi
  etaler: { proposition: Readonly<Record<string, number>>; nonAbsorbe: number } | null
  jusquaPossibles: readonly string[]
  empreinte: string
  enDepassement: boolean
  totalPrevu: number
  restantProjete: number
  /** Part projetée de l'exercice (consommé, sinon modulé, sinon prévu) ; nulle sans exercice. */
  projeteExercice?: number | null
  trimestreCourant: string
  nonRetenue: boolean
  rallonge: RallongeAtterrissageApi | null
  gestes: { relever: GesteAtterrissageApi; moduler: GesteAtterrissageApi; demanderRallonge: GesteAtterrissageApi; retirerRallonge: GesteAtterrissageApi }
}
export type LigneSuiviConsommeApi = { portefeuille: string; initiatives: number; enDepassement: number; depassement: number; marge: number }
export type SuiviConsommeApi = { exercice: string | null; portefeuilles: readonly LigneSuiviConsommeApi[]; total: Omit<LigneSuiviConsommeApi, 'portefeuille'> }

export type LectureMontantsInitiativeApi = { montants: MontantsInitiativeApi; empreinte: string; complements: ComplementsInitiativeApi }

// --- Snapshots, comparaison et arbitrages (UX-E04-F04) : réponses de `GET /budget/*`, jamais recalculées ici ---

export type NatureSnapshot = 'manuel' | 'ouverture_exercice' | 'cloture_exercice' | 'avant_restauration'
export type ResumeSnapshotApi = {
  id: string
  nom: string
  nature: NatureSnapshot
  officiel: boolean
  restaure: string | null
  horodatage: string
  auteur: string
  ageJours: number
  nbInitiatives: number
  /** Décision d'arbitrage budgétaire qui acte ce snapshot (déduite de la décision, jamais stockée dans le cliché). */
  acte: { decision: string; titre: string } | null
  /** Annoncé par le serveur (snapshot manuel de l'exercice ouvert). La restauration est retirée (RV33). */
  actable: boolean
}
export type ListeSnapshotsApi = { snapshots: readonly ResumeSnapshotApi[]; dernier: string | null; depuisDernierSnapshot: number; noms?: NomsApi }

export type ChampEcartInitiativeApi = 'priorite' | 'statutBudget' | 'coutTotalDemande' | 'coutTotalAlloue' | 'buildExercice' | 'runAnnuel' | 'campagneRetenue'
export type EcartBudgetApi =
  | { portee: 'exercice'; champ: 'enveloppe' | 'fraisStructure' | 'runExistant'; avant: number | null; apres: number | null }
  | { portee: 'portefeuille'; portefeuille: string; champ: 'enveloppe'; avant: number | null; apres: number | null }
  | { portee: 'initiative'; initiative: string; titre: string; champ: ChampEcartInitiativeApi; avant: number | string | null; apres: number | string | null }
export type InitiativeCiteeApi = { id: string; titre: string }
export type ComparaisonBudgetApi = {
  ecarts: readonly EcartBudgetApi[]
  apresLaPhoto: readonly InitiativeCiteeApi[]
  sortiesDeLaCampagne: readonly InitiativeCiteeApi[]
  synthese: { enveloppesModifiees: number; initiativesModifiees: number; buildExerciceAvant: number; buildExerciceApres: number }
}
export type ComparaisonSnapshotApi = { snapshot: ResumeSnapshotApi; comparaison: ComparaisonBudgetApi }
/** Porté par la décision d'arbitrage budgétaire : le différentiel est copié, la décision se lit sans le cliché. */
/** Ce que porterait l'acte d'un snapshot (`GET /budget/snapshots/:id/acte`) : le snapshot de référence et le différentiel depuis lui. */
export type PrevisualisationActeApi = {
  snapshot: ResumeSnapshotApi
  /** `decision` : la décision qui a acté la référence (nulle pour un officiel ou le plus ancien) ; la référence elle-même est nulle sans snapshot antérieur. */
  reference: { id: string; nom: string; officiel: boolean; decision: string | null } | null
  comparaison: ComparaisonBudgetApi
}
export type ArbitrageBudgetaireApi = { exercice: string; snapshot: string; depuis: string | null; comparaison: ComparaisonBudgetApi }

export type LigneArbitrageApi = {
  decision: string
  titre: string
  statut: string
  seance: { id: string; titre: string; date: string } | null
  snapshot: { id: string; nom: string; officiel: boolean }
  synthese: ComparaisonBudgetApi['synthese']
}


// --- Passage d'exercice (UX-E04-F10) : aperçu (`GET /budget/exercices/:id/passage`), résultat de `ouvrirExerciceSuivant` et run repris ---

export type EtatPassageApi = 'a_ouvrir' | 'deja_ouvert' | 'suivant_existant'
export type AlertePassageApi = 'enveloppes_a_saisir' | 'a_placer_restantes' | 'snapshot_cloture_existant'
export type RunBasculeApi = { initiative: string; titre: string; nature: string; annuel: number }
export type PassageExerciceApi = {
  depuis: string
  suivant: string
  annee: number
  etat: EtatPassageApi
  parametres: {
    debutMois: number
    fraisStructure: number | null
    joursProductifsEtpAn: number
    accompagnementExternePct: number
    plafondMonteeChargePct: number
    coutIntegrationEtpJours: number
    portefeuilles: readonly { code: string }[]
    transverses: readonly { code: string; pourcentage: number; capaciteEtp: number | null }[]
  }
  run: { reconduit: number; bascule: readonly RunBasculeApi[]; parNature: readonly { nature: string; annuel: number }[]; runExistantSuivant: number }
  engagesReconduits: readonly { initiative: string; titre: string; portefeuille: string | null; resteAFaire: number; partSuivant: number; auDela: number }[]
  projetes: readonly { initiative: string; titre: string; resteAFaire: number }[]
  nonRetenues: readonly { initiative: string; titre: string }[]
  alertes: readonly AlertePassageApi[]
}
export type ResultatOuvertureApi = { suivant: string; dejaOuvert: boolean; snapshotCloture: string | null; snapshotOuverture: string | null; passage: PassageExerciceApi }
export type RepriseApi = { depuis: string; runExistantReconduit: number; runBascule: readonly RunBasculeApi[] }

/** Décision rendue par `acterSnapshot`, avec le différentiel qu'elle porte. */
export type DecisionActee = { id: string; titre: string; arbitrageBudgetaire?: ArbitrageBudgetaireApi | null }

// --- Saisies de l'exercice (page Budget) : champs écrits par chaque commande, tels que le serveur les accepte ---

/** Champs de `definirParametresExercice` : une clé absente est inchangée, `null` efface (enveloppe, frais de structure, run existant). */
export type ChampsParametresExercice = Partial<{
  enveloppe: number | null
  enveloppeLignes: readonly LigneEnveloppeApi[]
  ventilation: boolean
  fraisStructure: number | null
  runExistant: number | null
  joursProductifsEtpAn: number
  accompagnementExternePct: number
  plafondMonteeChargePct: number
  coutIntegrationEtpJours: number
  debutMois: number
}>
/** Champs de `definirParametresPortefeuilleExercice` : le portefeuille, puis ce qui change. */
export type ChampsParametresPortefeuille = { portefeuille: string } & Partial<{ enveloppe: number | null; enveloppeLignes: readonly LigneEnveloppeApi[] }>
/** Champs de `definirFonctionTransverse` : le code, puis ce qui change. */
export type ChampsFonctionTransverse = { code: string } & Partial<{ libelle: string | null; pourcentage: number; capaciteEtp: number | null; active: boolean }>
/**
 * Une saisie de la page Budget : la commande et ses champs, sans l'exercice ni l'empreinte (la page les joint). Une union de couples :
 * le compilateur relie la commande à ses champs.
 */
export type SaisieExercice =
  | ['definirParametresExercice', ChampsParametresExercice]
  | ['definirParametresPortefeuilleExercice', ChampsParametresPortefeuille]
  | ['definirFonctionTransverse', ChampsFonctionTransverse]
  | ['heriterTjmExercice', Record<never, never>]

// --- Entrées des commandes de clôture et de revue, filtres de l'historique ---

/** Clôture : l'empreinte de l'aperçu, le titre de la décision, puis la séance et le motif (omis quand ils sont vides). */
type ChampsCloture = { empreinte: string; titre: string; seance?: string; motif?: string }
export type EntreeCloturerCampagne = { campagne: string } & ChampsCloture
export type EntreeCloturerExercice = { exercice: string } & ChampsCloture
/** Revue du reste à faire d'une initiative engagée. `campagne` omise hors campagne ; `featuresLivreesPct` nul efface la valeur. */
export type EntreeReviserResteAFaire = {
  id: string; empreinte: string; exercice: string; campagne?: string; resteAFaire: number; dureeRestante: number; featuresLivreesPct?: number | null; motif?: string
}
/** Filtres de l'historique de la campagne ; `depuis` est un instant ISO. */
export type FiltresHistoriqueExercice = { objet?: string; auteur?: string; depuis?: string }


// --- Types déplacés de `utils/exercice-campagnes.ts` ---

export type PeriodeCampagneApi = 'annuelle' | 't1' | 't2' | 't3' | 't4' | 's1' | 's2'
export type EtatCampagneApi = 'en_cours' | 'cloturee'

export type PortefeuilleCampagneApi = { portefeuille: string; enveloppe: number | null; passe: number; base: number | null; retenu: number; ecart: number | null }
/** Pourquoi une case de la fiche est grisée (donné par le serveur). */
export type RaisonCaseApi = 'exercice_clos' | 'initiative_close' | 'retenue_dans_campagne' | 'reliquat_engage' | 'campagne_inconnue' | 'regle_retenue' | 'droit_manquant'

export type SynthesePeriodeApi = {
  campagne: string
  periode: PeriodeCampagneApi
  nature: 'annuelle' | 'periode'
  etat: EtatCampagneApi
  trimestres: readonly string[]
  base: number | null
  retenu: number
  ecart: number | null
  annuelle: { retenu: number; projete: number; resteAAffecter: number | null } | null
  portefeuilles: readonly PortefeuilleCampagneApi[]
}
export type AtterrissageApi = {
  disponible: number | null
  engage: number
  restant: number
  sansEnveloppe: number
  reserve: number | null
  reserveComptee: number | null
  total: number | null
  ecart: number | null
  /** Écart rapporté au disponible (0,1 = +10 %), calculé par le serveur. */
  ecartPart: number | null
  projection: number
}
export type PeriodeAOuvrirApi = {
  campagne: string
  periode: PeriodeCampagneApi
  trimestres: readonly string[]
  portefeuilles: readonly { portefeuille: string; base: number | null }[]
  base: number | null
}
export type LecturePortefeuilleApi = {
  portefeuille: string
  enveloppe: number | null
  campagne: string | null
  periode: PeriodeCampagneApi | null
  base: number | null
  retenu: number
  ecart: number | null
  projete: number
  atterrissage: number
  ecartAtterrissage: number | null
}
export type EcartMontantBudgetApi = { etat: 'sans_reference' | 'dedans' | 'depasse'; depassement: number; reste: number | null }
export type ChiffresPortefeuilleApi = { portefeuille: string; enveloppe: number | null; retenu: number; projete: number; arbitre: number; ecart: EcartMontantBudgetApi; atterrissageAuDessus?: number; entete: EnteteBandeApi }
/** Synthèse budgétaire unique du serveur : tous les écrans la lisent, aucun ne recalcule. */
export type ChiffresBudgetApi = {
  disponible: number | null; enveloppes: number | null; retenu: number; projete: number; arbitre: number; ecart: EcartMontantBudgetApi
  portefeuilles: readonly ChiffresPortefeuilleApi[]; portefeuillesEnDepassement: number; nonRetenues: number; entete: EnteteBandeApi
}
export type SynthesesCampagnesApi = {
  budget: ChiffresBudgetApi
  exercice: string
  disponible: number | null
  campagnes: readonly SynthesePeriodeApi[]
  atterrissage: AtterrissageApi
  aOuvrir: readonly PeriodeAOuvrirApi[]
  portefeuilles: readonly LecturePortefeuilleApi[]
  dernierTraite: number
  /** Ordre des lignes du tableau des campagnes (campagnes et prévues confondues), donné par le serveur. */
  ordre: readonly string[]
}
export type ApercuOuvertureApi = {
  campagne: string
  periode: PeriodeCampagneApi
  trimestres: readonly string[]
  proposes: readonly string[]
  portefeuilles: readonly string[]
  enveloppes: number | null
  passe: number
  base: number | null
  mois: number
  moisRestants: number
  disponible: number | null
  conflit: { code: string; campagne: string | null; portefeuille: string | null } | null
}

// --- Types déplacés de `utils/grille-campagne.ts` ---

export type GroupeGrilleCampagneApi = 'engagees_avant' | 'retenues' | 'a_arbitrer_dabord' | 'autres' | 'retenues_ou_projetees' | 'ni_retenues_ni_projetees'
export type ColonneTriCampagne = 'initiative' | 'titre' | 'portefeuille' | 'priorite' | 'demarrage' | 'build'
export type CriteresCampagneApi = {
  affichage: 'classique' | 'portefeuille'
  tri: { colonne: ColonneTriCampagne; sens: 'asc' | 'desc' } | null
  /** Vue de l'étape (UX-E08-F04) : absente = la matrice Coût × valeur, vue principale de l'écran ; `?presentation=grille` pour la grille. Propre à la page, jamais envoyée à la grille. */
  presentation?: 'cout_valeur' | 'grille'
  /** Filtre portefeuille de la vue Coût × valeur (`?portefeuille=`), absent = tous ; le serveur ignore un code inconnu. */
  portefeuille?: string
}

export type LigneGrilleCampagneApi = {
  initiative: string
  titre: string
  portefeuille: string | null
  empreinte: string
  priorite: PrioriteGrille
  statutBudget: StatutBudgetGrille
  reliquat: boolean
  datee: boolean
  demarrage: string | null
  souhaite: string | null
  buildExercice: number
  buildNominal: number
  plafondBuild: number
  etalee: boolean
  partPeriode: number | null
  cumul: number | null
  auDela: boolean
  dedans: boolean
  choix: { nature: 'case' | 'engagee' | 'retenue'; coche: boolean; campagne: string | null }
  alertes: readonly AlerteLigneApi[]
  dependancesNonTenues: readonly string[]
  annotation: string | null
  modifiable: { choix: boolean; retention: boolean; priorite: boolean; planification: boolean; etalement: boolean }
  /** Annuelle : statuts proposés par la pastille, calculés par le serveur (TECH-E02-F08) ; vide pour une campagne de période. */
  choixRetention: readonly ChoixRetentionApi[]
}
export type ChoixRetentionApi = { statut: 'non_retenue' | 'retenue' | 'planifiee'; campagne: string | null; courant: boolean; indisponible: 'campagne_a_ouvrir' | 'hors_portefeuille' | null }
export type BlocGrilleCampagneApi = {
  portefeuille: string | null
  base: number | null
  retenu: number
  ecart: number | null
  /** Signal orange : atterrissage du portefeuille, `auDessus` quand le retenu tient dans la base mais que l'atterrissage la dépasse (lu du serveur). */
  atterrissage?: { total: number; ecart: number; auDessus: boolean } | null
  ventilation?: VentilationPeriodeApi | null
  groupes: readonly { groupe: GroupeGrilleCampagneApi; lignes: readonly LigneGrilleCampagneApi[] }[]
  ligneBase: { avant: string | null; reste: number | null } | null
}
export type GrilleCampagneApi = {
  campagne: string
  exercice: string
  periode: PeriodeCampagneApi
  nature: 'annuelle' | 'periode'
  etat: EtatCampagneApi
  trimestres: readonly string[]
  criteres: CriteresCampagneApi
  blocs: readonly BlocGrilleCampagneApi[]
  /** C1 : initiatives chiffrées mais hors campagne, avec la raison. */
  horsCampagne: readonly { id: string; titre: string; raison: 'pas_encore_instruite' }[]
  sansBudget: readonly { id: string; titre: string }[]
  atterrissage: { disponible: number | null; total: number | null; ecart: number | null }
  options: { demarrages: readonly string[] }
}

/** UX-E04-F21 : une ligne de reste (CAPEX ou OPEX) ; le montant est une valeur absolue, le signe est porté par l'état. */
export type LigneResteApi = { etat: 'dedans' | 'depasse'; montant: number }
/** UX-E04-F21 : les quatre cases du bandeau de l'annuelle, arrondies par le serveur ; `capex` et `opex` sont nuls quand l'option de ventilation est désactivée. */
export type VentilationAnnuelleApi = {
  budget: { total: number | null; capex: number | null; opex: number | null }
  retenus: { total: number; capex: number | null; opex: number | null }
  reste: { etat: 'dedans' | 'depasse' | null; total: number | null; capex: LigneResteApi | null; opex: LigneResteApi | null }
  nonRetenues: { total: number; capex: number | null; opex: number | null; nombre: number; nonChiffrees: number }
}
/** UX-E04-F21, V5 : base, retenu et écart d'une campagne de période, arrondis par le serveur ; `capex` et `opex` nuls sans l'option de ventilation. */
export type VentilationPeriodeApi = {
  base: { total: number | null; capex: number | null; opex: number | null }
  retenu: { total: number; capex: number | null; opex: number | null }
  ecart: { etat: 'dedans' | 'depasse' | null; total: number | null; capex: LigneResteApi | null; opex: LigneResteApi | null }
}
export type BandeauPeriodeApi = {
  mois: number; moisRestants: number | null; passe: number | null; initiatives: number | null; ecartPart: number | null; clotureEnFinExercice: boolean
  /** Nul pour une campagne de période ; absent d'un serveur d'avant UX-E04-F21. */
  ventilation?: VentilationAnnuelleApi | null
  /** Nul pour l'annuelle et une période clôturée ; absent d'un serveur d'avant V5. */
  ventilationPeriode?: VentilationPeriodeApi | null
  /** E5 : somme des enveloppes de portefeuille et écart du budget de l'exercice à cette somme (budget − somme) ; nul hors annuelle ou sans enveloppe. */
  enveloppesPortefeuilles?: { somme: number; ecart: number } | null
}
export type SyntheseCampagnePeriodeApi = {
  synthese: SynthesePeriodeApi
  atterrissage: AtterrissageApi & { portefeuilles: readonly { portefeuille: string | null; ecart: number | null }[] }
  bandeau: BandeauPeriodeApi
  /** La ligne de pilotage de la portée de la campagne, issue de la synthèse unique. */
  entete: EnteteBandeApi
}

// --- Types déplacés de `utils/roadmap-campagne.ts` ---

export type BlocCampagneApi = {
  initiative: string
  titre: string
  portefeuille: string | null
  priorite: 'p1' | 'p2' | 'p3'
  reliquat: boolean
  datee: boolean
  etalee: boolean
  ajustee: boolean
  debut: string
  fin: string
  colonne: number
  etendue: number
  coupeAvant: boolean
  coupeApres: boolean
  buildExercice: number
  totalExercice: number
  coutTotalAlloue: number
  coutTotalDemande: number
  report: number
  chargeInterneJhExercice: number
  dependancesNonTenues: readonly string[]
  annotation: string | null
  empreinte: string
  deplacable: boolean
  /** UX-E04-F18 : retenue sur l'exercice (bloc plein) ; sinon projetée (contour), ou « à placer » si `datee` est faux. */
  retenue: boolean
}
/** UX-E04-F18 (V18-4) : en-tête de pilotage d'une bande de portefeuille ; nul pour « sans portefeuille » et sans campagne. */
export type EnteteBandeApi = { initiatives: number; enveloppe: number | null; engage: number; projete: number; atterrissage: number; ecart: number | null }
export type BandeCampagneApi = { portefeuille: string | null; aPlacer: number; sansDate: number; entete: EnteteBandeApi | null; blocs: readonly BlocCampagneApi[] }
/** UX-E04-F18 (V18-2) : campagne servie avec la lecture (trimestres en évidence, portefeuilles d'une période). */
export type CampagneRoadmapApi = { campagne: string; nature: 'annuelle' | 'periode'; trimestres: readonly string[]; portefeuilles: readonly string[] }
export type RoadmapCampagneApi = { exercice: string; trimestres: readonly string[]; bandes: readonly BandeCampagneApi[]; campagne: CampagneRoadmapApi | null }

/** Infobulle et segments d'un trimestre (L6) : servis par le domaine, le front n'additionne, ne trie et ne filtre rien. */
export type SegmentTrimestreApi = { cle: string; genre: 'portefeuille' | 'reliquats' | 'projetees' | 'run'; portefeuille: string | null; teinte: number; valeur: number }
export type LigneInfobulleApi = { initiative: string; titre: string; valeur: number; reliquat: boolean; projetee: boolean; nature: string | null }
export type GroupeInfobulleApi = { portefeuille: string | null; teinte: number; valeur: number; lignes: readonly LigneInfobulleApi[] }
export type LigneGlobaleApi = { cle: 'run_induit' | 'accompagnement' | 'transverse'; code: string | null; valeur: number; compte: boolean; capacite: number | null; lignes: readonly LigneInfobulleApi[] }
export type InfobulleTrimestreApi = {
  /** `ecart` = total − référence (audit L11, M4) : positif au-delà du repère ou de la capacité. */
  total: number; reference: number | null; ecart: number | null; groupes: readonly GroupeInfobulleApi[]; global: readonly LigneGlobaleApi[]
  /** UX-E04-F18 (V18-5) : part des projetées (annuelle) ; nulle ailleurs. */
  projete: number | null
}
export type EntreeLegendeApi = { portefeuille: string | null; teinte: number }
export type TrimestreBudgetApi = {
  trimestre: string
  dansExercice: boolean
  runInduit: number
  total: number
  segments: readonly SegmentTrimestreApi[]
  infobulle: InfobulleTrimestreApi
}
/** UX-E04-F18 (V18-6) : portefeuille × trimestre, consommation des retenues face à la base du trimestre. */
export type CaseTableauTrimestresApi = { montant: number; reference: number | null; depasse: boolean }
export type LigneTableauTrimestresApi = { portefeuille: string | null; enveloppe: number | null; trimestres: readonly CaseTableauTrimestresApi[]; total: number }
export type RoadmapBudgetApi = {
  exercice: string
  trimestres: readonly TrimestreBudgetApi[]
  /** Repère de chaque trimestre de l'horizon (base + reliquats du trimestre), nul hors exercice ou sans base. */
  reperes: readonly (number | null)[]
  campagne: CampagneRoadmapApi | null
  tableauTrimestres: { portefeuilles: readonly LigneTableauTrimestresApi[]; total: LigneTableauTrimestresApi }
  /** `engageSuivant` : report des seules retenues sur l'exercice suivant (`anneeSuivante`), sans projetées ni run. */
  lecture: { pic: { trimestre: string; montant: number } | null; moyenne: number; engageSuivant: number; anneeSuivante: number }
  legende: readonly EntreeLegendeApi[]
}

export type SerieChargeApi = {
  portefeuille: string | null
  /** Repère de la série : la plus forte capacité staffée de l'horizon ; celle de chaque trimestre est dans `trimestres[].capaciteEtp` (équipes du Paramétrage). */
  capaciteEtp: number | null
  /**
   * `excedent` : arrondi − capacité (nul sans capacité) ; annuelle : `besoin` ne compte que les retenues, `projete` les projetées (nul ailleurs) et
   * `depasseAvecProjetees` dit si l'arrondi de besoin + projetées dépasse la capacité (audit L11, M2).
   */
  trimestres: readonly {
    trimestre: string; besoin: number; arrondi: number; capaciteEtp: number | null; depasse: boolean; excedent: number | null; projete: number | null; depasseAvecProjetees: boolean
    variation: 'montee' | 'descente' | null
  }[]
  /** Seul le pic sert à l'écran (proposition de lissage) ; le serveur sert les autres statistiques pour l'écran Capacitaire du Roadmap. */
  stats: { pic: number }
}
export type RoadmapCapacitaireApi = {
  exercice: string
  series: readonly SerieChargeApi[]
  barres: readonly { trimestre: string; segments: readonly SegmentTrimestreApi[]; infobulle: InfobulleTrimestreApi }[]
  legende: readonly EntreeLegendeApi[]
  total: SerieChargeApi
  sansCompensation: readonly { trimestre: string; surcharges: readonly string[]; sousCharges: readonly string[] }[]
  transverses: readonly { code: string; pourcentage: number; capaciteEtp: number | null; charge: readonly number[]; chargeArrondie: readonly number[]; depasse: readonly boolean[] }[]
  plafondMonteePct: number
  droits: { lisser: boolean }
  campagne: CampagneRoadmapApi | null
  lecture: { pic: { trimestre: string; besoin: number } | null; moyenne: number; engageSuivant: number; anneeSuivante: number }
}

export type DecalageApi = { initiative: string; de: string; a: string }
export type PropositionLissageApi = {
  exercice: string
  decalages: readonly DecalageApi[]
  avant: readonly SerieChargeApi[]
  apres: readonly SerieChargeApi[]
  restants: readonly { portefeuille: string; trimestres: readonly string[]; raison: 'aucun_candidat' | 'aucun_gain' | 'limite_atteinte' }[]
}
export type ResultatProposerLissageApi = { proposition: PropositionLissageApi; empreintes: Readonly<Record<string, string>>; commentaire: string | null; genereParAssistant: boolean }

// --- Types déplacés de `utils/cout-valeur.ts` ---

export type QuadrantCoutValeurApi = 'quick_wins' | 'projets_majeurs' | 'petits_gains' | 'a_questionner'
export type SituationCoutValeurApi = 'retenue' | 'projetee' | 'non_retenue'
export type NonPlaceeCoutValeurApi = { initiative: string; titre: string; portefeuille: string | null; cout: number; dedans: boolean; situation: SituationCoutValeurApi }
export type PointCoutValeurApi = NonPlaceeCoutValeurApi & { valeur: number; notes: NotesValeurApi; comptees: number; quadrant: QuadrantCoutValeurApi }
export type CoutValeurApi = {
  campagne: string
  nature: 'annuelle' | 'periode'
  portefeuilles: readonly string[]
  /** Portefeuilles de l'exercice, dans son ordre : rang de la teinte et de la forme (stables d'une campagne à l'autre). */
  ordrePortefeuilles: readonly string[]
  portefeuille: string | null
  seuilValeur: number
  medianeCout: number | null
  effectifs: Record<QuadrantCoutValeurApi, number>
  points: readonly PointCoutValeurApi[]
  nonPlacees: readonly NonPlaceeCoutValeurApi[]
}

// --- Types déplacés de `utils/fiche-arbitrage.ts` ---

export type FicheArbitrageApi = {
  initiative: string
  titre: string
  portefeuille: string | null
  exercice: string
  budget: LectureMontantsInitiativeApi
  arbitrage: {
    reliquat: boolean
    retenue: boolean
    priorite: PrioriteGrille
    statutBudget: StatutBudgetGrille
    demarrage: string | null
    souhaite: string | null
    dureeReference: number
    dureeEffective: number
    etalee: boolean
    buildExercice: number
    buildNominalExercice: number
    plafondBuildExercice: number
    report: number
    /** Coût total ajusté (le serveur le dit, arrondi compris) : la carte d'ajustement reste visible en lecture. */
    ajuste: boolean
    annotation: string | null
    alertes: readonly AlerteLigneApi[]
    dependancesNonTenues: readonly string[]
  }
  lots: readonly { id: string; titre: string; statut: string; dureeTrimestres: number | null }[]
  options: { demarrages: readonly string[]; durees: readonly number[] }
  droits: { priorite: boolean; planification: boolean; statut: boolean; etalement: boolean; ajustement: boolean; annotation: boolean; chiffrage: boolean; resteAFaire: boolean }
  /** UX-E04-F20 : cases Retenue (campagne désignée) et Projetée (annuelle), leurs droits, atterrissage de l'exercice. */
  campagne: { retenueDans: string | null; projetee: boolean; droits: { retenir: boolean; projeter: boolean }; raisons: { retenir: RaisonCaseApi | null; projeter: RaisonCaseApi | null }; choixRetention: readonly ChoixRetentionApi[]; atterrissage: { total: number | null; ecart: number | null } }
  /** UX-E08-F04 (RG-CXV-14) : niveau de valeur (valeur au dixième, quatre notes, comptées), ligne « Valeur » de l'onglet Détail. */
  valeur: NiveauValeurApi
}

export type EtatArbitrageApi = {
  coutTotalDemande: number
  coutTotalAlloue: number
  partAnterieure: number
  buildExercice: number
  buildNominalExercice: number
  plafondBuildExercice: number
  report: number
  runExercice: number
  totalExercice: number
  dureeReference: number
  dureeEffective: number
  etalee: boolean
  debutEffectif: string | null
  finEffective: string | null
}
export type ApercuArbitrageApi = { avant: EtatArbitrageApi; apres: EtatArbitrageApi; refus: string | null }

/** Revue du reste à faire (UX-E04-F14, onglet Ajuster de F20) : réponse de `GET /budget/initiatives/:id/reste-a-faire`, jamais recalculée ici. */
export type EtatResteAFaireApi = { coutTotal: number; partAnterieure: number; buildExercice: number; report: number; fin: string | null }
export type ApercuResteAFaireApi = {
  initiative: string
  exercice: string
  arrete: string
  passe: number
  dontAnterieur: number
  coutTotal: number
  resteAuBudget: number
  resteAFaire: number
  dureeRestante: number
  dureeParDefaut: number
  dureeMax: number
  debutReste: string
  parTrimestre: number
  featuresLivreesPct: number | null
  coutTotalRevu: number
  ecart: number
  /** Coût revu égal au coût alloué à l'euro près ; hausse d'au moins un euro (serveur). */
  inchange: boolean
  hausse: boolean
  /** Durées restantes proposées (1 à `dureeMax`, F14 Q3) et leur écart à la durée par défaut, rendus par le serveur. */
  durees: readonly { duree: number; ecart: number }[]
  dejaRevue: boolean
  avant: EtatResteAFaireApi
  apres: EtatResteAFaireApi
  refus: string | null
}

// --- Types déplacés de `utils/cloture-campagne.ts` ---


export type PortefeuilleBilanApi = { portefeuille: string; enveloppe: number | null; passe: number; base: number | null; retenu: number; ecart: number | null }
export type BilanCampagneApi = {
  base: number | null
  retenu: number
  ecart: number | null
  portefeuilles: readonly PortefeuilleBilanApi[]
  disponible: number | null
  atterrissage: number | null
  ecartAtterrissage: number | null
  projection: number
}
export type ClotureCampagneApi = { le: string; par: string; snapshot: string; projection: string | null; decision: string; seance: string | null; bilan: BilanCampagneApi }
export type LigneResteAFaireApi = {
  initiative: string
  titre: string
  empreinte: string
  modifiable: boolean
  /** Passé ÷ coût total (0,33 = 33 %), nul sans coût. */
  partPasse: number | null
  apercu: Omit<ApercuResteAFaireApi, 'refus'> | null
}
export type EtApresApi = {
  campagne: string
  periode: PeriodeCampagneApi
  ouverte: boolean
  portefeuilles: readonly string[]
  enveloppes: number | null
  passe: number
  base: number | null
  dejaPris: number
  marge: number | null
  atterrissage: number | null
  depasse: boolean
  /** Montant du dépassement (−marge) quand `depasse`, nul sinon (audit L11, M6). */
  depassement: number | null
}
export type BilanExerciceApi = {
  portefeuilles: readonly { portefeuille: string; enveloppe: number | null; retenu: number; atterrissage: number; ecart: number | null }[]
  reserve: { enveloppe: number; atterrissage: number | null; ecart: number | null } | null
  total: { disponible: number | null; retenu: number; atterrissage: number | null; ecart: number | null }
  /** La ligne de pilotage par portefeuille et pour l'exercice, issues de la synthèse unique. */
  entetes: readonly { portefeuille: string; entete: EnteteBandeApi }[]
  entete: EnteteBandeApi
}
export type ClotureAnnuelleApi = {
  enCours: readonly string[]
  periodes: readonly { campagne: string; portefeuilles: readonly string[]; etat: EtatCampagneApi; projection: number | null; atterrissage: number | null }[]
  definitif: boolean
  jamaisOuvertes: readonly PeriodeCampagneApi[]
  bilan: BilanExerciceApi
}
export type ApercuClotureApi = {
  synthese: SynthesePeriodeApi
  bilan: BilanCampagneApi
  fige: boolean
  cloture: ClotureCampagneApi | null
  aRevoir: readonly LigneResteAFaireApi[]
  etApres: EtApresApi | null
  annuelle: ClotureAnnuelleApi | null
  atterrissage: AtterrissageApi
  empreinte: string
  droits: { cloturer: boolean; creerSeance: boolean }
}

// --- Entrées des commandes de campagne et de lissage ---

/** Résultat de `ouvrirCampagne` et `modifierCampagne` : la campagne écrite. */
export type ResultatCampagneApi = { campagne: string }
/** Période d'une campagne (nature, mois de début et durée) ; `portefeuilles` est omis pour l'annuelle. */
export type ParametresCampagne = { nature: 'annuelle' | 'periode'; debut: number; dureeTrimestres: number; portefeuilles?: readonly string[] }
export type EntreeOuvrirCampagne = { exercice: string; empreinte: string } & ParametresCampagne
export type EntreeModifierCampagne = { campagne: string; empreinte: string } & ParametresCampagne
/** Décalages à appliquer à la roadmap de campagne : chacun porte l'empreinte de son initiative. */
export type EntreeAppliquerLissage = { exercice: string; campagne?: string; decalages: readonly (DecalageApi & { empreinte: string })[] }

// --- Saisies de l'onglet Budget d'une initiative : la commande et ses champs, sans l'initiative ni l'empreinte (l'onglet les joint) ---

export type SaisieInitiative =
  | ['definirSousEnveloppes', { sousEnveloppes: readonly SousEnveloppeApi[] }]
  | ['definirRunInitiative', { run: RunApi | null }]
  | ['definirTransversesInitiative', { transversesPct?: Readonly<Record<string, number>>; enPlus?: boolean }]
  | ['definirDemarrage', { demarrage: string | null; dureeTrimestres?: number }]
  | ['definirStatutBudget', { statut: StatutBudget | null }]

/** Onglets Planning et Budget par lot (UX-E40) : lecture calculée par le serveur (`GET /budget/initiatives/:id/planning-budget`). */
export type LotPlanningBudgetApi = {
  id: string; titre: string; parDefaut: boolean; statut: string; equipe: string | null; debut: string | null; fin: string | null; duree: number
  dependDe: string[]; avantDemarrage: boolean; capex: number; opex: number; total: number; externe: number; interne: number; accompagnement: number; transverses: number
}
export type VuePlanningBudgetApi = {
  periode: { debut: string; fin: string; duree: number } | null
  lots: LotPlanningBudgetApi[]
  build: { capex: number; opex: number; total: number; externe: number; accompagnement: number; transverses: number }
  run: { annuel: number; debut: string | null } | null
  demande: number
  etat: { demande: number; retenu: number | null; consomme: number; atterrissage: number; releves: number }
  repartition: { trimestre: string; lots: string[]; prevu: number; consomme: number | null }[]
  parAnnee: Record<string, number>
  alertes: string[]
  charge: { lot: string; equipe: string | null; tj: number; origineTj: 'equipe' | 'portefeuille' | 'global'; jours: number; etp: number; duree: number; interne: number }[]
  dureeMaxTrimestres: number
  /** Jour où le TJ a été figé (exercice clos) ; nul sur un exercice ouvert : le TJ en vigueur sert. */
  tjmFigeLe: string | null
}

export type EffetDepassementApi = { build: VuePlanningBudgetApi['build']; demande: number; charge: VuePlanningBudgetApi['charge']; periode: VuePlanningBudgetApi['periode'] }
/** Réponse de « Je dépasse » : `decision` direct (appliquée sauf simulation) ou comité (demande budgétaire créée sauf simulation). */
export type DepassementApi = {
  decision: 'direct' | 'comite'
  appliquee: boolean
  demande: string | null
  accorde: number
  demandeEnCours: boolean
  deduit: { cause: 'delai' | 'charge' | 'perimetre'; lot: string; montant: number }[]
  avisArchitecte: boolean
  decalageFin: number
  controle: { ecart: number; direct: boolean; plafondKeur: number | null; plafondPct: number | null; bloquant: 'keur' | 'pct' | 'les_deux' | null }
  avant: EffetDepassementApi
  apres: EffetDepassementApi
}

export type ReglagePlanningApi = {
  dureeMaxTrimestres: number
  seuilDepassementKeur: number | null
  seuilDepassementPct: number | null
  seuilsEffectifs: { keur: number | null; pct: number | null }
  erreur?: string | null
}

/** Les quatre causes de « Je dépasse » ; au moins une. Montants en euros, variation signée par lot. */
export type EntreeDepassementApi = {
  id: string
  motif: string
  empreinte?: string
  ajustements?: readonly { lot: string; delta: number }[]
  delais?: readonly { lot: string; trimestres: number }[]
  renforts?: readonly { lot: string; personnes: number }[]
  perimetre?: { description: string; cout: number; lot?: string; nouvelleApplication?: boolean; donneesSensibles?: boolean }
  simuler?: boolean
}
