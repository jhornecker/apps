import { z } from 'zod'
import { estProjetee, estRetenueSurExercice } from './budget-campagnes.ts'
import type { ExerciceId, IniId, LotIniId } from './id.ts'
import { comparerIds } from './ordre-ids.ts'
import { precedentsDesLots, lotsAvantDemarrage, placementsDeInitiative, normaliserEquipe, type InitiativeDatee, type LotDate } from './lots-dates.ts'
import type { Initiative } from './objets/initiative.ts'
import type { MontantsInitiative } from './budget-montants.ts'
import { dureeReference } from './budget-montants.ts'
import type { StatutLot } from './lots.ts'
import { PRIORITES, type Priorite } from './priorisation.ts'
import { indexDe, trimestreDe, type DateSouhaitee, type Trimestre } from './temps.ts'

// Lecture de la Roadmap en lecture seule (UX-E12-F03, LLD UX-E12-L2 § 2.2) : fonctions pures, rien n'est stocké ni écrit, aucune règle ne bloque.

/** Situation d'une initiative dans l'exercice (extension Budget, RG-RMP-07). Codes neutres. */
export const SITUATIONS_ROADMAP = ['retenue', 'projetee', 'non_retenue'] as const
export const SituationRoadmap = z.enum(SITUATIONS_ROADMAP)
export type SituationRoadmap = z.infer<typeof SituationRoadmap>

type LotRoadmapEntree = LotDate & { readonly statut: StatutLot; readonly titre: string; readonly equipe: string | null }
export type IniRoadmap = Omit<InitiativeDatee, 'lots'> & {
  readonly titre: string
  readonly portefeuille: string | null
  readonly priorite: Priorite
  readonly dateSouhaitee: DateSouhaitee | null
  readonly lots: readonly LotRoadmapEntree[]
}

export type BarreInitiative = { readonly debut: Trimestre; readonly duree: number; readonly fin: Trimestre }

/** RG-RMP-03 (C2) : barre de l'initiative ; `null` sans démarrage (« à dater »). Seule source de la barre (Simple, métro, export). */
export const barreInitiative = (i: IniRoadmap): BarreInitiative | null => {
  if (i.demarrage === undefined || i.demarrage === null) return null
  const duree = dureeReference({ dureeTrimestres: i.dureeTrimestres ?? null })
  return { debut: i.demarrage, duree, fin: trimestreDe(indexDe(i.demarrage) + duree - 1) }
}

export type LotLu = {
  readonly lot: LotIniId
  readonly titre: string
  readonly statut: StatutLot
  readonly equipe: string | null
  readonly debut: Trimestre
  readonly duree: number
  readonly fin: Trimestre
  /** Lot non daté : il suit le précédent (ou le démarrage de l'initiative). */
  readonly aLaSuite: boolean
  readonly suiteDe: LotIniId | null
  readonly avantDemarrage: boolean
}

/**
 * RG-RMP-04 : lots explicites placés, dans l'ordre de la liste, avec trimestre effectif, « à la suite », lot précédent et alerte
 * (`placementsDeInitiative`, `precedentsDesLots`, `lotsAvantDemarrage`). Abandonnés et lots « à dater » exclus.
 */
export const lotsDeLaRoadmap = (i: IniRoadmap): readonly LotLu[] => {
  const placements = placementsDeInitiative(i)
  const precedents = precedentsDesLots(i)
  const avant = lotsAvantDemarrage(i)
  return i.lots.flatMap((l): LotLu[] => {
    const p = placements[l.id]
    if (l.statut === 'abandonne' || p === undefined) return []
    return [{
      lot: l.id, titre: l.titre, statut: l.statut, equipe: l.equipe, debut: p.debut, duree: p.duree, fin: trimestreDe(indexDe(p.debut) + p.duree - 1),
      aLaSuite: l.demarrage === undefined || l.demarrage === null, suiteDe: precedents[l.id] ?? null, avantDemarrage: avant.has(l.id),
    }]
  })
}

