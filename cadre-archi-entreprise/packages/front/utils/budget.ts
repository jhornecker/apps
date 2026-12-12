/**
 * Extension Budget (UX-E04) : types des réponses de l'API et mise en forme des montants. Le front n'importe pas le domaine : ces types
 * décrivent ce que `GET /budget/*` rend. Aucune règle de gestion ici : tout chiffre vient du serveur, ce fichier ne fait que le
 * présenter (formats, conversions d'unité de saisie, part d'une barre).
 */
import type { ActionConfig } from '~/utils/actions'
import type { RepriseApi } from '~/utils/passage'
import { trimestresDesAnnees } from '~/utils/trimestres'

// --- Réponses de l'API ---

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

/** Année d'un exercice, lue de son ID (`EXE-2027` → 2027) : sert aux libellés « build 2027 » quand la page ne la porte pas. */
export const anneeDeExercice = (id: string): number | undefined => {
  const m = /^EXE-(\d{4})$/.exec(id)
  return m === null ? undefined : Number(m[1])
}

/** Ordre d'affichage des priorités (flèche ↑ quand l'initiative monte) : une présentation, la valeur vient du serveur. */
const ORDRE_PRIORITE: readonly string[] = ['p1', 'p2', 'p3']

/** Écart entre deux montants en euros, en K€ avec son signe (« +50 », « −146 », « 0 ») ; vide si une des valeurs manque. */
type ValeurEcart = number | string | null
export const ecartK = (avant: ValeurEcart, apres: ValeurEcart, f: Formateur): string => {
  if (typeof avant !== 'number' || typeof apres !== 'number') return ''
  const k = Math.round(apres / 1_000) - Math.round(avant / 1_000)
  if (k === 0) return f.t('budget.comparaison.zero')
  return f.t(k > 0 ? 'budget.comparaison.plus' : 'budget.comparaison.moins', { valeur: f.n(Math.abs(k), 'entier') })
}
/** Écart du build de la campagne entre deux valeurs, en K€ avec son unité et son signe (« −390 k€ ») ; « — » s'il n'a pas bougé. */
export const ecartBuild = (avant: number, apres: number, f: Formateur): string => {
  if (avant === apres) return f.t('socle.cellule.vide')
  return f.t(apres > avant ? 'budget.arbitrages.build_plus' : 'budget.arbitrages.build_moins', { valeur: formaterMontantK(Math.abs(apres - avant), f) })
}
/** Sens d'un écart, pour sa couleur : `plus`, `moins` ou rien (priorité, statut, valeur absente). */
export const sensEcart = (avant: number | string | null, apres: number | string | null): 'plus' | 'moins' | undefined => {
  if (typeof avant !== 'number' || typeof apres !== 'number') return undefined
  return apres > avant ? 'plus' : apres < avant ? 'moins' : undefined
}
/** Flèche d'une priorité qui change (↑ monte, ↓ descend) ; vide pour tout autre champ. */
export const flechePriorite = (avant: number | string | null, apres: number | string | null, f: Formateur): string => {
  if (typeof avant !== 'string' || typeof apres !== 'string') return ''
  const a = ORDRE_PRIORITE.indexOf(avant)
  const b = ORDRE_PRIORITE.indexOf(apres)
  if (a < 0 || b < 0 || a === b) return ''
  return f.t(b < a ? 'budget.comparaison.monte' : 'budget.comparaison.baisse')
}

/** Lecture du chiffrage d'une initiative sur l'exercice demandé, à défaut celui que le serveur désigne (`campagneParDefaut`) ; `null` si aucun exercice n'existe. */
export const lireBudgetInitiative = async (
  api: { lire: <T>(chemin: string) => Promise<T> },
  id: string,
  exerciceId?: string,
): Promise<{ exercice: ResumeExerciceApi; lecture: LectureMontantsInitiativeApi } | null> => {
  const { exercices, campagneParDefaut } = await api.lire<ListeExercicesApi>('budget/exercices')
  // Un exercice demandé qui n'existe pas (lien périmé) : celui que le serveur désigne.
  const exercice = exercices.find((x) => x.id === exerciceId) ?? exercices.find((x) => x.id === campagneParDefaut)
  if (exercice === undefined) return null
  const lecture = await api.lire<LectureMontantsInitiativeApi>(`budget/initiatives/${encodeURIComponent(id)}/montants?exercice=${encodeURIComponent(exercice.id)}`)
  return { exercice, lecture }
}

// --- Codes neutres affichés en pastilles et listes (libellés dans `budget.*`) ---

export const NATURES_MONTANT: readonly NatureMontant[] = ['capex', 'opex']
export const SOURCES_MONTANT: readonly SourceMontant[] = ['interne', 'externe']
export const NATURES_RUN: readonly RunApi['nature'][] = ['licences', 'tma', 'hebergement', 'autre']
export const DEBUTS_RUN: readonly RunApi['debut'][] = ['livraison', 'demarrage']
export const STATUTS_BUDGET: readonly StatutBudget[] = ['entrant_roadmap', 'qualifiee', 'engagee', 'non_retenue']

// --- Montants ---

/**
 * Ce qu'il faut de vue-i18n pour formater : `n` (formats nommés de `i18n/options.ts`) et `t` (unités dans la locale, `budget.format.*`).
 * Les fonctions ci-dessous sont pures : le composable `useFormatBudget` leur donne le formateur de la langue courante.
 */
export type Formateur = {
  readonly n: (valeur: number, format: string) => string
  readonly t: (cle: string, parametres?: Record<string, unknown>) => string
}

