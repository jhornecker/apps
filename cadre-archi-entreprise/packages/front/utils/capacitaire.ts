import type { EtatVerdictApi, VueCapaciteApi, VueTransverseApi } from '~/utils/capacite'
import type { PrioriteApi } from '~/utils/priorisation'
import { estTrimestre } from '~/utils/trimestres'

/**
 * Vues capacitaires de la planification et de la roadmap (L5-E01b) : formes de `GET /capacite/:scenario/squads` et `GET /capacitaire/roadmap`
 * et aides de présentation. **Aucun calcul métier** : le serveur répartit les lots entre squads, rend les relais, le hors capacité, le verdict,
 * les courbes et les phrases (un code et des paramètres) ; ici de la géométrie (fractions de hauteur, positions en mois) et des libellés.
 */
export const VUE_CAPACITAIRE = 'capacitaire'

export type InsightCapaciteApi = { code: string; ton: 'ok' | 'neutre' | 'info' | 'alerte'; params: Readonly<Record<string, string | number | readonly string[]>> }

export type BlocSquadApi = {
  cle: string; initiative: string; titreInitiative: string; titreLot: string | null; debut: string; duree: number; priorite: PrioriteApi; rang: number | null
  chargeJh: number; dev: number; relais: readonly string[]; voie: number
}
export type LigneSquadApi = {
  code: string; numero: number; origine: 'enveloppe' | 'scenario'; etat: 'engagee' | 'proposee' | null; empruntee: boolean; occupation: number | null; pic: number | null; voies: number
  parTrimestre: readonly { trimestre: string; charge: number; nominal: number; etendue: number; etat: EtatVerdictApi | 'absente' }[]
  blocs: readonly BlocSquadApi[]
}
export type VueCapacitaireSquadsApi = {
  scenario: { id: string; titre: string; statut: string; portefeuille: string }
  annee: number
  trimestres: readonly string[]
  verdict: EtatVerdictApi
  repartition: {
    lignes: readonly LigneSquadApi[]
    horsCapacite: readonly (BlocSquadApi & { cause: 'capacite' | 'fragmentation' })[]
    voiesHorsCapacite: number
    relais: number
    nonChiffres: readonly string[]
    aPlacer: readonly string[]
    horsFenetre: readonly string[]
    alertes: readonly { code: 'non_chiffres' | 'a_placer' | 'hors_fenetre' | 'aucune_squad'; nombre: number }[]
  }
  origines: Readonly<Record<string, string | null>>
  insights: readonly InsightCapaciteApi[]
  bandeau: readonly InsightCapaciteApi[]
  enveloppe: number | null
}

export type BandeCapaciteApi = {
  portefeuille: string
  source: { type: 'scenario'; id: string; statut: string; titre: string } | { type: 'souhaite' }
  vue: VueCapaciteApi
  insights: readonly InsightCapaciteApi[]
}
export type VueCapacitaireRoadmapApi = {
  etat: 'officielle' | 'simulee' | 'non_arbitree'
  fenetre: { annee: number; trimestres: readonly string[] }
  resume: { squads: number; squadsAn: number; coutTotal: number }
  bandes: readonly BandeCapaciteApi[]
  transverse: Pick<VueTransverseApi, 'equipes' | 'alertes' | 'insights' | 'titres'>
}

// --- Courbe de besoin d'une bande (géométrie seulement) ----------------------------------------------------------------------

/** Hauteur maximale de l'échelle : la plus grande valeur affichée (besoin ou capacité étendue), au moins 1. */
export const echelleBande = (trimestres: VueCapaciteApi['trimestres']): number => Math.max(1, ...trimestres.map((t) => Math.max(t.besoin, t.capaciteEtendue)))

