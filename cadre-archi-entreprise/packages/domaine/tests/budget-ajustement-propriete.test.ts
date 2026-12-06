import { describe, expect, it } from 'vitest'
import {
  PortesInitiative, ajustementAEcrire, controlerAjustement, etalementAEcrire, etatArbitrageArrondi, imputerAjustement, indexDe, montantsInitiative, repartirAuPlusFortReste,
  trimestreDe, trimestresDeExercice, apercuArbitrage, type ContexteMontants, type InitiativeMontants,
} from '../src/index.ts'
import { entierEntre, mulberry32 } from './fixtures/alea.ts'

// Propriétés de l'ajustement au prorata (UX-E04-L6, § R3.8) : 500 tirages déterministes (graine fixe).

const T = trimestresDeExercice(2027, 1)
const CTX: ContexteMontants = {
  exercice: 'EXE-2027' as ContexteMontants['exercice'], trimestres: [T[0], T[1], T[2], T[3]], accompagnementExternePct: 15, tj: 700, tjTransverse: 700, joursProductifsTrimestre: 50, transverses: [],
}
const E0 = indexDe(CTX.trimestres[0])
const ini = (p: Partial<InitiativeMontants>): InitiativeMontants => ({
  id: 'INI-001' as InitiativeMontants['id'], sousEnveloppes: [], coutTotalAlloue: null, run: null, demarrage: null, etalement: null, statutBudget: 'qualifiee',
  transversesPct: {}, dateSouhaitee: null, dureeTrimestres: null, validation: 'idee', portes: PortesInitiative.parse({}), ...p,
})
const m = (i: InitiativeMontants) => montantsInitiative(i, CTX)
const somme = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0)

type Tirage = { readonly i: InitiativeMontants; readonly nouveau: number }

/** Tire une initiative (D de 1 k€ à 50 M€, durée 1 à 12, départ de T−8 à T+6, étalement nul ou dans ]0, plafond]) et un nouveau coût de `ant` à `3 × D`. */
const tirages = (n: number, graine: number): Tirage[] => {
  const alea = mulberry32(graine)
  const sortie: Tirage[] = []
  while (sortie.length < n) {
    const demande = Math.round(1_000 + alea() * 49_999_000)
    const base = ini({
      sousEnveloppes: [{ libelle: null, montant: demande, nature: 'capex', source: 'interne' }],
      demarrage: trimestreDe(E0 + entierEntre(alea, -8, 6)), dureeTrimestres: entierEntre(alea, 1, 12),
    })
    const plafond = m(base).plafondBuildExercice
    const etale = alea() < 0.5 && plafond > 100
    const i = etale ? ini({ ...base, etalement: etalementAEcrire(base, CTX, plafond * (0.05 + 0.95 * alea())) }) : base
    const ant = m(i).partAnterieure
    const nouveau = Math.ceil(ant + alea() * (3 * demande - ant))
    if (controlerAjustement(i, CTX, nouveau) === null) sortie.push({ i, nouveau })
  }
  return sortie
}
const TIRAGES = tirages(500, 20_261_206)
const base = (t: Tirage) => {
  const avant = m(t.i)
  return { avant, build: avant.buildExercice, report: avant.report, base: avant.buildExercice + avant.report }
}
const reecrit = (t: Tirage, nouveau = t.nouveau): InitiativeMontants => ({ ...t.i, ...ajustementAEcrire(t.i, CTX, nouveau) })

