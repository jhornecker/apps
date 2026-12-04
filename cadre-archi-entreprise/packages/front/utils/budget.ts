/**
 * Extension Budget (UX-E04) : types des réponses de l'API et mise en forme des montants. Le front n'importe pas le domaine : ces types
 * décrivent ce que `GET /budget/*` rend. Aucune règle de gestion ici : tout chiffre vient du serveur, ce fichier ne fait que le
 * présenter (formats, conversions d'unité de saisie, part d'une barre).
 */
import type { ActionConfig } from '~/utils/actions'

// --- Réponses de l'API ---

export type ResumeExerciceApi = { id: string; titre: string; annee: number; debutMois: number; statut: string }

export type ParametresPortefeuilleApi = { portefeuille: string; enveloppe: number | null; tj: number | null; capaciteEtp: number | null }
export type FonctionTransverseApi = { code: string; libelle: string | null; pourcentage: number; capaciteEtp: number | null; active: boolean }
export type ExerciceApi = {
  id: string
  type: 'exercice'
  statut: string
  annee: number
  debutMois: number
  titre: string
  enveloppe: number | null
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
/** Chiffres de l'écran Paramètres que la synthèse ne porte pas ; les champs de capacité sont absents sans l'extension Capacité. */
export type ComplementsExerciceApi = {
  reliquatsInitiatives: number
  chargesFixes: number
  demande: number
  runNouveau: number
  portefeuilles: Readonly<Record<string, { demande: number; capaciteJh?: number; capaciteJhTrimestre?: number; capaciteEuros?: number }>>
  capacite?: { etp: number; jh: number; jhTrimestre: number; euros: number }
  transverses: { pourcentage: number; poolEtp?: number; chargeEtp?: number; parFonction: Readonly<Record<string, { chargeEtp?: number; depasse?: boolean }>> }
}
export type LectureExerciceApi = { exercice: ExerciceApi; empreinte: string; synthese: SyntheseExerciceApi; complements: ComplementsExerciceApi }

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
  | { code: 'alloue_superieur_au_demande'; alloue: number; demande: number }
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
}
export type LectureMontantsInitiativeApi = { montants: MontantsInitiativeApi; empreinte: string; complements: ComplementsInitiativeApi }

// --- Codes neutres affichés en pastilles et listes (libellés dans `budget.*`) ---

export const NATURES_MONTANT: readonly NatureMontant[] = ['capex', 'opex']
export const SOURCES_MONTANT: readonly SourceMontant[] = ['interne', 'externe']
export const NATURES_RUN: readonly RunApi['nature'][] = ['licences', 'tma', 'hebergement', 'autre']
export const DEBUTS_RUN: readonly RunApi['debut'][] = ['livraison', 'demarrage']
export const STATUTS_BUDGET: readonly StatutBudget[] = ['entrant_roadmap', 'qualifiee', 'engagee', 'non_retenue']

// --- Montants ---

const NBSP = ' '
const nombre = (v: number, decimales: number): string => new Intl.NumberFormat('fr', { maximumFractionDigits: decimales }).format(v)

/**
 * Montant en euros, lisible : « 2,21 M€ » dès un million (deux décimales au plus), « 895 k€ » dès mille, « 850 € » en dessous.
 * Une seule implémentation (le domaine et l'API rendent des euros).
 */
export const formaterMontant = (euros: number): string => {
  const abs = Math.abs(euros)
  if (abs >= 1_000_000) return `${nombre(euros / 1_000_000, 2)}${NBSP}M€`
  if (abs >= 1_000) return `${nombre(Math.round(euros / 1_000), 0)}${NBSP}k€`
  return `${nombre(Math.round(euros), 0)}${NBSP}€`
}

/** Montant d'un tableau « en k€ » : le nombre seul, sans unité (l'unité est dans l'en-tête). */
export const formaterK = (euros: number): string => nombre(Math.round(euros / 1_000), 0)

/** Nombre à deux décimales au plus (ETP, j/h). */
export const formaterNombre = (v: number, decimales = 2): string => nombre(v, decimales)

/** Les montants se saisissent en k€ ; l'API reçoit des euros entiers. */
export const kVersEuros = (k: number): number => Math.round(k * 1_000)
export const eurosVersK = (euros: number | null): number | null => (euros === null ? null : euros / 1_000)

// --- Trimestres (`2027-T3`) ---

export const lireTrimestre = (t: string): { annee: number; rang: number } | undefined => {
  const m = /^(\d{4})-T([1-4])$/.exec(t)
  return m === null ? undefined : { annee: Number(m[1]), rang: Number(m[2]) }
}

