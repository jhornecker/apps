import { indexTrimestre } from '~/utils/planification'
import type { DependanceApi, NoeudDependancesApi } from '~/utils/dependances'

/**
 * Planning d'une initiative (onglet « Planning ») : les lots se **succèdent** dans l'ordre, chacun pour sa taille en trimestres
 * (celle du lot, sinon un trimestre), à partir de la date souhaitée de l'initiative (à défaut le trimestre
 * courant). Aucune date de scénario ici : c'est une lecture d'ordre et de durée, jamais un engagement. Fonctions pures.
 */
export const DUREE_PAR_DEFAUT = 1
export const NB_TRIMESTRES = 8

export const trimestreDepuisIndex = (i: number): string => `${String(Math.floor(i / 4))}-T${String((i % 4) + 1)}`

/** Trimestre (`AAAA-Tn`) d'une date ISO ; `null` si la date est illisible. */
export const trimestreDeDate = (iso: string): string | null => {
  const m = /^(\d{4})-(\d{2})-\d{2}$/.exec(iso)
  const mois = Number(m?.[2])
  return m === null || mois < 1 || mois > 12 ? null : `${m[1] ?? ''}-T${String(Math.floor((mois - 1) / 3) + 1)}`
}

const estTrimestre = (v: string | null | undefined): v is string => typeof v === 'string' && /^\d{4}-T[1-4]$/.test(v)

/** Début du planning : la date souhaitée de l'initiative si elle est valide, sinon le trimestre du jour. */
export const departPlanning = (dateSouhaitee: string | null | undefined, aujourdhui: string): string =>
  estTrimestre(dateSouhaitee) ? dateSouhaitee : (trimestreDeDate(aujourdhui) ?? '2026-T1')

/**
 * Fenêtre de 8 trimestres : les deux années qui commencent à l'année du départ (comme toutes les timelines), ou à celle du plus ancien
 * projet lié quand il commence avant (pour ne pas laisser un prérequis hors de l'écran).
 */
export const fenetrePlanning = (depart: string, autresDebuts: readonly string[] = []): readonly string[] => {
  const annee = Math.min(Number(depart.slice(0, 4)), ...autresDebuts.filter(estTrimestre).map((d) => Number(d.slice(0, 4))))
  return Array.from({ length: NB_TRIMESTRES }, (_, i) => trimestreDepuisIndex(annee * 4 + i))
}

/** Fenêtre de 8 trimestres qui commence en janvier de l'année donnée. */
export const fenetreDepuisAnnee = (annee: number): readonly string[] => Array.from({ length: NB_TRIMESTRES }, (_, i) => trimestreDepuisIndex(annee * 4 + i))

/**
 * Années proposées au sélecteur (une fenêtre de 24 mois par année de départ) : de l'année qui précède la plus ancienne date en jeu à celle qui
 * suit la plus récente, pour pouvoir toujours reculer ou avancer d'un cran.
 */
export const anneesDisponibles = (depart: string, lots: readonly { debut: string; fin: string }[], externes: readonly { periode: { debut: string; fin: string } | null }[]): readonly number[] => {
  const annees = [depart, ...lots.flatMap((l) => [l.debut, l.fin]), ...externes.flatMap((e) => (e.periode === null ? [] : [e.periode.debut, e.periode.fin]))]
    .filter(estTrimestre)
    .map((q) => Number(q.slice(0, 4)))
  const mini = Math.min(...annees) - 1
  const maxi = Math.max(...annees) + 1
  return Array.from({ length: maxi - mini + 1 }, (_, i) => mini + i)
}

export type LotEntree = { id: string; titre: string; statut: string; dureeTrimestres: number | null }
export type LotPlace = { id: string; titre: string; statut: string; debut: string; duree: number; fin: string }

/**
 * Les lots dans l'ordre reçu, mis bout à bout : chacun commence le trimestre qui suit la fin du précédent. Un lot sans taille vaut un trimestre ;
 * la taille de l'initiative est la somme de ses lots (règle du serveur : elle ne sert plus de valeur par défaut aux lots).
 */
export const sequenceLots = (lots: readonly LotEntree[], depart: string): readonly LotPlace[] => {
  let courant = indexTrimestre(depart)
  return lots.map((l) => {
    const duree = l.dureeTrimestres ?? DUREE_PAR_DEFAUT
    const place = { id: l.id, titre: l.titre, statut: l.statut, debut: trimestreDepuisIndex(courant), duree, fin: trimestreDepuisIndex(courant + duree - 1) }
    courant += duree
    return place
  })
}

/** Enveloppe de l'initiative : du début du premier lot à la fin du dernier ; `null` sans lot. */
export const enveloppe = (lots: readonly LotPlace[]): { debut: string; duree: number; fin: string } | null => {
  const premier = lots[0]
  const dernier = lots.at(-1)
  if (premier === undefined || dernier === undefined) return null
  return { debut: premier.debut, duree: indexTrimestre(dernier.fin) - indexTrimestre(premier.debut) + 1, fin: dernier.fin }
}

/** Un autre projet lié à l'un des lots : sa période (celle du scénario affiché, si elle existe) et le sens du lien. */
export type Externe = {
  cle: string
  /** `depend` : le lot attend l'autre projet ; `requis` : l'autre projet attend le lot. */
  sens: 'depend' | 'requis'
  lot: string
  initiative: string | null
  titre: string
  periode: { debut: string; fin: string } | null
  niveau: 'rouge' | 'orange' | null
  etat: string
}