export type SegmentsTrimestre = {
  /** Fractions (0 à 1) de l'échelle, empilées de bas en haut : nominal utilisé, capacité engagée inoccupée, extension, hors capacité. */
  utilise: number
  inoccupe: number
  extension: number
  horsCapacite: number
  /** Position du plafond (capacité étendue) et du besoin. */
  plafond: number
  besoin: number
}
/** Découpe un trimestre en segments empilés d'après les chiffres du serveur (le besoin, le nominal et l'étendue viennent du moteur). */
export const segmentsTrimestre = (t: Pick<VueCapaciteApi['trimestres'][number], 'besoin' | 'capaciteNominale' | 'capaciteEtendue' | 'excedent'>, echelle: number): SegmentsTrimestre => {
  const f = (v: number): number => (echelle <= 0 ? 0 : Math.max(0, v) / echelle)
  const utilise = Math.min(t.besoin, t.capaciteNominale)
  return {
    utilise: f(utilise), inoccupe: f(t.capaciteNominale - utilise), extension: f(Math.max(0, Math.min(t.besoin, t.capaciteEtendue) - t.capaciteNominale)),
    horsCapacite: f(t.excedent), plafond: f(t.capaciteEtendue), besoin: f(t.besoin),
  }
}

/** Mois (à partir de 0) depuis janvier de l'année de départ de la fenêtre pour un mois `AAAA-MM`. */
export const moisDepuis = (annee: number, mois: string): number => (Number(mois.slice(0, 4)) - annee) * 12 + Number(mois.slice(5, 7)) - 1

export type BarreEngagement = { code: string; etat: 'engagee' | 'proposee'; x: number; minimum: number; libre: number }
/**
 * Barre d'une squad : l'engagement minimum (plein) puis la période où elle est libérable (contour), en % de la fenêtre de 24 mois ; tronquée
 * aux bords. `engagementMinMois` vient du paramétrage ; les bornes (début, fin effective) sont celles du serveur.
 */
export const barreEngagement = (annee: number, s: { code: string; debut: string; finEffective: string; etat: 'engagee' | 'proposee' }, engagementMinMois: number, nbMois = 24): BarreEngagement | null => {
  const debut = moisDepuis(annee, s.debut)
  const fin = moisDepuis(annee, s.finEffective) + 1
  const finMinimum = Math.min(fin, debut + engagementMinMois)
  const borne = (m: number): number => Math.min(nbMois, Math.max(0, m))
  if (fin <= 0 || debut >= nbMois) return null
  const pct = (m: number): number => Math.round((m / nbMois) * 10000) / 100
  return { code: s.code, etat: s.etat, x: pct(borne(debut)), minimum: pct(borne(finMinimum) - borne(debut)), libre: pct(borne(fin) - borne(finMinimum)) }
}

// --- Phrases de lecture : un code et des paramètres, composés ici avec vue-i18n --------------------------------------------------

export type TraducteurCapacite = {
  t: (cle: string, params?: Record<string, unknown>) => string
  te: (cle: string) => boolean
  trimestre: (t: string) => string
  portefeuille: (code: string) => string
  nombre: (n: number) => string
  montant: (n: number) => string
}

/** Phrase d'un insight de capacité : `prefixe` est `capacite.squads.insight` (planification) ou `capacite.roadmap.insight` (roadmap). Un code inconnu s'affiche tel quel. */
export const texteInsightCapacite = (i: InsightCapaciteApi, prefixe: string, tr: TraducteurCapacite): string => {
  const cle = `${prefixe}.${i.code}`
  if (!tr.te(cle)) return i.code
  const valeur = (cleParam: string, v: string | number | readonly string[]): string | number => {
    if (typeof v === 'number') return cleParam === 'cout' ? tr.montant(v) : tr.nombre(v)
    const un = (x: string): string => {
      if (estTrimestre(x)) return tr.trimestre(x)
      if (cleParam === 'portefeuille') return tr.portefeuille(x)
      return x
    }
    return typeof v === 'string' ? un(v) : v.map(un).join(', ')
  }
  return tr.t(cle, Object.fromEntries(Object.entries(i.params).map(([k, v]) => [k, valeur(k, v)])))
}

/** Pastille de verdict (couleurs de statut communes à tous les thèmes). */
export const classeVerdict = (v: EtatVerdictApi): 'conforme' | 'attente' | 'ecart' => {
  if (v === 'nominal') return 'conforme'
  if (v === 'etendu') return 'attente'
  return 'ecart'
}
