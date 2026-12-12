import type { Badges } from '~/utils/menu'

/** Sous-ensemble des sorties d'API utile aux badges (les contrats complets sont côté API). */
export type SourceFlash = {
  indicateurs: {
    initiativesEnInstruction: number
    decisionsAArbitrer: { total: number; plusDe30Jours: number }
    ncOuvertes: { total: number }
  }
}
export type SourceMatrice = { alertes: { gapsSansInitiative: readonly unknown[] } }
export type SourceListe = readonly unknown[]

/** Un badge à zéro n'est pas affiché ; seul celui des ADR passe en alerte (rouge si au moins un attend plus de 30 j). */
const badge = (valeur: number, alerte = false) => (valeur > 0 ? { valeur, alerte } : undefined)

export const calculerBadges = (sources: {
  flash?: SourceFlash | undefined
  matrice?: SourceMatrice | undefined
  reglesActives?: SourceListe | undefined
  technologiesActives?: SourceListe | undefined
}): Badges => {
  const badges: Badges = {}
  const f = sources.flash
  if (f !== undefined) {
    const i = badge(f.indicateurs.initiativesEnInstruction)
    if (i) badges.initiativesEnInstruction = i
    const a = badge(f.indicateurs.decisionsAArbitrer.total, f.indicateurs.decisionsAArbitrer.plusDe30Jours > 0)
    if (a) badges.decisionsEnAttente = a
    const n = badge(f.indicateurs.ncOuvertes.total)
    if (n) badges.ncOuvertes = n
  }
  if (sources.matrice !== undefined) {
    const g = badge(sources.matrice.alertes.gapsSansInitiative.length)
    if (g) badges.gapsSansInitiative = g
  }
  if (sources.reglesActives !== undefined) {
    const r = badge(sources.reglesActives.length)
    if (r) badges.reglesActives = r
  }
  if (sources.technologiesActives !== undefined) {
    const tec = badge(sources.technologiesActives.length)
    if (tec) badges.technologiesActives = tec
  }
  return badges
}
