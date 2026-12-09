import { listeDeUrl } from '~/utils/adherences'
import type { PrioriteApi } from '~/utils/priorisation'
import { PRIORITES } from '~/utils/priorisation'

/**
 * Matrice des gaps (`GET /matrice-gaps`) : forme que le front lit et critères de l'URL. Aucun calcul métier ici : le serveur filtre, trie,
 * choisit les colonnes, calcule la couverture et la mise en avant ; ce fichier ne fait que passer les critères et regrouper pour l'affichage.
 */
export type NiveauGap = 'reduit' | 'contribue'
export type CouvertureGap = 'couvert' | 'partiel' | 'aucune'
export type GapMatrice = { id: string; titre: string; statut: string; priorite: string; couverture: CouvertureGap; sansInitiative: boolean; cellules: Record<string, NiveauGap> }
export type InitiativeColonne = { id: string; titre: string; statut: string; portefeuille: string | null; priorite: PrioriteApi }
export type MatriceGapsApi = {
  groupes: { enjeu: { id: string; titre: string } | null; gaps: GapMatrice[] }[]
  initiatives: InitiativeColonne[]
  portefeuilles: string[]
  totalInitiatives: number
  alertes: { gapsSansInitiative: string[]; initiativesSansGap: string[]; gapsSurcharges: string[] }
}

export const COLONNES_GAPS = ['visees', 'toutes'] as const
export type ColonnesGaps = (typeof COLONNES_GAPS)[number]
export const PORTEES_GAPS = ['tous', 'non_traites'] as const
export type PorteeGaps = (typeof PORTEES_GAPS)[number]
export const STATUTS_INITIATIVE = ['brouillon', 'en_qualification', 'en_instruction', 'en_arbitrage', 'decidee', 'en_realisation', 'cloturee'] as const

export type CriteresGaps = { colonnes: ColonnesGaps; portee: PorteeGaps; portefeuilles: string[]; statuts: string[]; priorites: string[] }

/** Critères de l'URL : une valeur inconnue retombe sur le défaut. */
export const criteresGapsDeUrl = (q: Record<string, unknown>): CriteresGaps => ({
  colonnes: COLONNES_GAPS.find((c) => c === q['colonnes']) ?? 'visees',
  portee: PORTEES_GAPS.find((p) => p === q['portee']) ?? 'tous',
  portefeuilles: listeDeUrl(q['portefeuilles']),
  statuts: listeDeUrl(q['statuts'], STATUTS_INITIATIVE),
  priorites: listeDeUrl(q['priorites'], PRIORITES),
})

/** Paramètres d'URL (et de requête) des critères posés ; le défaut n'y figure pas. */
export const parametresGaps = (c: CriteresGaps): Record<string, string | undefined> => {
  const liste = (l: readonly string[]): string | undefined => (l.length === 0 ? undefined : l.join(','))
  return {
    colonnes: c.colonnes === 'visees' ? undefined : c.colonnes,
    portee: c.portee === 'tous' ? undefined : c.portee,
    portefeuilles: liste(c.portefeuilles), statuts: liste(c.statuts), priorites: liste(c.priorites),
  }
}
export const requeteGaps = (c: CriteresGaps): string => {
  const p = new URLSearchParams(Object.entries(parametresGaps(c)).flatMap(([k, v]) => (v === undefined ? [] : [[k, v]])))
  const q = p.toString()
  return q === '' ? 'matrice-gaps' : `matrice-gaps?${q}`
}
/** Filtres de colonnes posés (ce que dit le compteur du bouton « Filtres »). */
export const nbFiltresGaps = (c: CriteresGaps): number => c.portefeuilles.length + c.statuts.length + c.priorites.length

/** Groupes de portefeuille consécutifs (le serveur trie les colonnes par portefeuille). */
export const groupesColonnes = (liste: readonly InitiativeColonne[]): { portefeuille: string | null; colonnes: InitiativeColonne[] }[] => {
  const r: { portefeuille: string | null; colonnes: InitiativeColonne[] }[] = []
  for (const c of liste) {
    const dernier = r.at(-1)
    if (dernier?.portefeuille === c.portefeuille) dernier.colonnes.push(c)
    else r.push({ portefeuille: c.portefeuille, colonnes: [c] })
  }
  return r
}
