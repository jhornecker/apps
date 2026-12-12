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
export type ParametresPortefeuilleApi = { portefeuille: string; enveloppe: number | null; enveloppeLignes?: readonly LigneEnveloppeApi[]; tj: number | null }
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
  tjInterne: number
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
}
export type LigneSousEnveloppesApi = { ligne: 'capex' | 'opex' | 'total_nature' | 'interne' | 'externe' | 'total_realisation' | 'accompagnement'; total: number; anterieur: number; exercice: number; report: number }
export type BornesApi = { debut: string; fin: string }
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
export type ListeSnapshotsApi = { snapshots: readonly ResumeSnapshotApi[]; dernier: string | null; depuisDernierSnapshot: number }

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
    tjInterne: number
    joursProductifsEtpAn: number
    accompagnementExternePct: number
    plafondMonteeChargePct: number
    coutIntegrationEtpJours: number
    portefeuilles: readonly { code: string; tj: number | null }[]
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
  tjInterne: number
  joursProductifsEtpAn: number
  accompagnementExternePct: number
  plafondMonteeChargePct: number
  coutIntegrationEtpJours: number
  debutMois: number
}>
/** Champs de `definirParametresPortefeuilleExercice` : le portefeuille, puis ce qui change. */
export type ChampsParametresPortefeuille = { portefeuille: string } & Partial<{ enveloppe: number | null; enveloppeLignes: readonly LigneEnveloppeApi[]; tj: number | null }>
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

