import type { LotInitiative } from './lots.ts'
import type { RunInitiative, SousEnveloppe } from './budget.ts'
import { budgetDuLot } from './budget-lots.ts'
import { calendrierDepuisLots, placementsDeInitiative, lotsAvantDemarrage } from './lots-dates.ts'
import { tjmInterne, type TjmDesNiveaux } from './tjm.ts'
import { indexDe, trimestreDe, type Trimestre } from './temps.ts'

// Onglets Planning et Budget de la fiche, lot par lot (UX-E40, LLD `docs/lld/planning-budget-lots.md` § 4) : tout est calculé ici, jamais saisi ni stocké.
// RG-LOT-02 période = étendue des lots, RG-BUD-01 build = cumul des lots, RG-BUD-02 run annuel dès le trimestre qui suit le dernier lot (demandé = build + 1re année),
// RG-BUD-03 répartition par trimestre selon les lots, RG-BUD-04 une ligne d'état Demandé → Retenu → Consommé → Atterrissage.

export type InitiativePlanningBudget = {
  readonly id: string
  readonly demarrage: Trimestre | null
  readonly dureeTrimestres: number | null
  readonly lots: readonly LotInitiative[]
  readonly sousEnveloppes: readonly SousEnveloppe[]
  readonly run: RunInitiative | null
  readonly coutTotalAlloue: number | null
  readonly campagneRetenue: string | null
  readonly consomme: readonly { readonly trimestre: Trimestre; readonly euros: number }[]
  readonly statut: string
}

export type LotPlanningBudget = {
  readonly id: string
  readonly titre: string
  readonly parDefaut: boolean
  readonly statut: string
  readonly equipe: string | null
  readonly debut: Trimestre | null
  readonly fin: Trimestre | null
  readonly duree: number
  readonly dependDe: readonly string[]
  readonly avantDemarrage: boolean
  readonly capex: number
  readonly opex: number
  readonly total: number
  readonly externe: number
  /** Interne, accompagnement compris (RG-BUD-05). */
  readonly interne: number
  /** Accompagnement interne de l'externe du lot, déjà compris dans `total`, `capex` et `interne`. */
  readonly accompagnement: number
  /** RG-BUD-23 : transverses (architecture comprise) en plus du coût saisi, déjà compris dans `total`, `capex` et `interne` ; 0 si la case est décochée. */
  readonly transverses: number
}

/** RG-CHG-01 : charge indicative d'un lot (jamais une affectation) : budget interne ÷ TJ résolu, répartie sur la durée du lot. */
export type ChargeDeLot = {
  readonly lot: string
  readonly equipe: string | null
  readonly tj: number
  readonly origineTj: 'equipe' | 'portefeuille' | 'global'
  readonly jours: number
  readonly etp: number
  readonly duree: number
  readonly interne: number
}

export type ContexteCharge = { readonly tjm: TjmDesNiveaux; readonly joursTrimestre: number; readonly portefeuille: string | null; readonly equipeInitiative: string | null }

export type VuePlanningBudget = {
  readonly periode: { readonly debut: Trimestre; readonly fin: Trimestre; readonly duree: number } | null
  readonly lots: readonly LotPlanningBudget[]
  readonly build: { readonly capex: number; readonly opex: number; readonly total: number; readonly externe: number; readonly accompagnement: number; readonly transverses: number }
  readonly run: { readonly annuel: number; readonly debut: Trimestre | null } | null
  /** RG-BUD-02 : build + première année de run. */
  readonly demande: number
  readonly etat: { readonly demande: number; readonly retenu: number | null; readonly consomme: number; readonly atterrissage: number; readonly releves: number }
  readonly repartition: readonly { readonly trimestre: Trimestre; readonly lots: readonly string[]; readonly prevu: number; readonly consomme: number | null }[]
  /** Part du build tombant dans chaque année civile (pour la tuile « Part de l'année »). */
  readonly parAnnee: Readonly<Record<string, number>>
  readonly alertes: readonly string[]
  /** Charge par lot, indicative (le budget reste maître) ; absente sans exercice. */
  readonly charge: readonly ChargeDeLot[]
}

/** Parts entières égales d'un montant sur `n` trimestres : arrondi à l'euro, le reste sur le dernier (total exact, RG-BUD-03). */
export const repartirEnParts = (montant: number, n: number): number[] => {
  const base = Math.floor(montant / n)
  return Array.from({ length: n }, (_, k) => (k === n - 1 ? montant - base * (n - 1) : base))
}

const anneeDe = (t: Trimestre): string => t.slice(0, 4)