const externeDe = (lot: string, d: DependanceApi, sens: Externe['sens']): Externe | null => {
  if (sens === 'depend') {
    if (d.cibleType !== 'noeud' || d.cibleInitiative === d.sourceInitiative) return null
    return { cle: d.cibleResolue ?? d.cible, sens, lot, initiative: d.cibleInitiative, titre: d.cibleTitre ?? d.cible, periode: d.periodeCible, niveau: d.alerte?.niveau ?? null, etat: d.etat }
  }
  if (d.cibleInitiative === d.sourceInitiative) return null
  return { cle: d.source, sens, lot, initiative: d.sourceInitiative, titre: d.sourceTitre ?? d.source, periode: d.periodeSource, niveau: d.alerte?.niveau ?? null, etat: d.etat }
}

/** Les autres projets liés aux nœuds (lots) de l'initiative, sans doublon ; les liens entre lots de la même initiative et les décisions n'en font pas partie. */
export const externesDe = (noeuds: readonly NoeudDependancesApi[]): readonly Externe[] => {
  const vus = new Set<string>()
  const resultat: Externe[] = []
  for (const n of noeuds) {
    for (const [liste, sens] of [[n.dependDe, 'depend'], [n.requisPar, 'requis']] as const) {
      for (const d of liste) {
        const e = externeDe(n.noeud, d, sens)
        const cle = e === null ? '' : `${e.cle}|${e.sens}|${e.lot}`
        if (e === null || vus.has(cle)) continue
        vus.add(cle)
        resultat.push(e)
      }
    }
  }
  return resultat
}

/** Lignes distinctes d'autres projets (un projet lié à deux lots n'occupe qu'une ligne), dans l'ordre d'apparition. */
export const lignesExternes = (externes: readonly Externe[]): readonly { cle: string; initiative: string | null; titre: string; periode: Externe['periode'] }[] => {
  const vues = new Map<string, { cle: string; initiative: string | null; titre: string; periode: Externe['periode'] }>()
  for (const e of externes) if (!vues.has(e.cle)) vues.set(e.cle, { cle: e.cle, initiative: e.initiative, titre: e.titre, periode: e.periode })
  return [...vues.values()]
}

/** Ce que l'on lit d'une initiative voisine pour estimer sa période : sa date souhaitée, sa taille et ses lots dans l'ordre. */
export type BrutInitiative = { dateSouhaitee: string | null; dureeTrimestres: number | null; lots: readonly LotEntree[] }

const nombreOuNull = (v: unknown): number | null => (typeof v === 'number' && Number.isInteger(v) && v >= 1 ? v : null)

/** Lecture tolérante de l'objet reçu (`brut` de la fiche) : un champ absent ou d'un autre type vaut « inconnu », jamais une erreur. */
export const lireBrutInitiative = (brut: unknown): BrutInitiative => {
  const o = typeof brut === 'object' && brut !== null ? (brut as Record<string, unknown>) : {}
  const lots = Array.isArray(o['lots']) ? (o['lots'] as unknown[]) : []
  return {
    dateSouhaitee: typeof o['dateSouhaitee'] === 'string' ? o['dateSouhaitee'] : null,
    dureeTrimestres: nombreOuNull(o['dureeTrimestres']),
    lots: lots.flatMap((l): LotEntree[] => {
      const x = typeof l === 'object' && l !== null ? (l as Record<string, unknown>) : {}
      return typeof x['id'] === 'string' ? [{ id: x['id'], titre: typeof x['titre'] === 'string' ? x['titre'] : x['id'], statut: typeof x['statut'] === 'string' ? x['statut'] : 'a_planifier', dureeTrimestres: nombreOuNull(x['dureeTrimestres']) }] : []
    }),
  }
}

/**
 * Période estimée d'un projet lié qui n'est dans aucun scénario : même règle que pour l'initiative affichée (date souhaitée, lots à la suite,
 * durées en trimestres). Pour un lot, la sienne ; pour l'initiative entière, son enveloppe ; sans lot, un seul bloc de la taille de l'initiative.
 */
export const periodeEstimee = (brut: BrutInitiative, cle: string, aujourdhui: string): { debut: string; fin: string } | null => {
  const depart = departPlanning(brut.dateSouhaitee, aujourdhui)
  if (brut.lots.length === 0) return { debut: depart, fin: trimestreDepuisIndex(indexTrimestre(depart) + (brut.dureeTrimestres ?? DUREE_PAR_DEFAUT) - 1) }
  const sequence = sequenceLots(brut.lots, depart)
  const lot = sequence.find((l) => l.id === cle)
  if (lot !== undefined) return { debut: lot.debut, fin: lot.fin }
  const e = enveloppe(sequence)
  return e === null ? null : { debut: e.debut, fin: e.fin }
}

/** Durée en trimestres d'une période (`debut` et `fin` inclus). */
export const dureeDePeriode = (p: { debut: string; fin: string }): number => Math.max(1, indexTrimestre(p.fin) - indexTrimestre(p.debut) + 1)

/** Durée après un déplacement du bord droit : en trimestres entiers (arrondi), bornée de 1 à 40. */
export const dureeApresRedimensionnement = (depart: number, deplacementPx: number, largeurTrimestrePx: number): number => {
  if (!(largeurTrimestrePx > 0)) return depart
  return Math.min(40, Math.max(1, depart + Math.round(deplacementPx / largeurTrimestrePx)))
}
