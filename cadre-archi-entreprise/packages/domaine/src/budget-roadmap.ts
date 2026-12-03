import { exerciceDeTrimestre, trimestresDeExercice, type DebutExercice, type EnveloppeExercice, type EnveloppeGlobale, type Exercice } from './budget.ts'
import { capexParTrimestre, coutSurTroisAns, opexParTrimestre, partEnveloppe, type MontantTrimestre } from './budget-initiative.ts'
import { indexDe, periodeDe, type Placement, type Trimestre } from './consolidation.ts'

// Extension Budget (UX-E03-F03) : budget agrégé d'une roadmap, par initiative, par portefeuille et pour l'ensemble, comparé aux enveloppes.
// Fonctions pures, au trimestre. Règles :
// - capex d'une initiative = son build réparti linéairement sur sa période (`capexParTrimestre`) ;
// - opex = son run annuel ÷ 4 par trimestre, à partir du trimestre qui suit la fin de la période (`opexParTrimestre`), au prorata de l'exercice ;
// - revex = coût de structure **global** (enveloppe globale de l'exercice ÷ 4 par trimestre), jamais par portefeuille ni par initiative ;
// - dépassement = planifié − enveloppe, ligne par ligne (capex, opex) : une marge d'opex ne compense pas un dépassement de capex ;
// - un portefeuille sans enveloppe n'a ni dépassement ni jauge (valeurs `null`).
// Les montants rendus sont arrondis à l'unité de la devise.

/** Une initiative placée : son coût (déjà estimé si le build n'est pas saisi), sa charge et sa période englobante. */
export type InitiativeBudgetee = {
  readonly id: string
  readonly titre: string
  readonly portefeuille: string
  /** Priorité de l'initiative (`p0`, `p1`…), pour l'affichage. */
  readonly priorite?: string | null | undefined
  readonly build: number | null
  readonly runAnnuel: number | null
  /** Le build est une estimation (développeurs ou taille × coût journalier de la squad). */
  readonly estime: boolean
  readonly chargeJh: number | null
  readonly periode: Placement
}

export type PortefeuilleBudgetable = {
  readonly code: string
  readonly enveloppes: readonly EnveloppeExercice[]
  /** Squads de l'enveloppe et développeurs correspondants (extension Capacité active) ; `null` sinon. */
  readonly squads: { readonly nombre: number; readonly dev: number } | null
}

export type EntreeBudgetRoadmap = {
  readonly initiatives: readonly InitiativeBudgetee[]
  readonly portefeuilles: readonly PortefeuilleBudgetable[]
  readonly enveloppesGlobales: readonly EnveloppeGlobale[]
  readonly debutMois: DebutExercice
  readonly exercice: Exercice
  /** Trimestres affichés (la fenêtre de la roadmap) : les lignes par trimestre sont rendues sur eux. */
  readonly trimestres: readonly Trimestre[]
  readonly coutJourSquad: number
}

export type LigneInitiativeBudget = {
  readonly initiative: string
  readonly titre: string
  readonly portefeuille: string
  readonly priorite: string | null
  readonly periode: Placement
  readonly estime: boolean
  readonly chargeJh: number | null
  /** Build (capex total) ; `null` : ni coût ni charge connus. */
  readonly capex: number | null
  readonly runAnnuel: number | null
  readonly capexExercice: number | null
  readonly opexExercice: number | null
  readonly coutTroisAns: number | null
}

export type Enveloppes = { readonly capex: number | null; readonly opex: number | null }

export type BudgetPortefeuille = {
  readonly portefeuille: string
  readonly capex: number
  readonly opex: number
  readonly enveloppeCapex: number | null
  readonly enveloppeOpex: number | null
  /** Capex planifié − enveloppe (positif : dépassement) ; `null` sans enveloppe. */
  readonly ecartCapex: number | null
  readonly ecartOpex: number | null
  readonly depasseCapex: boolean
  readonly depasseOpex: boolean
  /** Part de l'enveloppe consommée (1,13 = 113 %) ; `null` sans enveloppe. */
  readonly partCapex: number | null
  readonly partOpex: number | null
  /** Run annuel en régime : somme des run annuels des initiatives du portefeuille. */
  readonly runAnnuel: number
  readonly chargeJh: number | null
  readonly squads: PortefeuilleBudgetable['squads']
  readonly capexParTrimestre: readonly MontantTrimestre[]
  readonly opexParTrimestre: readonly MontantTrimestre[]
  readonly initiatives: readonly LigneInitiativeBudget[]
  /** Initiatives sans coût ni charge : comptées dans la liste, absentes des sommes. */
  readonly nonChiffrees: number
}

