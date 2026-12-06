import { teintePortefeuille } from '~/utils/roadmap'
import type { Ligne } from '~/utils/tableau'

/**
 * Grille d'arbitrage (UX-E04-F05) : types de `GET /budget/exercices/:id/grille`, configuration des colonnes, critères dans l'URL.
 * Aucune règle de gestion : ni tri, ni filtre, ni somme, ni cumul. Le serveur ordonne, filtre, cumule et place la ligne de flottaison ;
 * ce module range seulement ses lignes dans l'ordre d'affichage du tableau (`lignesTableau`) et fait aller-retour critères ↔ URL.
 */

export type PrioriteGrille = 'p1' | 'p2' | 'p3'
export type StatutBudgetGrille = 'entrant_roadmap' | 'qualifiee' | 'engagee' | 'non_retenue'
export type AlerteLigneApi = 'p1_non_qualifiee' | 'datee_sans_p1' | 'dependance_non_tenue' | 'lots_sur_non_retenue'
export type NatureReferenceApi = 'disponible' | 'enveloppe' | 'reserve'

export type LigneGrilleApi = {
  initiative: string
  titre: string
  portefeuille: string | null
  empreinte: string
  reliquat: boolean
  retenue: boolean
  priorite: PrioriteGrille
  rang: number | null
  statutBudget: StatutBudgetGrille
  datee: boolean
  demarrage: string | null
  souhaite: string | null
  dureeReference: number
  dureeEffective: number
  etalee: boolean
  buildExercice: number
  buildNominal: number
  /** Plafond du build de l'exercice (RG-ETA-02), annoncé par le serveur. */
  plafondBuild: number
  runExercice: number
  totalExercice: number
  cumul: number | null
  coutTotalDemande: number
  coutTotalAlloue: number
  /** Écart `alloué − demandé`, signé par le serveur (RG-AJU-08) ; nul sans écart. */
  ajustement: { montant: number; pct: number } | null
  partAnterieure: number
  report: number
  dependancesNonTenues: readonly string[]
  alertes: readonly AlerteLigneApi[]
  modifieeDepuisSnapshot: boolean
  /** Annotation d'arbitrage (UX-E04-F07), texte brut ; nulle sans note. */
  annotation: string | null
  modifiable: { priorite: boolean; prioriteSiRetenue: boolean; planification: boolean; statut: boolean; etalement: boolean; ajustement: boolean }
}

export type CapaciteGrilleApi = { trimestre: string; etpDatees: number; etpTous: number; capaciteEtp: number | null; depasse: boolean; portefeuillesEnDepassement: readonly string[] }

export type EnteteGrilleApi = {
  portefeuille: string
  enveloppe: number | null
  surReserve: boolean
  reference: number | null
  total: number
  ecart: number | null
  report: number
  provisoire: number
  charge: { interneEuros: number; interneJh: number; externeEuros: number; accompagnementEuros: number; accompagnementJh: number; run: number; tj: number }
  capacite: readonly CapaciteGrilleApi[] | null
}

export type BlocGrilleApi = {
  portefeuille: string | null
  reference: { nature: NatureReferenceApi; montant: number | null }
  entete: EnteteGrilleApi | null
  lignes: readonly LigneGrilleApi[]
  flottaison: { avant: string; cumul: number; provisoire: boolean } | null
}

export type AffichageGrille = 'classique' | 'portefeuille'
export type OrdreGrille = 'construction' | 'arbitrage'
export type ColonneTri = 'initiative' | 'titre' | 'portefeuille' | 'priorite' | 'demarrage' | 'duree' | 'build' | 'total' | 'coutTotal' | 'report'
export type FiltrePriorite = 'p1' | 'p2' | 'p3' | 'non_retenue'
export type FiltrePlanification = 'datees' | 'a_placer'

export type CriteresGrilleApi = {
  affichage: AffichageGrille
  ordre: OrdreGrille
  tri: { colonne: ColonneTri; sens: 'asc' | 'desc' } | null
  portefeuille: string | null
  priorites: readonly FiltrePriorite[]
  planification: FiltrePlanification | null
}

export type AlertesGrilleApi = {
  p1: number
  plafonds: readonly { portefeuille: string; p1: number; plafond: number }[]
  p1NonQualifiees: readonly string[]
  dateesSansP1: readonly string[]
  dependancesNonTenues: readonly string[]
  aPlacerPriorisees: readonly string[]
  lotsSurNonRetenue: readonly string[]
}