/** Trimestres proposés pour un démarrage : l'année avant l'exercice, l'exercice et les deux suivantes. */
export const trimestresDemarrage = (anneeExercice: number): readonly string[] =>
  [anneeExercice - 1, anneeExercice, anneeExercice + 1, anneeExercice + 2].flatMap((a) => [1, 2, 3, 4].map((q) => `${String(a)}-T${String(q)}`))

// --- Barre de consommation d'une enveloppe ---

export type NiveauConsommation = 'depasse' | 'attention' | 'ok'
/** Seuil à partir duquel la barre passe en « attention » (part du demandé dans la référence). */
export const SEUIL_ATTENTION = 0.95

/** Part de la référence (enveloppe, ou réserve) que consomme le demandé ; `null` sans référence ou à référence nulle. */
export const consommation = (demande: number, reference: number | null): { part: number; ecart: number; niveau: NiveauConsommation } | null => {
  if (reference === null || reference <= 0) return null
  const part = demande / reference
  return { part, ecart: Math.max(0, demande - reference), niveau: part > 1 ? 'depasse' : part >= SEUIL_ATTENTION ? 'attention' : 'ok' }
}

/** « + Fonction » : crée une fonction transverse (code, libellé facultatif, % du build) ; l'empreinte de la lecture est jointe au corps. */
export const actionFonctionTransverse = (empreinte: string): ActionConfig => ({
  cle: 'ajouter_fonction_transverse',
  commande: 'definirFonctionTransverse',
  roles: ['architecte', 'decideur'],
  constantes: { empreinte },
  champs: [{ cle: 'code', kind: 'texte', requis: true, exemple: 'qualite' }, { cle: 'libelle', kind: 'texte' }, { cle: 'pourcentage', kind: 'nombre', requis: true }],
})

// --- Lecture d'une initiative : bornes et sommes d'affichage (aucune règle de gestion) ---

type Bornes = { debut: string; fin: string } | null
const bornes = (l: readonly string[]): Bornes => (l.length === 0 ? null : { debut: l[0] ?? '', fin: l[l.length - 1] ?? '' })

/** Premier et dernier trimestre portant du build dans l'exercice, et ceux du report après l'exercice ; `null` s'il n'y en a pas. */
export const bornesPhasage = (m: MontantsInitiativeApi): { exercice: Bornes; report: Bornes } => {
  const connus = new Set(m.trimestresExercice.map((q) => q.trimestre))
  const dernier = m.trimestresExercice[m.trimestresExercice.length - 1]?.trimestre ?? ''
  return {
    exercice: bornes(m.trimestresExercice.filter((q) => q.build > 0).map((q) => q.trimestre)),
    report: bornes(m.phasage.filter((l) => !connus.has(l.trimestre) && l.trimestre > dernier && l.build > 0).map((l) => l.trimestre)),
  }
}

/** Charge interne de l'exercice : total en j/h et trimestre le plus chargé (j/h et ETP, ETP absent sans l'extension Capacité). */
export const chargeDeLExercice = (m: MontantsInitiativeApi): { jh: number; pic: { jh: number; etp: number | undefined } } => {
  const pic = m.trimestresExercice.reduce((p, q) => (q.chargeInterneJh > p.chargeInterneJh ? q : p), m.trimestresExercice[0])
  return { jh: m.trimestresExercice.reduce((s, q) => s + q.chargeInterneJh, 0), pic: { jh: pic?.chargeInterneJh ?? 0, etp: pic?.chargeInterneEtp } }
}

/** Les trimestres affichés dans le phasage : ceux de l'exercice, puis les quatre suivants. */
export const trimestresAffiches = (m: MontantsInitiativeApi): readonly string[] => {
  const dernier = lireTrimestre(m.trimestresExercice[m.trimestresExercice.length - 1]?.trimestre ?? '')
  const exercice = m.trimestresExercice.map((q) => q.trimestre)
  if (dernier === undefined) return exercice
  const suite = [1, 2, 3, 4].map((i) => {
    const index = dernier.annee * 4 + (dernier.rang - 1) + i
    return `${String(Math.floor(index / 4))}-T${String((index % 4) + 1)}`
  })
  return [...exercice, ...suite]
}

/** Totaux d'un tableau de charge transverse (affichage : somme des lignes que le serveur a calculées). */
export const totauxTransverses = (lignes: readonly { pourcentage: number; euros: number; jh: number }[]): { pourcentage: number; euros: number; jh: number } =>
  lignes.reduce((t, l) => ({ pourcentage: t.pourcentage + l.pourcentage, euros: t.euros + l.euros, jh: t.jh + l.jh }), { pourcentage: 0, euros: 0, jh: 0 })

/** Corps de commande d'une saisie : l'identifiant et l'empreinte de la dernière lecture, puis les champs saisis. */
export const corpsSaisie = (id: string, empreinte: string, champs: Record<string, unknown>): Record<string, unknown> => ({ id, empreinte, ...champs })