export type BudgetGlobal = {
  readonly capex: number
  readonly opex: number
  /** Revex de l'exercice (enveloppe globale) ; `null` quand il n'est pas saisi. */
  readonly revex: number | null
  readonly total: number
  readonly enveloppe: { readonly capex: number | null; readonly opex: number | null; readonly revex: number | null; readonly total: number | null }
  readonly partCapex: number | null
  readonly partOpex: number | null
  readonly partTotal: number | null
  readonly ecartCapex: number | null
  readonly ecartOpex: number | null
  readonly depasseCapex: boolean
  readonly depasseOpex: boolean
  readonly chargeJh: number | null
  readonly coutJourSquad: number
  readonly capexParTrimestre: readonly MontantTrimestre[]
  readonly opexParTrimestre: readonly MontantTrimestre[]
  readonly revexParTrimestre: readonly (MontantTrimestre | { readonly trimestre: Trimestre; readonly montant: null })[]
}

export type BudgetRoadmap = {
  readonly exercice: Exercice
  readonly exercices: readonly Exercice[]
  readonly debutExerciceMois: DebutExercice
  readonly trimestres: readonly Trimestre[]
  readonly global: BudgetGlobal
  readonly portefeuilles: readonly BudgetPortefeuille[]
  /** Une enveloppe au moins est saisie (globale ou d'un portefeuille) pour l'exercice : sinon aucune comparaison n'est affichée. */
  readonly avecEnveloppes: boolean
}

const arrondi = (v: number): number => Math.round(v)
const somme = (valeurs: readonly number[]): number => valeurs.reduce((s, v) => s + v, 0)
const sommeOuNull = (valeurs: readonly (number | null)[]): number | null => {
  const presentes = valeurs.filter((v): v is number => v !== null)
  return presentes.length === 0 ? null : somme(presentes)
}
const ecart = (montant: number, enveloppe: number | null): number | null => (enveloppe === null ? null : arrondi(montant - enveloppe))

/** Somme de séries par trimestre sur une liste de trimestres donnée. */
const parTrimestre = (series: readonly (readonly MontantTrimestre[])[], trimestres: readonly Trimestre[]): readonly MontantTrimestre[] => {
  const cumul = new Map<string, number>()
  for (const serie of series) for (const m of serie) cumul.set(m.trimestre, (cumul.get(m.trimestre) ?? 0) + m.montant)
  return trimestres.map((trimestre) => ({ trimestre, montant: arrondi(cumul.get(trimestre) ?? 0) }))
}

type Flux = { readonly capex: readonly MontantTrimestre[]; readonly opex: readonly MontantTrimestre[] }

const fluxDe = (i: InitiativeBudgetee, dernierIndex: number): Flux => {
  if (i.build === null) return { capex: [], opex: [] }
  const premierOpex = indexDe(periodeDe(i.periode).fin) + 1
  const nombre = Math.max(0, dernierIndex - premierOpex + 1)
  return { capex: capexParTrimestre(i.build, i.periode), opex: opexParTrimestre(i.runAnnuel ?? 0, i.periode, nombre) }
}

/**
 * Agrège le budget d'une roadmap pour un exercice. Les initiatives fournies sont celles **placées** (la période vient des placements
 * de la composition affichée, ou de ceux d'un brouillon : la même fonction sert F05). Retourne les montants de l'exercice, les lignes
 * par trimestre sur `trimestres`, les enveloppes et les dépassements.
 */
