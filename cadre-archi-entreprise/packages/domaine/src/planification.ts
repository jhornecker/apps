import { indexDe, trimestreDe, type Trimestre } from './consolidation.ts'
import { trimestreDeDate } from './scenarios.ts'
import type { DateIso } from './temps.ts'

/**
 * Planification d'un portefeuille (L4-E04) : fonctions **pures** qui préparent l'écran. Aucune règle de gestion nouvelle : on range,
 * on compte et on nomme ce que les scénarios, les dépendances et les adhérences ont déjà calculé. Tout chiffre affiché à l'écran
 * vient d'ici (spec-roadmap : « jamais par le LLM »). Rien ne bloque : un écart devient un insight ou une alerte.
 */

/** La timeline couvre 24 mois : 8 trimestres, de janvier de l'année de départ à décembre de l'année suivante. */
export const NB_TRIMESTRES_FENETRE = 8
export const NB_MOIS_FENETRE = 24

export type Fenetre = { readonly annee: number; readonly trimestres: readonly Trimestre[] }

/** Fenêtre de 24 mois à partir de janvier de `annee`. */
export const fenetreDe = (annee: number): Fenetre => ({
  annee,
  trimestres: Array.from({ length: NB_TRIMESTRES_FENETRE }, (_, i) => trimestreDe(annee * 4 + i)),
})

/** Année de départ par défaut : celle du premier trimestre placé, à défaut l'année du jour. */
export const anneeDeDepart = (debuts: readonly Trimestre[], aujourdhui: DateIso): number => {
  const premier = debuts.map(indexDe).sort((a, b) => a - b)[0]
  return premier === undefined ? Number(aujourdhui.slice(0, 4)) : Math.floor(premier / 4)
}

/** Un bloc placé : une durée en trimestres à partir d'un début. `cle` identifie le bloc (lot ou initiative). */
export type BlocTemps = { readonly cle: string; readonly debut: Trimestre; readonly duree: number }

export const finDe = (b: Pick<BlocTemps, 'debut' | 'duree'>): Trimestre => trimestreDe(indexDe(b.debut) + b.duree - 1)

/**
 * Rangement automatique (vue simplifiée) : partition d'intervalles gloutonne. Les blocs sont pris par début, puis du plus long au
 * plus court, puis par clé (déterministe) ; chacun va sur la première ligne dont le dernier bloc est fini. Le nombre de lignes est
 * minimal (la plus grande pile de blocs simultanés). Renvoie la ligne (à partir de 0) de chaque clé.
 */
export const rangerBlocs = (blocs: readonly BlocTemps[]): ReadonlyMap<string, number> => {
  const ordre = blocs.toSorted((a, b) => indexDe(a.debut) - indexDe(b.debut) || b.duree - a.duree || Number(a.cle > b.cle) - Number(a.cle < b.cle))
  const fins: number[] = []
  const lignes = new Map<string, number>()
  for (const b of ordre) {
    const debut = indexDe(b.debut)
    let ligne = fins.findIndex((fin) => fin < debut)
    if (ligne < 0) ligne = fins.length
    fins[ligne] = debut + b.duree - 1
    lignes.set(b.cle, ligne)
  }
  return lignes
}

export const nombreDeLignes = (lignes: ReadonlyMap<string, number>): number => (lignes.size === 0 ? 0 : Math.max(...lignes.values()) + 1)

export type Occupation = { readonly enParallele: readonly number[]; readonly livraisons: readonly number[] }

/** Par trimestre de la fenêtre : blocs en cours (qui couvrent le trimestre) et blocs qui se terminent ce trimestre (mises en production). */
export const occupationParTrimestre = (blocs: readonly BlocTemps[], fenetre: Fenetre): Occupation => {
  const intervalles = blocs.map((b) => ({ debut: indexDe(b.debut), fin: indexDe(b.debut) + b.duree - 1 }))
  return {
    enParallele: fenetre.trimestres.map((t) => intervalles.filter((i) => i.debut <= indexDe(t) && indexDe(t) <= i.fin).length),
    livraisons: fenetre.trimestres.map((t) => intervalles.filter((i) => i.fin === indexDe(t)).length),
  }
}

// --- Insights ---------------------------------------------------------------------------------------------------------------