export type GrilleApi = {
  exercice: string
  trimestres: readonly string[]
  criteres: CriteresGrilleApi
  blocs: readonly BlocGrilleApi[]
  alertes: AlertesGrilleApi
  compteurs: { affichees: number; total: number }
  options: { portefeuilles: readonly string[]; demarrages: readonly string[]; durees: readonly number[] }
  droits: { arbitrer: boolean; statuer: boolean }
}

export type RefusArbitrageApi = { initiative: string; code: string; champ?: string }
export type ResultatArbitrageApi = { appliquees: readonly string[]; refusees: readonly RefusArbitrageApi[] }

// --- Critères ↔ URL ---

export const CRITERES_PAR_DEFAUT: CriteresGrilleApi = { affichage: 'classique', ordre: 'construction', tri: null, portefeuille: null, priorites: [], planification: null }
const AFFICHAGES: readonly string[] = ['classique', 'portefeuille']
const ORDRES: readonly string[] = ['construction', 'arbitrage']
export const COLONNES_TRI: readonly ColonneTri[] = ['initiative', 'titre', 'portefeuille', 'priorite', 'demarrage', 'duree', 'build', 'total', 'coutTotal', 'report']
export const FILTRES_PRIORITE: readonly FiltrePriorite[] = ['p1', 'p2', 'p3', 'non_retenue']
export const FILTRES_PLANIFICATION: readonly FiltrePlanification[] = ['datees', 'a_placer']

const texte = (v: unknown): string | undefined => (typeof v === 'string' && v !== '' ? v : undefined)

/** Critères de la chaîne de requête de la page ; une valeur inconnue retombe sur le défaut (le serveur revalide de toute façon). */
export const criteresDeRequete = (requete: Record<string, unknown>): CriteresGrilleApi => {
  const [colonne, sens] = (texte(requete['tri']) ?? '').split(':')
  const tri: CriteresGrilleApi['tri'] = (COLONNES_TRI as readonly string[]).includes(colonne ?? '') && (sens === 'asc' || sens === 'desc') ? { colonne: colonne as ColonneTri, sens } : null
  const priorites = (texte(requete['priorites']) ?? '').split(',').filter((p): p is FiltrePriorite => (FILTRES_PRIORITE as readonly string[]).includes(p))
  const planification = texte(requete['planification'])
  const affichage = texte(requete['affichage'])
  const ordre = texte(requete['ordre'])
  return {
    affichage: affichage !== undefined && AFFICHAGES.includes(affichage) ? (affichage as AffichageGrille) : CRITERES_PAR_DEFAUT.affichage,
    ordre: ordre !== undefined && ORDRES.includes(ordre) ? (ordre as OrdreGrille) : CRITERES_PAR_DEFAUT.ordre,
    tri,
    portefeuille: texte(requete['portefeuille']) ?? null,
    priorites,
    planification: (FILTRES_PLANIFICATION as readonly string[]).includes(planification ?? '') ? (planification as FiltrePlanification) : null,
  }
}

/** Paramètres d'URL des critères qui s'écartent du défaut (lien court, partageable). */
export const requeteDeCriteres = (c: CriteresGrilleApi): Record<string, string> => ({
  ...(c.affichage === CRITERES_PAR_DEFAUT.affichage ? {} : { affichage: c.affichage }),
  ...(c.ordre === CRITERES_PAR_DEFAUT.ordre ? {} : { ordre: c.ordre }),
  ...(c.tri === null ? {} : { tri: `${c.tri.colonne}:${c.tri.sens}` }),
  ...(c.portefeuille === null ? {} : { portefeuille: c.portefeuille }),
  ...(c.priorites.length === 0 ? {} : { priorites: c.priorites.join(',') }),
  ...(c.planification === null ? {} : { planification: c.planification }),
})

/** Chaîne de requête de l'appel `GET …/grille` (même forme que l'URL de la page). */
export const chaineDeCriteres = (c: CriteresGrilleApi): string => {
  const p = new URLSearchParams(requeteDeCriteres(c))
  const s = p.toString()
  return s === '' ? '' : `?${s}`
}

/** Nombre de filtres actifs (portefeuille, priorités, planification) : le compteur du volet de filtres. */
export const nombreFiltres = (c: CriteresGrilleApi): number => (c.portefeuille === null ? 0 : 1) + (c.priorites.length > 0 ? 1 : 0) + (c.planification === null ? 0 : 1)

// --- Colonnes ---