export const vuePlanningBudget = (i: InitiativePlanningBudget, accompagnementPct: number, duree_max?: number, contexte?: ContexteCharge, transversesPct = 0): VuePlanningBudget => {
  const datee = { id: i.id as never, statut: i.statut, demarrage: i.demarrage, dureeTrimestres: i.dureeTrimestres, lots: i.lots }
  const placements = placementsDeInitiative(datee)
  const avant = lotsAvantDemarrage(datee)
  const actifs = i.lots.filter((l) => l.statut !== 'abandonne')
  const lots: LotPlanningBudget[] = i.lots.map((l) => {
    const p = placements[l.id]
    const b = budgetDuLot(i.sousEnveloppes, l)
    // RG-BUD-02 et 05 : l'accompagnement interne de l'externe (taux de l'exercice × externe du lot) s'ajoute au build du lot, en interne et en capex.
    const acc = Math.round((b.externe * accompagnementPct) / 100)
    // RG-BUD-23 : transverses « en plus » = Σ % × (coût saisi du lot + accompagnement), interne et capex.
    const tr = Math.round(((b.total + acc) * transversesPct) / 100)
    return {
      id: l.id, titre: l.titre, parDefaut: l.parDefaut === true, statut: l.statut, equipe: l.equipe,
      debut: p?.debut ?? null, fin: p === undefined ? null : trimestreDe(indexDe(p.debut) + p.duree - 1), duree: p?.duree ?? l.dureeTrimestres ?? 1,
      dependDe: l.liens.filter((x) => x.type === 'depend_de').map((x) => x.cible),
      avantDemarrage: avant.has(l.id), capex: b.capex + acc + tr, opex: b.opex, total: b.total + acc + tr, externe: b.externe, interne: b.interne + acc + tr, accompagnement: acc, transverses: tr,
    }
  })
  const compte = lots.filter((l) => l.statut !== 'abandonne')
  const build = {
    capex: compte.reduce((t, l) => t + l.capex, 0), opex: compte.reduce((t, l) => t + l.opex, 0),
    total: compte.reduce((t, l) => t + l.total, 0), externe: compte.reduce((t, l) => t + l.externe, 0),
    accompagnement: compte.reduce((t, l) => t + l.accompagnement, 0),
    transverses: compte.reduce((t, l) => t + l.transverses, 0),
  }
  const etendue = calendrierDepuisLots(datee)
  const places = Object.values(placements)
  const debutIdx = places.length === 0 ? null : Math.min(...places.map((p) => indexDe(p.debut)))
  const finIdx = places.length === 0 ? null : Math.max(...places.map((p) => indexDe(p.debut) + p.duree))
  const periode = debutIdx === null || finIdx === null ? null : { debut: trimestreDe(debutIdx), fin: trimestreDe(finIdx - 1), duree: finIdx - debutIdx }
  const run = i.run === null ? null : { annuel: i.run.annuel, debut: finIdx === null ? null : trimestreDe(finIdx) }
  const demande = build.total + (i.run?.annuel ?? 0)
  const trimestres = new Map<string, { lots: string[]; prevu: number }>()
  for (const l of compte) {
    if (l.debut === null || l.total === 0) continue
    const parts = repartirEnParts(l.total, l.duree)
    parts.forEach((montant, k) => {
      const t = trimestreDe(indexDe(l.debut as Trimestre) + k)
      const ligne = trimestres.get(t) ?? { lots: [], prevu: 0 }
      if (!ligne.lots.includes(l.id)) ligne.lots.push(l.id)
      ligne.prevu += montant
      trimestres.set(t, ligne)
    })
  }
  const releve = new Map(i.consomme.map((r) => [r.trimestre as string, r.euros]))
  const repartition = [...trimestres.entries()].toSorted((a, b) => indexDe(a[0] as Trimestre) - indexDe(b[0] as Trimestre)).map(([t, v]) => ({ trimestre: t as Trimestre, lots: v.lots, prevu: v.prevu, consomme: releve.get(t) ?? null }))
  const parAnnee: Record<string, number> = {}
  for (const r of repartition) parAnnee[anneeDe(r.trimestre)] = (parAnnee[anneeDe(r.trimestre)] ?? 0) + r.prevu
  const consomme = i.consomme.reduce((t, r) => t + r.euros, 0)
  const retenu = i.campagneRetenue === null ? null : (i.coutTotalAlloue ?? demande)
  const alertes: string[] = []
  if (avant.size > 0) alertes.push('lot_avant_demarrage')
  if (duree_max !== undefined && periode !== null && periode.duree > duree_max) alertes.push('duree_hors_borne')
  if (actifs.length > 0 && etendue === null) alertes.push('lots_non_places')
  const charge: ChargeDeLot[] = contexte === undefined ? [] : compte.filter((l) => l.interne > 0).map((l) => {
    const equipe = l.equipe ?? contexte.equipeInitiative
    const tj = tjmInterne(contexte.tjm, { portefeuille: contexte.portefeuille, equipe })
    const jours = l.interne / tj.valeur
    return { lot: l.id, equipe, tj: tj.valeur, origineTj: tj.origine, jours: Math.round(jours), etp: Math.round((jours / (contexte.joursTrimestre * l.duree)) * 10) / 10, duree: l.duree, interne: l.interne }
  })
  return { periode, lots, build, run, demande, etat: { demande, retenu, consomme, atterrissage: retenu ?? demande, releves: i.consomme.length }, repartition, parAnnee, alertes, charge }
}