describe('ajustement au prorata, propriétés (500 tirages)', () => {
  it('1. antérieur + B\' + R\' = A\', non arrondi, puis après écriture et relecture', () => {
    for (const t of TIRAGES) {
      const { avant } = base(t)
      const { build, report } = imputerAjustement(t.i, CTX, t.nouveau)
      expect(avant.partAnterieure + build + report).toBeCloseTo(t.nouveau, 6)
      const apres = m(reecrit(t))
      expect(apres.partAnterieure + apres.buildExercice + apres.report).toBeCloseTo(apres.coutTotalAlloue, 6)
      expect(apres.coutTotalAlloue).toBe(t.nouveau)
    }
  })

  it('2. l\'arrondi d\'affichage (RG-AJU-06) : la somme des trois entiers est exactement A\'', () => {
    for (const t of TIRAGES) {
      const a = etatArbitrageArrondi(apercuArbitrage(t.i, CTX, { coutTotal: t.nouveau }).apres)
      expect(a.partAnterieure + a.buildExercice + a.report).toBe(t.nouveau)
      expect(a.coutTotalAlloue).toBe(t.nouveau)
    }
  })

  it('3. la part antérieure ne change pas', () => {
    for (const t of TIRAGES) expect(m(reecrit(t)).partAnterieure).toBeCloseTo(m(t.i).partAnterieure, 6)
  })

  it('4. B\' ÷ S\' = B ÷ S (à 1 € près sur B\') quand S ≥ 0,5', () => {
    for (const t of TIRAGES) {
      const { avant, build, base: s } = base(t)
      if (s < 0.5) continue
      const sNouveau = t.nouveau - avant.partAnterieure
      expect(Math.abs(m(reecrit(t)).buildExercice - (build * sNouveau) / s)).toBeLessThanOrEqual(1)
    }
  })

  it('5. une initiative non étalée reste non étalée', () => {
    for (const t of TIRAGES) if (t.i.etalement === null) expect(ajustementAEcrire(t.i, CTX, t.nouveau).etalement).toBeNull()
  })

  it('6. la durée effective ne change pas quand S ≥ 0,5, n > 0 et B\' ≥ n euros', () => {
    let verifies = 0
    for (const t of TIRAGES) {
      const { avant, base: s } = base(t)
      const apres = m(reecrit(t))
      const n = [0, 1, 2, 3].filter((k) => (avant.phasage.find((l) => l.trimestre === CTX.trimestres[k])?.build ?? 0) > 0).length
      // le phasage borne le report à 40 trimestres : un étalement extrême sort de la propriété
      const complet = (x: typeof avant): boolean => Math.abs(somme(x.phasage.map((l) => l.build)) - x.coutTotalAlloue) < 0.5
      if (s < 0.5 || n === 0 || apres.buildExercice < n || !complet(avant) || !complet(apres)) continue
      verifies++
      expect(apres.dureeEffective).toBe(avant.dureeEffective)
    }
    expect(verifies).toBeGreaterThan(100)
  })

  it('7. aller-retour A → A\' → A rend B à 1 € près (hausse) ; à 0,5 × S ÷ S\' + 0,5 près (baisse)', () => {
    for (const t of TIRAGES) {
      const { avant, build, base: s } = base(t)
      if (s < 0.5) continue
      const sNouveau = t.nouveau - avant.partAnterieure
      if (sNouveau < 0.5) continue
      const aller = reecrit(t)
      const aSoi = Math.round(avant.coutTotalAlloue)
      if (controlerAjustement(aller, CTX, aSoi) !== null) continue
      const retour = m({ ...aller, ...ajustementAEcrire(aller, CTX, aSoi) })
      expect(Math.abs(retour.buildExercice - build)).toBeLessThanOrEqual(0.5 * Math.max(1, s / sNouveau) + 0.5 + 1e-6)
    }
  })

  it('repartirAuPlusFortReste : somme exacte, ordre conservé, valeurs négatives et pas décimal', () => {
    expect(repartirAuPlusFortReste([1000.4, 1000.4, 1000.4], 1)).toEqual([1001, 1000, 1000])
    expect(repartirAuPlusFortReste([845_000, 258_000], 1000)).toEqual([845_000, 258_000])
    expect(repartirAuPlusFortReste([22_500, 7_500], 1000)).toEqual([23_000, 7_000])
    expect(repartirAuPlusFortReste([-1.5, -1.5], 1)).toEqual([-1, -2])
    expect(repartirAuPlusFortReste([0.123, 0.456, 0.417], 0.01)).toEqual([0.12, 0.46, 0.42])
    const alea = mulberry32(7)
    for (let k = 0; k < 200; k++) {
      const xs = Array.from({ length: entierEntre(alea, 1, 8) }, () => (alea() - 0.3) * 10_000)
      const rs = repartirAuPlusFortReste(xs, 1)
      expect(somme(rs)).toBe(Math.round(somme(xs)))
      rs.forEach((r, j) => expect(Math.abs(r - (xs[j] ?? 0))).toBeLessThan(1))
    }
  })
})