export const CODES_INSIGHT = [
  'placees', 'dependances_non_tenues', 'retard_cumule', 'adherences_a_qualifier', 'adherence_chevauchement', 'fin_du_plan',
  'pic_parallele', 'pic_livraisons', 'trou',
  'chaines_critiques', 'point_de_passage', 'lots_ranges', 'lots_en_parallele',
  // Roadmap (L4-E09)
  'p1_demarrees', 'p1_non_placees', 'roadmap_p1',
  'roadmap_initiatives', 'roadmap_non_tenues', 'roadmap_non_arbitres', 'roadmap_attend', 'roadmap_demarrages', 'roadmap_portefeuille_coherent',
  'correspondances', 'correspondances_non_tenues', 'noeuds', 'flux_tenu', 'noeud', 'flux_centre',
] as const
export type CodeInsight = (typeof CODES_INSIGHT)[number]

export type ParametreInsight = string | number | readonly string[]
/** Un insight : un code neutre, un ton et des paramètres (nombres, IDs, trimestres). La phrase est composée par le front (vue-i18n). */
export type Insight = {
  readonly code: CodeInsight
  readonly ton: 'ok' | 'neutre' | 'info' | 'alerte'
  readonly params: Readonly<Record<string, ParametreInsight>>
}

/** Une initiative placée vue par les insights : sa période (du début de son premier lot à la fin de son dernier) et sa date souhaitée. */
export type UnitePlacee = { readonly cle: string; readonly debut: Trimestre; readonly duree: number; readonly souhaite: Trimestre | null }

/** Adhérence entre deux initiatives placées : leur chevauchement éventuel est calculé ici. */
export type PaireAdherente = { readonly a: string; readonly b: string; readonly elements: readonly string[] }

export type Chevauchement = { readonly a: string; readonly b: string; readonly trimestre: Trimestre; readonly elements: readonly string[] }

/** Paires dont les périodes se recouvrent : premier trimestre commun. Les paires dont une initiative n'est pas placée sont ignorées. */
export const chevauchements = (paires: readonly PaireAdherente[], unites: readonly Pick<UnitePlacee, 'cle' | 'debut' | 'duree'>[]): readonly Chevauchement[] => {
  const parCle = new Map(unites.map((u) => [u.cle, u]))
  const trouves: Chevauchement[] = []
  for (const p of paires) {
    const a = parCle.get(p.a)
    const b = parCle.get(p.b)
    if (a === undefined || b === undefined) continue
    const debut = Math.max(indexDe(a.debut), indexDe(b.debut))
    const fin = Math.min(indexDe(a.debut) + a.duree - 1, indexDe(b.debut) + b.duree - 1)
    if (debut <= fin) trouves.push({ a: p.a, b: p.b, trimestre: trimestreDe(debut), elements: p.elements })
  }
  return trouves.toSorted((x, y) => indexDe(x.trimestre) - indexDe(y.trimestre) || Number(x.a > y.a) - Number(x.a < y.a) || Number(x.b > y.b) - Number(x.b < y.b))
}

/**
 * Retard cumulé face au souhaité : somme, pour chaque initiative placée qui a une date souhaitée, de l'écart en trimestres entre le
 * début placé et le trimestre souhaité, quand il est positif. Une initiative sans date souhaitée n'y compte pas (hypothèse 5).
 */
export const retardCumule = (unites: readonly UnitePlacee[]): { readonly trimestres: number; readonly initiatives: number } => {
  let trimestres = 0
  let initiatives = 0
  for (const u of unites) {
    if (u.souhaite === null) continue
    const ecart = indexDe(u.debut) - indexDe(u.souhaite)
    if (ecart > 0) {
      trimestres += ecart
      initiatives += 1
    }
  }
  return { trimestres, initiatives }
}

const trimestresDuMax = (valeurs: readonly number[], fenetre: Fenetre): { readonly n: number; readonly trimestres: readonly Trimestre[] } => {
  const n = Math.max(0, ...valeurs)
  return { n, trimestres: n === 0 ? [] : fenetre.trimestres.filter((_, i) => valeurs[i] === n) }
}

