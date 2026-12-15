import { listeDeUrl } from '~/utils/adherences'
import { PRIORITES } from '~/utils/priorisation'
import type { InitiativeColonne } from '~/api/enjeux.types'

export type { NiveauGap, CouvertureGap, GapMatrice, InitiativeColonne, MatriceGapsApi } from '~/api/enjeux.types'

export const COLONNES_GAPS = ['visees', 'toutes'] as const
export type ColonnesGaps = (typeof COLONNES_GAPS)[number]
export const PORTEES_GAPS = ['tous', 'non_traites'] as const
export type PorteeGaps = (typeof PORTEES_GAPS)[number]

export type CriteresGaps = { colonnes: ColonnesGaps; portee: PorteeGaps; portefeuilles: string[]; statuts: string[]; priorites: string[] }

/** Critères de l'URL : une valeur inconnue retombe sur le défaut. */
export const criteresGapsDeUrl = (q: Record<string, unknown>): CriteresGaps => ({
  colonnes: COLONNES_GAPS.find((c) => c === q['colonnes']) ?? 'visees',
  portee: PORTEES_GAPS.find((p) => p === q['portee']) ?? 'tous',
  portefeuilles: listeDeUrl(q['portefeuilles']),
  statuts: listeDeUrl(q['statuts']),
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
  // L'écran demande toujours ses colonnes en clair : « visees » filtre aussi les gaps sans initiative (le défaut du serveur, lui, les garde).
  const p = new URLSearchParams(Object.entries({ ...parametresGaps(c), colonnes: c.colonnes }).flatMap(([k, v]) => (v === undefined ? [] : [[k, v]])))
  return p.toString()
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