export const agregerBudgetRoadmap = (entree: EntreeBudgetRoadmap): BudgetRoadmap => {
  const { debutMois, exercice } = entree
  const trimestresExercice = trimestresDeExercice(exercice, debutMois)
  const dernierIndex = Math.max(...[...entree.trimestres, ...trimestresExercice].map((t) => indexDe(t)))
  const dansExercice = (m: readonly MontantTrimestre[]): number => arrondi(somme(m.filter((x) => exerciceDeTrimestre(x.trimestre, debutMois) === exercice).map((x) => x.montant)))

  const flux = new Map(entree.initiatives.map((i) => [i.id, fluxDe(i, dernierIndex)] as const))
  const lignesDe = (code: string): readonly LigneInitiativeBudget[] =>
    entree.initiatives.filter((i) => i.portefeuille === code).toSorted((a, b) => Number(a.id > b.id) - Number(a.id < b.id)).map((i) => {
      const f = flux.get(i.id) ?? { capex: [], opex: [] }
      const chiffree = i.build !== null
      return {
        initiative: i.id, titre: i.titre, portefeuille: i.portefeuille, priorite: i.priorite ?? null, periode: i.periode, estime: i.estime, chargeJh: i.chargeJh,
        capex: i.build, runAnnuel: i.runAnnuel,
        capexExercice: chiffree ? dansExercice(f.capex) : null,
        opexExercice: chiffree ? dansExercice(f.opex) : null,
        coutTroisAns: chiffree ? coutSurTroisAns(i.build ?? 0, i.runAnnuel ?? 0) : null,
      }
    })

  const codes = [...new Set([...entree.portefeuilles.map((p) => p.code), ...entree.initiatives.map((i) => i.portefeuille)])]
  const portefeuilles = codes.map((code): BudgetPortefeuille => {
    const param = entree.portefeuilles.find((p) => p.code === code)
    const ini = entree.initiatives.filter((i) => i.portefeuille === code)
    const flx = ini.map((i) => flux.get(i.id) ?? { capex: [], opex: [] })
    const capexParT = parTrimestre(flx.map((f) => f.capex), entree.trimestres)
    const opexParT = parTrimestre(flx.map((f) => f.opex), entree.trimestres)
    const capex = arrondi(somme(flx.map((f) => dansExercice(f.capex))))
    const opex = arrondi(somme(flx.map((f) => dansExercice(f.opex))))
    const env = param?.enveloppes.find((e) => e.exercice === exercice)
    const enveloppeCapex = env?.capex ?? null
    const enveloppeOpex = env?.opex ?? null
    const ecartCapex = ecart(capex, enveloppeCapex)
    const ecartOpex = ecart(opex, enveloppeOpex)
    const charges = ini.map((i) => i.chargeJh).filter((c): c is number => c !== null)
    return {
      portefeuille: code, capex, opex, enveloppeCapex, enveloppeOpex, ecartCapex, ecartOpex,
      depasseCapex: ecartCapex !== null && ecartCapex > 0, depasseOpex: ecartOpex !== null && ecartOpex > 0,
      partCapex: partEnveloppe(capex, enveloppeCapex), partOpex: partEnveloppe(opex, enveloppeOpex),
      runAnnuel: arrondi(somme(ini.map((i) => i.runAnnuel ?? 0))),
      chargeJh: charges.length === 0 ? null : somme(charges),
      squads: param?.squads ?? null,
      capexParTrimestre: capexParT, opexParTrimestre: opexParT,
      initiatives: lignesDe(code), nonChiffrees: ini.filter((i) => i.build === null).length,
    }
  })

  // Global : l'enveloppe globale de l'exercice ; à défaut, la somme des enveloppes de portefeuille (jamais de ligne « non alloué »).
  const globale = entree.enveloppesGlobales.find((e) => e.exercice === exercice)
  const enveloppeCapex = globale?.capex ?? sommeOuNull(portefeuilles.map((p) => p.enveloppeCapex))
  const enveloppeOpex = globale?.opex ?? sommeOuNull(portefeuilles.map((p) => p.enveloppeOpex))
  const revex = globale?.revex ?? null
  const capex = somme(portefeuilles.map((p) => p.capex))
  const opex = somme(portefeuilles.map((p) => p.opex))
  const total = capex + opex + (revex ?? 0)
  const enveloppeTotal = sommeOuNull([enveloppeCapex, enveloppeOpex, revex])
  const charges = portefeuilles.map((p) => p.chargeJh).filter((c): c is number => c !== null)
  const revexParTrimestre = entree.trimestres.map((trimestre) => {
    const e = exerciceDeTrimestre(trimestre, debutMois)
    const r = entree.enveloppesGlobales.find((g) => g.exercice === e)?.revex ?? null
    return r === null ? { trimestre, montant: null } : { trimestre, montant: arrondi(r / 4) }
  })
  const ecartCapexG = ecart(capex, enveloppeCapex)
  const ecartOpexG = ecart(opex, enveloppeOpex)
  const global: BudgetGlobal = {
    capex, opex, revex, total,
    enveloppe: { capex: enveloppeCapex, opex: enveloppeOpex, revex, total: enveloppeTotal },
    partCapex: partEnveloppe(capex, enveloppeCapex), partOpex: partEnveloppe(opex, enveloppeOpex), partTotal: partEnveloppe(total, enveloppeTotal),
    ecartCapex: ecartCapexG, ecartOpex: ecartOpexG,
    depasseCapex: ecartCapexG !== null && ecartCapexG > 0, depasseOpex: ecartOpexG !== null && ecartOpexG > 0,
    chargeJh: charges.length === 0 ? null : somme(charges), coutJourSquad: entree.coutJourSquad,
    capexParTrimestre: parTrimestre(portefeuilles.map((p) => p.capexParTrimestre), entree.trimestres),
    opexParTrimestre: parTrimestre(portefeuilles.map((p) => p.opexParTrimestre), entree.trimestres),
    revexParTrimestre,
  }

  const exercices = [...new Set(entree.trimestres.flatMap((t) => { const e = exerciceDeTrimestre(t, debutMois); return e === null ? [] : [e] }))].toSorted((a, b) => a - b)
  const avecEnveloppes = enveloppeTotal !== null
  return { exercice, exercices: exercices.includes(exercice) ? exercices : [...exercices, exercice].toSorted((a, b) => a - b), debutExerciceMois: debutMois, trimestres: entree.trimestres, global, portefeuilles, avecEnveloppes }
}
