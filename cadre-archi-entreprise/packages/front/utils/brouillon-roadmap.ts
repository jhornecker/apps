import type { ParametresVueApi } from '~/utils/brouillon-base'

/** Formes de l'API du brouillon de roadmap (UX-E02) telles que le front les lit. Aucun calcul métier ici : seulement de la présentation. */
export type EcartBrouillonApi = { initiative: string; debut: string | null; fin: string | null; annulee: boolean }
export type PostitApi = { id: string; initiative: string | null; texte: string; x: number | null; y: number | null; auteur: string; date: string }
export type BrouillonApi = {
  nom: string; creePar: string; creeLe: string; modifieLe: string; version: number; curseur: number; empreinteVigueur: string
  /** Base figée à l'ouverture et paramètres courants (absents des brouillons antérieurs à UX-E03-F07). */
  base?: ParametresVueApi; parametres?: ParametresVueApi
  ecarts: readonly EcartBrouillonApi[]; journal: readonly { type: 'ecart' | 'postit'; groupe: number | null; date: string; auteur: string }[]; postits: readonly PostitApi[]
}
export type PeriodeApi = { debut: string; fin: string }
export type LigneBrouillonApi = { initiative: string; titre: string; portefeuille: string | null; vigueur: PeriodeApi | null; brouillon: PeriodeApi | null; annulee: boolean; modifiee: boolean; notes: number }
export type VueBrouillonApi = { lignes: readonly LigneBrouillonApi[] } | null
export type LigneImpactApi = { id: string; a: string; b: string; niveau: 'rouge' | 'orange' | null; aTitre: string; bTitre: string }
export type PaireApi = { a: string; b: string; aTitre: string; bTitre: string; score: number }
export type ImpactBrouillonApi = {
  nom: string
  dependancesNonTenues: { vigueur: number; brouillon: number; ecart: number }
  adherencesProposees: { vigueur: number; brouillon: number; ecart: number }
  nouvelles: readonly LigneImpactApi[]; resolues: readonly LigneImpactApi[]; caduques: readonly LigneImpactApi[]
  adherencesNouvelles: readonly PaireApi[]; adherencesResolues: readonly PaireApi[]; annulees: readonly string[]
} | null
export type PlanValidationApi = {
  scenarios: readonly { portefeuille: string; titre: string; placements: readonly { lot: string; debut: string; duree: number }[]; notes: readonly string[] }[]
  abandons: readonly { initiative: string; titre: string }[]; dejaFinales: readonly string[]; dependancesNonTenues: number; roadmapChangee: boolean
}

const indexDe = (t: string): number => Number(t.slice(0, 4)) * 4 + Number(t.slice(6)) - 1
export const trimestreDe = (i: number): string => `${String(Math.floor(i / 4))}-T${String((i % 4) + 1)}`

/** Décale un trimestre `AAAA-Tn` de `n` trimestres (négatif : vers le passé). */
export const decaler = (t: string, n: number): string => trimestreDe(indexDe(t) + n)

/** Trimestres affichés : de la période la plus précoce à la plus tardive des lignes (vigueur et brouillon), une marge de deux trimestres de chaque côté. */
export const fenetre = (lignes: readonly LigneBrouillonApi[]): readonly string[] => {
  const bornes = lignes.flatMap((l) => [l.vigueur, l.brouillon]).flatMap((p) => (p === null ? [] : [indexDe(p.debut), indexDe(p.fin)]))
  if (bornes.length === 0) return []
  const debut = Math.min(...bornes) - 2
  const fin = Math.max(...bornes) + 2
  return Array.from({ length: fin - debut + 1 }, (_, i) => trimestreDe(debut + i))
}

/** Colonne CSS (à partir de 1) d'un trimestre dans la fenêtre, et nombre de colonnes d'une période. */
export const colonne = (fen: readonly string[], t: string): number => fen.indexOf(t) + 1
export const largeur = (p: PeriodeApi): number => indexDe(p.fin) - indexDe(p.debut) + 1

/** Nouvelle période après un geste, calée au trimestre : `deplacer` (début et fin), `debut` ou `fin` (redimensionnement). Durée minimale d'un trimestre. */
export const apresGeste = (p: PeriodeApi, geste: 'deplacer' | 'debut' | 'fin', delta: number): PeriodeApi => {
  if (geste === 'deplacer') return { debut: decaler(p.debut, delta), fin: decaler(p.fin, delta) }
  if (geste === 'debut') return { debut: indexDe(decaler(p.debut, delta)) > indexDe(p.fin) ? p.fin : decaler(p.debut, delta), fin: p.fin }
  return { debut: p.debut, fin: indexDe(decaler(p.fin, delta)) < indexDe(p.debut) ? p.debut : decaler(p.fin, delta) }
}

/** « Δ » entre deux périodes, en trimestres : décalage du début et variation de durée. */
export const ecartDePeriodes = (vigueur: PeriodeApi, brouillon: PeriodeApi): { decalage: number; duree: number } => ({
  decalage: indexDe(brouillon.debut) - indexDe(vigueur.debut), duree: largeur(brouillon) - largeur(vigueur),
})
