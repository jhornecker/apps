import type { Badge, Badges } from '~/utils/menu'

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
const badge = (valeur: number, alerte = false): Badge | undefined => (valeur > 0 ? { valeur, alerte } : undefined)

export const calculerBadges = (sources: {
  flash?: SourceFlash | undefined
  matrice?: SourceMatrice | undefined
  reglesActives?: SourceListe | undefined
  technologiesActives?: SourceListe | undefined
}): Badges => {
  const f = sources.flash
  const candidats: readonly (readonly [keyof Badges, Badge | undefined])[] = [
    ['initiativesEnInstruction', f === undefined ? undefined : badge(f.indicateurs.initiativesEnInstruction)],
    ['decisionsEnAttente', f === undefined ? undefined : badge(f.indicateurs.decisionsAArbitrer.total, f.indicateurs.decisionsAArbitrer.plusDe30Jours > 0)],
    ['ncOuvertes', f === undefined ? undefined : badge(f.indicateurs.ncOuvertes.total)],
    ['gapsSansInitiative', sources.matrice === undefined ? undefined : badge(sources.matrice.alertes.gapsSansInitiative.length)],
    ['reglesActives', sources.reglesActives === undefined ? undefined : badge(sources.reglesActives.length)],
    ['technologiesActives', sources.technologiesActives === undefined ? undefined : badge(sources.technologiesActives.length)],
  ]
  const badges: Badges = {}
  for (const [cle, b] of candidats) if (b) badges[cle] = b
  return badges
}