/** RG-RMP-09 (C3) : non abandonnées sans démarrage (même avec un lot daté), triées par ID. */
export const initiativesADater = <T extends IniRoadmap>(initiatives: readonly T[]): readonly T[] =>
  initiatives.filter((i) => i.statut !== 'abandonnee' && (i.demarrage === undefined || i.demarrage === null)).toSorted((a, b) => comparerIds(a.id, b.id))

type Ligne = { readonly debut: Trimestre; readonly initiative: string }
const parDebutPuisId = <T extends Ligne>(lignes: readonly T[]): readonly T[] => lignes.toSorted((a, b) => indexDe(a.debut) - indexDe(b.debut) || comparerIds(a.initiative, b.initiative))

/** RG-RMP-08 : bandes P1 → P3 (seulement les non vides), puis par démarrage croissant, puis par ID. */
export const rangerParPriorite = <T extends Ligne & { readonly priorite: Priorite }>(lignes: readonly T[]): readonly { readonly code: Priorite; readonly lignes: readonly T[] }[] =>
  PRIORITES.flatMap((code) => {
    const siennes = lignes.filter((l) => l.priorite === code)
    return siennes.length === 0 ? [] : [{ code, lignes: parDebutPuisId(siennes) }]
  })

/**
 * RG-RMP-07 : bandes dans l'ordre des codes donnés, puis les codes inconnus (tri), puis « sans portefeuille » (`code: null`) ; dans une
 * bande, par démarrage puis par ID. Les bandes vides sont omises.
 */
export const rangerParPortefeuille = <T extends Ligne & { readonly portefeuille: string | null }>(lignes: readonly T[], ordre: readonly string[]): readonly { readonly code: string | null; readonly lignes: readonly T[] }[] => {
  const inconnus = [...new Set(lignes.flatMap((l) => (l.portefeuille !== null && !ordre.includes(l.portefeuille) ? [l.portefeuille] : [])))].toSorted()
  const codes: readonly (string | null)[] = [...ordre, ...inconnus, null]
  return codes.flatMap((code) => {
    const siennes = lignes.filter((l) => l.portefeuille === code)
    return siennes.length === 0 ? [] : [{ code, lignes: parDebutPuisId(siennes) }]
  })
}

/**
 * RG-RMP-06 : nombre de lots dont la période couvre chaque trimestre, par équipe ; une ligne par équipe saisie (graphie de
 * `equipesSuggerees` : casse et accents ignorés, première graphie gagnante), triée, puis `equipe: null` (« sans équipe ») en dernier ;
 * une équipe sans aucun lot dans la fenêtre n'a pas de ligne. Ne compte que des lots, jamais une charge.
 */
export const lotsParEquipe = (lots: readonly Pick<LotLu, 'equipe' | 'debut' | 'duree'>[], trimestres: readonly Trimestre[]): readonly { readonly equipe: string | null; readonly trimestres: readonly number[] }[] => {
  const graphies = new Map<string, string>()
  const lignes = new Map<string | null, number[]>()
  for (const l of lots) {
    const cle = l.equipe === null ? null : normaliserEquipe(l.equipe)
    if (cle !== null && l.equipe !== null && !graphies.has(cle)) graphies.set(cle, l.equipe)
    const debut = indexDe(l.debut)
    const fin = debut + l.duree - 1
    const comptes = trimestres.map((t) => (indexDe(t) >= debut && indexDe(t) <= fin ? 1 : 0))
    if (!comptes.includes(1)) continue
    const existant = lignes.get(cle) ?? trimestres.map(() => 0)
    lignes.set(cle, existant.map((n, k) => n + (comptes[k] ?? 0)))
  }
  const nommees = [...lignes.entries()].flatMap(([cle, ts]) => (cle === null ? [] : [{ equipe: graphies.get(cle) ?? cle, trimestres: ts }]))
    .toSorted((a, b) => a.equipe.localeCompare(b.equipe, 'fr'))
  const sans = lignes.get(null)
  return sans === undefined ? nommees : [...nommees, { equipe: null, trimestres: sans }]
}

