import { arrondi2 } from './capacite.ts'

// Chiffrage en développeurs (UX-E03-F06) : coût d'un trimestre = nb dev × coefficient projet × jours productifs du trimestre × coût journalier
// d'une squad. Le coefficient (1,8) est le passage d'un développeur à une équipe projet (PO, QA, chef de projet…), pas un coût chargé.
// Sans développeurs saisis, la taille T-shirt reste la base : charge (j·h) × coût journalier d'une squad. Fonctions pures, aucune IA.

export type ParametresChiffrage = {
  readonly coefficientProjet: number
  /** Jours productifs d'un trimestre (gabarit principal du portefeuille, L5-E01). */
  readonly joursProductifsTrimestre: number
  readonly coutJourSquad: number
}

/** Coût d'un trimestre pour `dev` développeurs, arrondi à l'unité de la devise. */
export const coutTrimestreDev = (dev: number, p: ParametresChiffrage): number => Math.round(dev * p.coefficientProjet * p.joursProductifsTrimestre * p.coutJourSquad)

/** Coût d'un développeur pendant un trimestre (non arrondi) : sert à convertir un dépassement en budget. */
export const coutDevTrimestre = (p: ParametresChiffrage): number => p.coefficientProjet * p.joursProductifsTrimestre * p.coutJourSquad

/** Charge en j·h dérivée de développeurs : `dev × jours productifs × nombre de trimestres`. */
export const chargeJhDeDev = (dev: number, trimestres: number, joursProductifsTrimestre: number): number => arrondi2(dev * joursProductifsTrimestre * trimestres)

export type ChiffrageUnite = {
  /** `dev` : les développeurs pilotent ; `taille` : charge issue de la taille ou de la charge directe ; `null` : non chiffré. */
  readonly origine: 'dev' | 'taille' | null
  readonly chargeJh: number | null
  readonly cout: number | null
}

/**
 * Chiffre un lot (ou le lot implicite d'une initiative) : si les développeurs par trimestre sont renseignés, ils pilotent (charge dérivée, coût
 * avec le coefficient projet) ; sinon la charge en j·h (taille ou charge directe) est valorisée au coût journalier de la squad ; sinon non chiffré.
 * `trimestres` : durée du placement du lot (au moins un trimestre).
 */
export const chiffrerUnite = (
  u: { readonly devParTrimestre: number | null | undefined; readonly chargeJh: number | null; readonly trimestres: number }, p: ParametresChiffrage,
): ChiffrageUnite => {
  const n = Math.max(1, u.trimestres)
  if (u.devParTrimestre !== null && u.devParTrimestre !== undefined) {
    return { origine: 'dev', chargeJh: chargeJhDeDev(u.devParTrimestre, n, p.joursProductifsTrimestre), cout: coutTrimestreDev(u.devParTrimestre, p) * n }
  }
  if (u.chargeJh === null) return { origine: null, chargeJh: null, cout: null }
  return { origine: 'taille', chargeJh: u.chargeJh, cout: Math.round(u.chargeJh * p.coutJourSquad) }
}

/** Somme de coûts partiellement chiffrés : `null` quand aucun n'est chiffré. */
export const sommeChiffree = (valeurs: readonly (number | null)[]): number | null => {
  const presentes = valeurs.filter((v): v is number => v !== null)
  return presentes.length === 0 ? null : presentes.reduce((s, v) => s + v, 0)
}

export type EntreeChiffrageInitiative = {
  /** Chiffrage propre de l'initiative (sans lot, ou quand aucun lot n'est chiffré) ; `trimestres` : durée de son placement. */
  readonly propre: { readonly devParTrimestre: number | null | undefined; readonly chargeJh: number | null; readonly trimestres: number }
  readonly lots: readonly { readonly devParTrimestre: number | null | undefined; readonly chargeJh: number | null; readonly trimestres: number }[]
}

export type ChiffrageInitiative = {
  readonly lots: readonly ChiffrageUnite[]
  readonly chargeJh: number | null
  /** Build estimé : somme des coûts des lots chiffrés, à défaut le coût propre de l'initiative ; `null` : rien n'est chiffré. */
  readonly cout: number | null
  readonly origine: 'dev' | 'taille' | 'mixte' | null
}

/**
 * Chiffre une initiative : la **somme de ses lots** chiffrés ; les développeurs et la taille de l'initiative ne servent que sans lot, ou quand
 * aucun lot n'est chiffré (comme la charge répartie du moteur de capacité).
 */
export const chiffrerInitiative = (e: EntreeChiffrageInitiative, p: ParametresChiffrage): ChiffrageInitiative => {
  const lots = e.lots.map((l) => chiffrerUnite(l, p))
  const chiffres = lots.filter((l) => l.cout !== null)
  const unites = chiffres.length > 0 ? chiffres : [chiffrerUnite(e.propre, p)]
  const origines = new Set(unites.flatMap((u) => (u.origine === null ? [] : [u.origine])))
  let origine: ChiffrageInitiative['origine'] = null
  if (origines.size > 1) origine = 'mixte'
  else if (origines.has('dev')) origine = 'dev'
  else if (origines.has('taille')) origine = 'taille'
  return { lots, chargeJh: sommeChiffree(unites.map((u) => u.chargeJh)), cout: sommeChiffree(unites.map((u) => u.cout)), origine }
}
