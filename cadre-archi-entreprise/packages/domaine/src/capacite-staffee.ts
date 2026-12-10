import { equipeActiveAuTrimestre, type Equipe } from './equipes.ts'
import type { Trimestre } from './temps.ts'

// Capacité staffée (LLD `docs/lld/exercice-budgetaire.md` § 2.2) : la capacité en ETP d'un portefeuille se déduit des équipes du Paramétrage, trimestre
// par trimestre ; elle n'est plus saisie dans l'exercice. Fonctions pures : l'application lit les équipes et passe la capacité aux calculs du Budget.

/**
 * Capacité d'un portefeuille sur un trimestre, en ETP. `portefeuille` nul : le total du périmètre (somme des portefeuilles, nulle si aucun n'a d'équipe).
 * Une capacité nulle se lit « indéfinie » (aucune équipe déclarée) ; zéro est une vraie capacité (équipes déclarées, aucune active ce trimestre).
 */
export type CapaciteParTrimestre = (portefeuille: string | null, trimestre: Trimestre) => number | null

/** Aucune capacité connue (sans équipes, ou extension Capacité inactive). */
export const SANS_CAPACITE: CapaciteParTrimestre = () => null

type EquipeCapacite = Pick<Equipe, 'portefeuille' | 'personnes' | 'active' | 'debut' | 'fin'>

/**
 * Capacité staffée d'un portefeuille sur un trimestre : la somme des ETP (`personnes`) de ses équipes actives ce trimestre (actives, et dans leur période
 * si elles en ont une). Nulle quand le portefeuille n'a aucune équipe déclarée.
 */
export const capaciteStaffee = (equipes: readonly EquipeCapacite[], portefeuille: string, trimestre: string): number | null => {
  const siennes = equipes.filter((e) => e.portefeuille === portefeuille)
  if (siennes.length === 0) return null
  return siennes.filter((e) => equipeActiveAuTrimestre(e, trimestre)).reduce((s, e) => s + e.personnes, 0)
}

/** La capacité par trimestre des équipes du paramétrage, sur les portefeuilles `codes` (le total ne compte qu'eux). */
export const capacitesDesEquipes = (equipes: readonly EquipeCapacite[], codes: readonly string[]): CapaciteParTrimestre => (portefeuille, trimestre) => {
  if (portefeuille !== null) return capaciteStaffee(equipes, portefeuille, trimestre)
  const parCode = codes.map((c) => capaciteStaffee(equipes, c, trimestre)).filter((c): c is number => c !== null)
  return parCode.length === 0 ? null : parCode.reduce((s, c) => s + c, 0)
}

/** Capacités d'un portefeuille (ou du total) sur une suite de trimestres. */
export const capaciteSurTrimestres = (capacites: CapaciteParTrimestre, portefeuille: string | null, trimestres: readonly Trimestre[]): (number | null)[] =>
  trimestres.map((q) => capacites(portefeuille, q))

/** Moyenne des capacités connues sur les trimestres (repère de l'exercice : Budget > Paramètres) ; nulle si aucune n'est connue. Au centième. */
export const capaciteMoyenne = (capacites: CapaciteParTrimestre, portefeuille: string | null, trimestres: readonly Trimestre[]): number | null => {
  const connues = capaciteSurTrimestres(capacites, portefeuille, trimestres).filter((c): c is number => c !== null)
  return connues.length === 0 ? null : Math.round((connues.reduce((s, c) => s + c, 0) / connues.length) * 100) / 100
}

/** Plus forte capacité connue sur les trimestres (repère d'une série de la Roadmap) ; nulle si aucune n'est connue. */
export const capaciteMaximale = (capacites: readonly (number | null)[]): number | null => {
  const connues = capacites.filter((c): c is number => c !== null)
  return connues.length === 0 ? null : Math.max(...connues)
}