/** RG-RMP-07 : situation dans l'exercice (extension Budget) : retenue sur l'exercice, sinon projetée, sinon non retenue. */
export const situationDansExercice = (i: Pick<Initiative, 'campagneRetenue'>, m: Pick<MontantsInitiative, 'dansLaCampagne' | 'statutBudget'>, exercice: ExerciceId): SituationRoadmap => {
  if (estRetenueSurExercice(i, exercice)) return 'retenue'
  return estProjetee(m) ? 'projetee' : 'non_retenue'
}

// --- Métro par lot (V4 : la vue Dépendances suit la maquette, un point par lot) -----------------------------------------------

/** Point du métro : un lot placé, ou l'initiative elle-même quand elle n'a aucun lot (son lot implicite). `lot: null` pour ce dernier. */
export type NoeudMetro = {
  readonly noeud: string
  readonly initiative: IniId
  readonly lot: LotIniId | null
  readonly titre: string
  readonly equipe: string | null
  readonly debut: Trimestre
  readonly duree: number
  readonly fin: Trimestre
  readonly avantDemarrage: boolean
}

/**
 * RG-RMP-05 : points du métro d'une initiative, aux mêmes dates que les nœuds du graphe de dépendances (`placementsDeInitiative`, la définition
 * des lots « à la suite ») : ses lots placés non abandonnés, ou, sans lot, l'initiative si elle est datée. Rien sans date.
 */
export const noeudsMetro = (i: IniRoadmap): readonly NoeudMetro[] => {
  if (i.lots.length > 0) {
    return lotsDeLaRoadmap(i).map((l) => ({ noeud: l.lot, initiative: i.id, lot: l.lot, titre: l.titre, equipe: l.equipe, debut: l.debut, duree: l.duree, fin: l.fin, avantDemarrage: l.avantDemarrage }))
  }
  const p = placementsDeInitiative(i)[i.id]
  return p === undefined ? [] : [{ noeud: i.id, initiative: i.id, lot: null, titre: i.titre, equipe: null, debut: p.debut, duree: p.duree, fin: trimestreDe(indexDe(p.debut) + p.duree - 1), avantDemarrage: false }]
}

/**
 * RG-RMP-05 : point qui porte une dépendance déclarée sur `source`. Un lot, ou l'initiative sans lot, porte la sienne ; une dépendance déclarée
 * sur l'initiative (agrégée, avec lots) est rattachée à son **premier lot placé** (c'est lui qui démarre avec l'initiative). `null` : aucun point
 * (initiative non datée, lot « à dater », hors périmètre).
 */
export const noeudDeSource = (noeuds: readonly NoeudMetro[], source: string, genre: 'lot' | 'implicite' | 'initiative'): string | null => {
  if (genre === 'initiative') return noeuds.find((n) => n.initiative === source)?.noeud ?? null
  return noeuds.find((n) => n.noeud === source)?.noeud ?? null
}

/**
 * Rang (0, 1, 2, …) de chaque point parmi ceux du même portefeuille qui démarrent au même trimestre, dans l'ordre reçu : le front en tire le
 * décalage vertical, sans calcul propre. Clé : `noeud`.
 */
export const rangsDansLeTrimestre = (noeuds: readonly { readonly noeud: string; readonly portefeuille: string | null; readonly debut: Trimestre }[]): ReadonlyMap<string, number> => {
  const compte = new Map<string, number>()
  const rangs = new Map<string, number>()
  for (const n of noeuds) {
    const cle = `${n.portefeuille ?? ''}|${n.debut}`
    const rang = compte.get(cle) ?? 0
    compte.set(cle, rang + 1)
    rangs.set(n.noeud, rang)
  }
  return rangs
}
