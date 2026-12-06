import type { SegmentBarre } from '~/utils/barres-empilees'
import { indexTrimestre, trimestreDepuisIndex } from '~/utils/trimestres'

/**
 * Roadmap pendant la campagne (UX-E04-F09) : types des trois lectures (`GET /budget/exercices/:id/roadmap`, `roadmap-budget`, `roadmap-capacitaire`) et de la
 * proposition de lissage. Aucune règle : les montants, les ETP, les droits et les décalages viennent du serveur ; ici on range les blocs en rangées et on
 * traduit un geste (déplacer de n trimestres) en trimestre cible.
 */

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
}
export type BandeCampagneApi = { portefeuille: string | null; aPlacer: number; sansDate: number; blocs: readonly BlocCampagneApi[] }
export type RoadmapCampagneApi = { exercice: string; trimestres: readonly string[]; bandes: readonly BandeCampagneApi[] }

/** Infobulle et segments d'un trimestre (L6) : servis par le domaine, le front n'additionne, ne trie et ne filtre rien. */
export type SegmentTrimestreApi = { cle: string; genre: 'portefeuille' | 'reliquats' | 'run'; portefeuille: string | null; teinte: number; valeur: number }
export type LigneInfobulleApi = { initiative: string; titre: string; valeur: number; reliquat: boolean; nature: string | null }
export type GroupeInfobulleApi = { portefeuille: string | null; teinte: number; valeur: number; lignes: readonly LigneInfobulleApi[] }
export type LigneGlobaleApi = { cle: 'run_induit' | 'accompagnement' | 'transverse'; code: string | null; valeur: number; compte: boolean; capacite: number | null; lignes: readonly LigneInfobulleApi[] }
export type InfobulleTrimestreApi = { total: number; reference: number | null; ecart: number | null; groupes: readonly GroupeInfobulleApi[]; global: readonly LigneGlobaleApi[] }
export type EntreeLegendeApi = { portefeuille: string | null; teinte: number }
export type TrimestreBudgetApi = {
  trimestre: string
  dansExercice: boolean
  runInduit: number
  total: number
  segments: readonly SegmentTrimestreApi[]
  infobulle: InfobulleTrimestreApi
}
export type RoadmapBudgetApi = {
  exercice: string
  trimestres: readonly TrimestreBudgetApi[]
  repere: number | null
  legende: readonly EntreeLegendeApi[]
  indicateurs: { budgetProjets: number | null; projete: number; ecart: number | null; runInduit: number; engageSuivant: number }
  tableau: readonly { portefeuille: string | null; nature: 'nouvelles' | 'reliquats'; parTrimestre: readonly number[]; total: number; enveloppe: number | null; ecart: number | null }[]
  suivant: {
    engages: readonly { initiative: string; titre: string; nature: 'engage_reconduit' | 'reste_a_faire_projete'; montant: number }[]
    runBasculant: readonly { initiative: string; titre: string; nature: string; montantAnnuel: number }[]
  }
  capexOpex: { capex: number; opex: number; interne: number; externe: number; accompagnement: number; run: number }
}

export type StatsChargeApi = {
  moyenne: number; pic: number; ratioPicMoyenne: number; trimestresAuDessus: number; plusForteMontee: number; plusForteDescente: number
  etpTemporaires: number; coutDuPic: number; pente: number; tendance: 'croissance' | 'decroissance' | 'stable'; conseil: 'recrutement' | 'renfort_temporaire' | 'absorbable'
}
export type SerieChargeApi = {
  portefeuille: string | null
  capaciteEtp: number | null
  trimestres: readonly { trimestre: string; besoin: number; depasse: boolean; variation: 'montee' | 'descente' | null }[]
  stats: StatsChargeApi
}
export type RoadmapCapacitaireApi = {
  exercice: string
  selection: string | null
  series: readonly SerieChargeApi[]
  barres: readonly { trimestre: string; segments: readonly SegmentTrimestreApi[]; infobulle: InfobulleTrimestreApi }[]
  legende: readonly EntreeLegendeApi[]
  total: SerieChargeApi
  sansCompensation: readonly { trimestre: string; surcharges: readonly string[]; sousCharges: readonly string[] }[]
  transverses: readonly { code: string; pourcentage: number; capaciteEtp: number | null; charge: readonly number[]; depasse: readonly boolean[] }[]
  plafondMonteePct: number
  droits: { lisser: boolean }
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

/**
 * Range des blocs en rangées sans chevauchement (mise en page seule, dans l'ordre reçu) : un bloc va sur la première rangée dont le dernier bloc se termine avant sa colonne.
 * Rend la rangée (0, 1, …) de chaque initiative.
 */
export const rangerBlocs = (blocs: readonly Pick<BlocCampagneApi, 'initiative' | 'colonne' | 'etendue'>[]): ReadonlyMap<string, number> => {
  const fins: number[] = []
  const rangees = new Map<string, number>()
  for (const b of blocs) {
    let r = fins.findIndex((fin) => fin < b.colonne)
    if (r < 0) {
      r = fins.length
      fins.push(0)
    }
    fins[r] = b.colonne + b.etendue - 1
    rangees.set(b.initiative, r)
  }
  return rangees
}
export const nombreDeRangees = (rangees: ReadonlyMap<string, number>): number => Math.max(0, ...[...rangees.values()].map((r) => r + 1))

/** Trimestre cible d'un déplacement de `ecart` trimestres ; `null` s'il sort de l'horizon reçu (aucun dépôt hors de la piste). */
export const trimestreCible = (horizon: readonly string[], debut: string, ecart: number): string | null => {
  const premier = horizon[0]
  const dernier = horizon[horizon.length - 1]
  if (premier === undefined || dernier === undefined || ecart === 0) return null
  const cible = indexTrimestre(debut) + ecart
  if (cible < indexTrimestre(premier) || cible > indexTrimestre(dernier)) return null
  return trimestreDepuisIndex(cible)
}

/** Segments du serveur vers ceux du graphique : un portefeuille et ses reliquats partagent la teinte (reliquats hachurés) et le groupe du tableau équivalent. */
export const segmentsBarre = (
  segments: readonly SegmentTrimestreApi[], nom: (code: string | null) => string, libelleReliquats: (portefeuille: string) => string, libelleRun: string,
): SegmentBarre[] => segments.map((s): SegmentBarre => {
  const groupe = s.portefeuille ?? '_'
  if (s.genre === 'run') return { cle: s.cle, libelle: libelleRun, valeur: s.valeur, genre: 'run' }
  if (s.genre === 'reliquats') return { cle: s.cle, libelle: libelleReliquats(nom(s.portefeuille)), valeur: s.valeur, genre: 'teinte', teinte: s.teinte, hachure: true, groupe }
  return { cle: s.cle, libelle: nom(s.portefeuille), valeur: s.valeur, genre: 'teinte', teinte: s.teinte, groupe }
})