const FORMAT_DECIMALES: Readonly<Record<number, string>> = { 0: 'entier', 1: 'decimal1', 2: 'decimal' }

/** Nombre à `decimales` décimales au plus (0, 1 ou 2) : ETP, j/h, montants en k€. */
export const formaterNombre = (v: number, f: Formateur, decimales = 2): string => f.n(v, FORMAT_DECIMALES[decimales] ?? 'decimal')

/**
 * Montant en euros, lisible : « 2,21 M€ » dès un million (deux décimales au plus), « 895 k€ » dès mille, « 850 € » en dessous.
 * Les unités viennent de la locale (`budget.format.montant_m`, `_k`, `_e`) ; une seule implémentation (le domaine et l'API rendent des euros).
 */
export const formaterMontant = (euros: number, f: Formateur): string => {
  const abs = Math.abs(euros)
  if (abs >= 1_000_000) return f.t('budget.format.montant_m', { valeur: f.n(euros / 1_000_000, 'decimal') })
  if (abs >= 1_000) return f.t('budget.format.montant_k', { valeur: f.n(Math.round(euros / 1_000), 'entier') })
  return f.t('budget.format.montant_e', { valeur: f.n(Math.round(euros), 'entier') })
}

/**
 * Montant dans sa devise (celle que le serveur annonce : coût de build ou de run d'une initiative), sans décimale : « 120 000 € ».
 * Distinct de `formaterMontant`, qui abrège en k€ ou M€ pour le budget ; `n` est le formateur de nombres de la langue courante.
 */
export const formaterMontantDevise = (valeur: number, devise: string, n: (valeur: number, options: Intl.NumberFormatOptions) => string): string =>
  n(valeur, { style: 'currency', currency: devise, maximumFractionDigits: 0 })

/** Montant d'un tableau « en k€ » : le nombre seul, sans unité (l'unité est dans l'en-tête), avec séparateur de milliers. */
export const formaterK = (euros: number, f: Formateur): string => f.n(Math.round(euros / 1_000), 'entier')

/** Montant toujours en k€, unité comprise (« 1 250 k€ ») : pour une phrase ou un total isolé. */
export const formaterMontantK = (euros: number, f: Formateur): string => f.t('budget.format.montant_k', { valeur: formaterK(euros, f) })

/** Les montants se saisissent en k€ ; l'API reçoit des euros entiers. */
export const kVersEuros = (k: number): number => Math.round(k * 1_000)
export const eurosVersK = (euros: number | null): number | null => (euros === null ? null : euros / 1_000)

// --- Trimestres (`2027-T3`) ---

/** Trimestres proposés pour un démarrage : l'année avant l'exercice, l'exercice et les deux suivantes. */
export const trimestresDemarrage = (anneeExercice: number): readonly string[] =>
  trimestresDesAnnees([anneeExercice - 1, anneeExercice, anneeExercice + 1, anneeExercice + 2])

/** « + Fonction » : crée une fonction transverse (code, libellé facultatif, % du build) ; l'empreinte de la lecture est jointe au corps. */
export const actionFonctionTransverse = (empreinte: string): ActionConfig => ({
  cle: 'ajouter_fonction_transverse',
  commande: 'definirFonctionTransverse',
  roles: ['architecte', 'decideur'],
  constantes: { empreinte },
  champs: [{ cle: 'code', kind: 'texte', requis: true, exemple: 'qualite' }, { cle: 'libelle', kind: 'texte' }, { cle: 'pourcentage', kind: 'nombre', requis: true }],
})

/** Corps de commande d'une saisie : l'identifiant et l'empreinte de la dernière lecture, puis les champs saisis. */
export const corpsSaisie = (id: string, empreinte: string, champs: Record<string, unknown>): Record<string, unknown> => ({ id, empreinte, ...champs })

/** « Prendre un snapshot » : l'exercice est l'objet de l'action, le nom est prérempli par l'écran (« Snapshot du 08/01 »). */
export const actionPrendreSnapshot = (nomParDefaut: string): ActionConfig => ({
  cle: 'prendre_snapshot',
  commande: 'prendreSnapshot',
  roles: ['architecte', 'decideur'],
  champId: 'exercice',
  champs: [{ cle: 'nom', kind: 'texte', requis: true, defaut: nomParDefaut }],
})

/** Mois de début d'un exercice (codes ; libellés dans `choix.mois_debut_exercice`) : le serveur n'accepte que ceux-là. */
export const MOIS_DEBUT_EXERCICE = ['1', '4', '7', '10'] as const

/** « Ouvrir un exercice » : l'année proposée est celle qui suit le dernier exercice ; le serveur valide (année, doublon, rôle). */
export const actionOuvrirExercice = (anneeParDefaut: number): ActionConfig => ({
  cle: 'ouvrir_exercice',
  commande: 'creerExercice',
  roles: ['architecte', 'decideur'],
  champs: [
    { cle: 'annee', kind: 'nombre', requis: true, defaut: String(anneeParDefaut) },
    { cle: 'titre', kind: 'texte', requis: true },
    { cle: 'debutMois', kind: 'choix', espace: 'mois_debut_exercice', options: MOIS_DEBUT_EXERCICE, numerique: true },
  ],
  erreurs: { objet_deja_existant: 'budget.ouvrir_exercice.deja_existant' },
})

/** Année proposée à l'ouverture : celle qui suit le dernier exercice de la liste, sinon l'année suivante de l'horloge. */
export const anneeSuivante = (exercices: readonly ResumeExerciceApi[], maintenant: Date): number =>
  exercices.length === 0 ? maintenant.getUTCFullYear() + 1 : Math.max(...exercices.map((x) => x.annee)) + 1