export type EntreeInsightsSimplifies = {
  readonly unites: readonly UnitePlacee[]
  /** Initiatives du portefeuille à placer ou placées (le total de « N initiatives placées sur M »). */
  readonly total: number
  readonly fenetre: Fenetre
  readonly dependancesNonTenues: number
  readonly adherencesAQualifier: number
  readonly chevauchements: readonly Chevauchement[]
  /** P1 du portefeuille (L4-E05) : leur nombre et le début de celles qui sont placées ; absent : insight non calculé. */
  readonly p1?: { readonly total: number; readonly debuts: readonly Trimestre[] }
}

/**
 * Insights de la vue simplifiée (bandeau, puis « lecture du scénario »). Les phrases sont du ressort du front : ici, des codes et des
 * paramètres, tous calculés. Rien n'est affiché quand il n'y a rien à dire (pas de pic sans bloc posé).
 */
export const insightsSimplifies = (e: EntreeInsightsSimplifies): { readonly bandeau: readonly Insight[]; readonly lecture: readonly Insight[] } => {
  const bandeau: Insight[] = [{ code: 'placees', ton: 'neutre', params: { placees: e.unites.length, total: e.total } }]
  bandeau.push({ code: 'dependances_non_tenues', ton: e.dependancesNonTenues === 0 ? 'ok' : 'alerte', params: { n: e.dependancesNonTenues } })
  const retard = retardCumule(e.unites)
  if (e.unites.some((u) => u.souhaite !== null)) bandeau.push({ code: 'retard_cumule', ton: retard.trimestres === 0 ? 'ok' : 'info', params: { ...retard } })
  if (e.adherencesAQualifier > 0) bandeau.push({ code: 'adherences_a_qualifier', ton: 'info', params: { n: e.adherencesAQualifier } })
  const premier = e.chevauchements[0]
  if (premier !== undefined) {
    bandeau.push({ code: 'adherence_chevauchement', ton: 'info', params: { n: e.chevauchements.length, a: premier.a, b: premier.b, trimestre: premier.trimestre, elements: premier.elements } })
  }
  // « P1 toutes démarrées au plus tard au T » quand chaque P1 est placée ; sinon le nombre de P1 non placées (alerte, jamais un refus).
  if (e.p1 !== undefined && e.p1.total > 0) {
    const dernier = e.p1.debuts.toSorted((a, b) => indexDe(b) - indexDe(a))[0]
    if (e.p1.debuts.length >= e.p1.total && dernier !== undefined) bandeau.push({ code: 'p1_demarrees', ton: 'ok', params: { n: e.p1.total, trimestre: dernier } })
    else bandeau.push({ code: 'p1_non_placees', ton: 'alerte', params: { n: e.p1.total - e.p1.debuts.length, total: e.p1.total } })
  }
  const fin = e.unites.map((u) => indexDe(u.debut) + u.duree - 1).sort((a, b) => b - a)[0]
  if (fin !== undefined) bandeau.push({ code: 'fin_du_plan', ton: 'neutre', params: { trimestre: trimestreDe(fin) } })

  const lecture: Insight[] = []
  if (e.unites.length > 0) {
    const o = occupationParTrimestre(e.unites, e.fenetre)
    const pic = trimestresDuMax(o.enParallele, e.fenetre)
    if (pic.n > 0) lecture.push({ code: 'pic_parallele', ton: 'neutre', params: { n: pic.n, trimestres: pic.trimestres } })
    const livraisons = trimestresDuMax(o.livraisons, e.fenetre)
    if (livraisons.n > 0) lecture.push({ code: 'pic_livraisons', ton: 'neutre', params: { n: livraisons.n, trimestres: livraisons.trimestres } })
    const debut = Math.min(...e.unites.map((u) => indexDe(u.debut)))
    const trou = e.fenetre.trimestres.find((t, i) => indexDe(t) >= debut && indexDe(t) < (fin ?? 0) && o.enParallele[i] === 0)
    if (trou !== undefined) lecture.push({ code: 'trou', ton: 'info', params: { trimestre: trou } })
  }
  for (const c of e.chevauchements.slice(0, 3)) lecture.push({ code: 'adherence_chevauchement', ton: 'info', params: { n: 1, a: c.a, b: c.b, trimestre: c.trimestre, elements: c.elements } })
  return { bandeau, lecture }
}

/** Trimestre (`AAAA-Tn`) d'une date du jour : l'année de départ d'une planification sans placement. */
export const trimestreDuJour = (aujourdhui: DateIso): Trimestre => trimestreDeDate(aujourdhui)