export type GroupeColonnes = 'identite' | 'planification' | 'budget' | 'enveloppe' | 'alertes'
export type ColonneGrille = { cle: string; groupe: GroupeColonnes; tri: boolean; numerique: boolean }
/** Les cinq groupes d'en-tête, dans l'ordre ; `colonnes` du tableau est dérivé de cette configuration. */
export const COLONNES_GRILLE: readonly ColonneGrille[] = [
  { cle: 'selection', groupe: 'identite', tri: false, numerique: false },
  { cle: 'initiative', groupe: 'identite', tri: true, numerique: false },
  { cle: 'titre', groupe: 'identite', tri: true, numerique: false },
  { cle: 'portefeuille', groupe: 'identite', tri: true, numerique: false },
  { cle: 'priorite', groupe: 'identite', tri: true, numerique: false },
  { cle: 'demarrage', groupe: 'planification', tri: true, numerique: false },
  { cle: 'duree', groupe: 'planification', tri: true, numerique: false },
  { cle: 'build', groupe: 'budget', tri: true, numerique: true },
  { cle: 'total', groupe: 'budget', tri: true, numerique: true },
  { cle: 'cumul', groupe: 'budget', tri: false, numerique: true },
  { cle: 'coutTotal', groupe: 'enveloppe', tri: true, numerique: true },
  { cle: 'report', groupe: 'enveloppe', tri: true, numerique: true },
  { cle: 'alertes', groupe: 'alertes', tri: false, numerique: false },
]
export const GROUPES_GRILLE: readonly GroupeColonnes[] = ['identite', 'planification', 'budget', 'enveloppe', 'alertes']
export const colonnesDuGroupe = (g: GroupeColonnes): number => COLONNES_GRILLE.filter((c) => c.groupe === g).length

// --- Lignes du tableau ---

export type LigneTableau = Ligne & { _cle: string; _type: 'ligne' | 'entete' | 'flottaison' }

/**
 * Lignes du `Tableau`, dans l'ordre reçu du serveur : en affichage par portefeuille, l'en-tête de chaque bloc ; la ligne de flottaison
 * juste avant la ligne que le serveur désigne (`flottaison.avant`). Rien n'est trié, filtré ni additionné ici.
 */
export const lignesTableau = (blocs: readonly BlocGrilleApi[], affichage: AffichageGrille): readonly LigneTableau[] =>
  blocs.flatMap((bloc, b) => [
    ...(affichage === 'portefeuille' && bloc.entete !== null ? [{ _cle: `entete-${String(b)}`, _type: 'entete' as const, bloc }] : []),
    ...bloc.lignes.flatMap((l): LigneTableau[] => [
      ...(bloc.flottaison?.avant === l.initiative ? [{ _cle: `flottaison-${String(b)}`, _type: 'flottaison' as const, bloc }] : []),
      { ...l, _cle: l.initiative, _type: 'ligne' as const },
    ]),
  ])

/** Initiatives que l'on peut cocher : ni reliquat, ni ligne non modifiable (le serveur revalide). */
export const cochables = (blocs: readonly BlocGrilleApi[]): readonly string[] =>
  blocs.flatMap((b) => b.lignes.filter((l) => !l.reliquat && (l.modifiable.priorite || l.modifiable.planification)).map((l) => l.initiative))

/** Sélection conservée après relecture : seuls les identifiants encore affichés restent cochés. */
export const selectionConservee = (selection: ReadonlySet<string>, blocs: readonly BlocGrilleApi[]): ReadonlySet<string> => {
  const presentes = new Set(blocs.flatMap((b) => b.lignes.map((l) => l.initiative)))
  return new Set([...selection].filter((i) => presentes.has(i)))
}

/** Classes d'une ligne (variables `--grille-*` dans le style de la grille). */
export const classesLigne = (l: LigneTableau, selection: ReadonlySet<string>, portefeuilles: readonly string[] = []): string | undefined => {
  if (l._type === 'flottaison') return 'flottaison'
  // R1 : l'en-tête d'un bloc porte la teinte de son portefeuille (même règle que la Roadmap : rang parmi ceux de l'exercice).
  if (l._type === 'entete') return `entete-portefeuille teinte-${String(teintePortefeuille(portefeuilles, (l['bloc'] as BlocGrilleApi).portefeuille ?? ''))}`
  const classes = [
    l['reliquat'] === true ? 'reliquat' : '',
    l['retenue'] === false ? 'non-retenue' : '',
    l['modifieeDepuisSnapshot'] === true ? 'modifiee' : '',
    l['etalee'] === true ? 'etalee' : '',
    l['datee'] === false && l['reliquat'] !== true ? 'provisoire' : '',
    selection.has(String(l['initiative'])) ? 'selectionnee' : '',
  ].filter((c) => c !== '')
  return classes.length === 0 ? undefined : classes.join(' ')
}
