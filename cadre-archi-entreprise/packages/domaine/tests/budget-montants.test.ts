import { describe, expect, it } from 'vitest'
import {
  agregatsCapexOpex, buildNominalExercice, chargeInterne, chargeTransverse, composition, contexteMontants, coutTotalAlloue, coutTotalDemande, dansLaCampagne,
  montantsInitiative, partsExercice, phasage, reliquatsEngages, runNouveauParPortefeuille, sousEnveloppeParDefaut, sousEnveloppesAllouees, statutBudgetCoherent, trimestresDeExercice,
  type ContexteMontants, type InitiativeMontants, type LigneMontants, type SousEnveloppe,
} from '../src/index.ts'
import { revueTranchee } from './fixtures/revues.ts'

const T = trimestresDeExercice(2027, 1)
const CTX: ContexteMontants = {
  exercice: 'EXE-2027' as ContexteMontants['exercice'],
  trimestres: [T[0], T[1], T[2], T[3]],
  accompagnementExternePct: 15,
  tj: 700,
  tjTransverse: 700,
  joursProductifsTrimestre: 50,
  transverses: [{ code: 'architecture', libelle: null, pourcentage: 5, capaciteEtp: null, active: true }],
}
const se = (montant: number, source: 'interne' | 'externe' = 'interne', nature: 'capex' | 'opex' = 'capex'): SousEnveloppe => ({ libelle: null, montant, nature, source })
const ini = (p: Partial<InitiativeMontants> = {}): InitiativeMontants => ({
  id: 'INI-001' as InitiativeMontants['id'],
  sousEnveloppes: [],
  coutTotalAlloue: null,
  run: null,
  demarrage: null,
  etalement: null,
  statutBudget: null,
  transversesPct: {},
  dateSouhaitee: null,
  dureeTrimestres: null,
  validation: 'idee',
  revues: [],
  ...p,
})

describe('sous-enveloppes et coût total (V2-1 : l’accompagnement s’ajoute)', () => {
  it('sous-enveloppe par défaut : capex interne sans libellé', () => {
    expect(sousEnveloppeParDefaut(10)).toEqual({ libelle: null, montant: 10, nature: 'capex', source: 'interne' })
  })

  it('480 interne + 160 externe : accompagnement 24, coût total 664, charge interne 504 K€, 720 j/h', () => {
    const i = ini({ sousEnveloppes: [se(480_000), se(160_000, 'externe')] })
    expect(coutTotalDemande(i, 15)).toBe(664_000)
    expect(coutTotalAlloue(i, 15)).toBe(664_000)
    const c = composition(i.sousEnveloppes, 15)
    expect(c).toMatchObject({ interne: 480_000, externe: 160_000, accompagnement: 24_000, chargeInterneEuros: 504_000 })
    expect(c.capex + c.opex).toBe(664_000)
    expect(c.interne + c.externe + c.accompagnement).toBe(664_000)
    expect(c.chargeInterneEuros / 700).toBeCloseTo(720, 9)
  })

  it('l’accompagnement est capex même si l’externe est opex', () => {
    const c = composition([se(100_000, 'externe', 'opex')], 15)
    expect(c).toMatchObject({ capex: 15_000, opex: 100_000, accompagnement: 15_000 })
  })

  it('alloué non plafonné au demandé (RG-AJU-10) : hausse actée, réduction signée, plus d’alerte', () => {
    const i = ini({ sousEnveloppes: [se(100_000)], coutTotalAlloue: 150_000 })
    expect(coutTotalAlloue(i, 15)).toBe(150_000)
    const m = montantsInitiative({ ...i, demarrage: '2027-T1' }, CTX)
    expect(m.reduction).toBe(-50_000)
    expect(m.alertes).toEqual([])
  })

  it('prorata : 480/160, alloué 332 000 (k = 0,5) → 240 000 / 80 000, accompagnement 12 000', () => {
    const i = ini({ sousEnveloppes: [se(480_000), se(160_000, 'externe')], coutTotalAlloue: 332_000 })
    expect(sousEnveloppesAllouees(i, 15).map((s) => s.montant)).toEqual([240_000, 80_000])
    const m = montantsInitiative({ ...i, demarrage: '2027-T1', dureeTrimestres: 4 }, CTX)
    expect(m.accompagnement).toEqual({ demande: 24_000, alloue: 12_000, nature: 'capex' })
    expect(m.coutTotalAlloue).toBe(332_000)
    expect(m.reduction).toBe(332_000)
    expect(m.buildExercice).toBeCloseTo(332_000, 6)
    expect(m.compositionExercice.chargeInterneEuros).toBeCloseTo(252_000, 6)
  })

  it('plus fort reste : trois fois 1 000, alloué 2 000 → 667 / 667 / 666', () => {
    const i = ini({ sousEnveloppes: [se(1000), se(1000), se(1000)], coutTotalAlloue: 2000 })
    const a = sousEnveloppesAllouees(i, 15).map((s) => s.montant)
    expect(a).toEqual([667, 667, 666])
    expect(a.reduce((x, y) => x + y, 0)).toBe(2000)
  })

  it('invariant : Σ saisies allouées = round(Σ saisies × k) sur un jeu de cas', () => {
    const cas: [number[], number][] = [[[333, 777, 1234], 1500], [[1, 1, 1], 2], [[999_999, 1], 500_000], [[10, 20, 30, 40], 77]]
    for (const [montants, alloue] of cas) {
      const i = ini({ sousEnveloppes: montants.map((m, n) => se(m, n % 2 === 0 ? 'interne' : 'externe')), coutTotalAlloue: alloue })
      const k = coutTotalAlloue(i, 15) / coutTotalDemande(i, 15)
      const total = sousEnveloppesAllouees(i, 15).reduce((s, x) => s + x.montant, 0)
      expect(total).toBe(Math.round(montants.reduce((s, m) => s + m, 0) * k))
    }
  })
})

describe('phasage et parts de l’exercice', () => {
  const part = (total: number, debut: string, duree: number) => {
    const ph = phasage(total, debut, duree, null, CTX.trimestres)
    return { ph, ...partsExercice(ph, CTX.trimestres, total) }
  }

  it('linéaire : 730 000 sur 4 trimestres depuis 2027-T1', () => {
    const r = part(730_000, '2027-T1', 4)
    expect(r.ph.map((l) => l.build)).toEqual([182_500, 182_500, 182_500, 182_500])
    expect([r.partAnterieure, r.buildExercice, r.report]).toEqual([0, 730_000, 0])
  })

  it('part antérieure : 800 000, 4 T depuis 2026-T3', () => {
    const r = part(800_000, '2026-T3', 4)
    expect([r.partAnterieure, r.buildExercice, r.report]).toEqual([400_000, 400_000, 0])
  })

  it('report : 600 000, 4 T depuis 2027-T3', () => {
    const r = part(600_000, '2027-T3', 4)
    expect([r.partAnterieure, r.buildExercice, r.report]).toEqual([0, 300_000, 300_000])
  })

  it('étalement : 400 000, 4 T depuis 2027-T1, build 300 000', () => {
    const ph = phasage(400_000, '2027-T1', 4, 300_000, CTX.trimestres)
    expect(ph.map((l) => [l.trimestre, l.build])).toEqual([
      ['2027-T1', 75_000], ['2027-T2', 75_000], ['2027-T3', 75_000], ['2027-T4', 75_000], ['2028-T1', 75_000], ['2028-T2', 25_000],
    ])
    const p = partsExercice(ph, CTX.trimestres, 400_000)
    expect([p.buildExercice, p.report]).toEqual([300_000, 100_000])
    const m = montantsInitiative(ini({ sousEnveloppes: [se(400_000)], demarrage: '2027-T1', dureeTrimestres: 4, etalement: { exercice: CTX.exercice, build: 300_000 } }), CTX)
    expect(m.etalee).toBe(true)
    expect(m.dureeEffective).toBe(6)
    expect(m.finEffective).toBe('2028-T2')
    expect(m.buildNominalExercice).toBe(400_000)
  })

  it('un étalement d’un autre exercice est ignoré', () => {
    const m = montantsInitiative(ini({ sousEnveloppes: [se(400_000)], demarrage: '2027-T1', dureeTrimestres: 4, etalement: { exercice: 'EXE-2026' as ContexteMontants['exercice'], build: 100_000 } }), CTX)
    expect(m.etalee).toBe(false)
    expect(m.buildExercice).toBe(400_000)
  })

  it('un build d’étalement supérieur au reste est borné', () => {
    const ph = phasage(400_000, '2027-T1', 4, 900_000, CTX.trimestres)
    expect(ph.reduce((s, l) => s + l.build, 0)).toBeCloseTo(400_000, 6)
  })

  it('build nominal de l’exercice', () => {
    expect(buildNominalExercice(400_000, '2027-T3', 4, CTX.trimestres)).toBe(200_000)
  })

  it('exercice décalé (début en avril)', () => {
    const t = trimestresDeExercice(2027, 4)
    const tt: ContexteMontants['trimestres'] = [t[0], t[1], t[2], t[3]]
    const ph = phasage(400_000, '2027-T3', 4, null, tt)
    expect(partsExercice(ph, tt, 400_000)).toEqual({ partAnterieure: 0, buildExercice: 300_000, report: 100_000 })
    const avant = phasage(400_000, '2027-T1', 4, null, tt)
    expect(partsExercice(avant, tt, 400_000)).toEqual({ partAnterieure: 100_000, buildExercice: 300_000, report: 0 })
  })
})

describe('montantsInitiative', () => {
  it('provisoire : non datée, souhaitée 2027-T2, 3 T, 300 000', () => {
    const m = montantsInitiative(ini({ sousEnveloppes: [se(300_000)], dateSouhaitee: '2027-T2', dureeTrimestres: 3 }), CTX)
    expect(m.provisoire).toBe(true)
    expect(m.phasage).toEqual([{ trimestre: '2027-T2', build: 100_000 }, { trimestre: '2027-T3', build: 100_000 }, { trimestre: '2027-T4', build: 100_000 }])
  })

  it('sans trimestre : aucune part et alerte', () => {
    const m = montantsInitiative(ini({ sousEnveloppes: [se(300_000)] }), CTX)
    expect(m.debutEffectif).toBeNull()
    expect([m.buildExercice, m.partAnterieure, m.report, m.totalExercice]).toEqual([0, 0, 0, 0])
    expect(m.alertes).toContainEqual({ code: 'sans_trimestre' })
    expect(m.coutTotalDemande).toBe(300_000)
  })

  it('durée nulle : un trimestre', () => {
    const m = montantsInitiative(ini({ sousEnveloppes: [se(100_000)], demarrage: '2027-T2' }), CTX)
    expect(m.dureeReference).toBe(1)
    expect(m.phasage).toEqual([{ trimestre: '2027-T2', build: 100_000 }])
  })

  it('non chiffrée : tout à zéro', () => {
    const m = montantsInitiative(ini({ demarrage: '2027-T1', run: { annuel: 40_000, debut: 'demarrage', nature: 'autre' } }), CTX)
    expect(m.chiffree).toBe(false)
    expect([m.coutTotalDemande, m.coutTotalAlloue, m.buildExercice, m.runExercice, m.totalExercice]).toEqual([0, 0, 0, 0, 0])
    expect(m.alertes).toEqual([])
    expect(m.dansLaCampagne).toBe(false)
  })

  it('reliquats du prototype : 445 000 + 450 000 = 895 000', () => {
    const i101 = ini({ id: 'INI-101' as InitiativeMontants['id'], sousEnveloppes: [se(600_000), se(200_000, 'externe')], demarrage: '2026-T3', dureeTrimestres: 4, statutBudget: 'engagee', run: { annuel: 60_000, debut: 'livraison', nature: 'tma' } })
    const i102 = ini({ id: 'INI-102' as InitiativeMontants['id'], sousEnveloppes: [se(300_000), se(300_000, 'externe')], demarrage: '2026-T4', dureeTrimestres: 3, statutBudget: 'engagee', run: { annuel: 40_000, debut: 'livraison', nature: 'licences' } })
    const m1 = montantsInitiative(i101, CTX)
    const m2 = montantsInitiative(i102, CTX)
    expect(m1.coutTotalDemande).toBe(830_000)
    expect(m2.coutTotalDemande).toBe(645_000)
    expect([m1.buildExercice, m1.runExercice, m1.totalExercice]).toEqual([415_000, 30_000, 445_000])
    expect([m2.buildExercice, m2.runExercice, m2.totalExercice]).toEqual([430_000, 20_000, 450_000])
    expect([m1.reliquatEngage, m2.reliquatEngage]).toEqual([true, true])
    const r = reliquatsEngages([{ ...m1, portefeuille: 'digital' }, { ...m2, portefeuille: 'finance' }])
    expect(r.total).toBe(895_000)
    expect(r.parPortefeuille).toEqual({ digital: 445_000, finance: 450_000 })
  })

  it('une initiative engagée qui démarre pendant l’exercice n’est pas un reliquat', () => {
    expect(montantsInitiative(ini({ sousEnveloppes: [se(100)], demarrage: '2027-T1', statutBudget: 'engagee' }), CTX).reliquatEngage).toBe(false)
  })

  it('run dès le démarrage : total de l’exercice 850 000', () => {
    const i = ini({ sousEnveloppes: [se(500_000), se(200_000, 'externe')], demarrage: '2027-T1', dureeTrimestres: 4, run: { annuel: 120_000, debut: 'demarrage', nature: 'hebergement' } })
    const m = montantsInitiative(i, CTX)
    expect(m.runExercice).toBe(120_000)
    expect(m.totalExercice).toBe(850_000)
    expect(m.debutRun).toBe('2027-T1')
  })

  it('run à la livraison : trimestre après la fin', () => {
    const m = montantsInitiative(ini({ sousEnveloppes: [se(100_000)], demarrage: '2027-T1', dureeTrimestres: 2, run: { annuel: 80_000, debut: 'livraison', nature: 'tma' } }), CTX)
    expect(m.debutRun).toBe('2027-T3')
    expect(m.runExercice).toBe(40_000)
  })

  it('run négatif : début 2028-T1, run de l’exercice 0 ; négatif dans l’exercice sinon', () => {
    const m = montantsInitiative(ini({ sousEnveloppes: [se(120_000)], demarrage: '2027-T3', dureeTrimestres: 2, run: { annuel: -90_000, debut: 'livraison', nature: 'licences' } }), CTX)
    expect(m.debutRun).toBe('2028-T1')
    expect(m.runExercice).toBe(0)
    const m2 = montantsInitiative(ini({ sousEnveloppes: [se(120_000)], demarrage: '2027-T1', dureeTrimestres: 1, run: { annuel: -90_000, debut: 'livraison', nature: 'licences' } }), CTX)
    expect(m2.runExercice).toBeCloseTo(-67_500, 6)
  })

  it('ETP : 500 000 interne + 200 000 externe, TJ 800 → 132 500 €, 165,625 j/h, 3,3125 ETP par trimestre', () => {
    const m = montantsInitiative(ini({ sousEnveloppes: [se(500_000), se(200_000, 'externe')], demarrage: '2027-T1', dureeTrimestres: 4 }), { ...CTX, tj: 800 })
    const t = m.trimestresExercice[0]
    expect(t?.build).toBeCloseTo(182_500, 6)
    expect(t?.chargeInterneEuros).toBeCloseTo(132_500, 6)
    expect(t?.chargeInterneJh).toBeCloseTo(165.625, 6)
    expect(t?.chargeInterneEtp).toBeCloseTo(3.3125, 6)
    expect(chargeInterne(182_500, 530_000 / 730_000, 800, 50).etp).toBeCloseTo(3.3125, 9)
  })

  it('transverse : 175 000 × 5 % = 8 750 € ≈ 12,5 j/h ≈ 0,25 ETP, coût inchangé', () => {
    const c = chargeTransverse(175_000, { code: 'architecture', pourcentage: 5 }, {}, 700, 50)
    expect(c.euros).toBe(8750)
    expect(c.jh).toBeCloseTo(12.5, 9)
    expect(c.etp).toBeCloseTo(0.25, 9)
    const m = montantsInitiative(ini({ sousEnveloppes: [se(700_000)], demarrage: '2027-T1', dureeTrimestres: 4 }), CTX)
    expect(m.trimestresExercice[0]?.transverses[0]?.etp).toBeCloseTo(0.25, 9)
    expect(m.coutTotalDemande).toBe(700_000)
  })

  it('transverse : la surcharge remplace le pourcentage, un code inconnu alerte et est ignoré', () => {
    expect(chargeTransverse(100_000, { code: 'architecture', pourcentage: 5 }, { architecture: 10 }, 700, 50).euros).toBe(10_000)
    const m = montantsInitiative(ini({ sousEnveloppes: [se(400_000)], demarrage: '2027-T1', dureeTrimestres: 4, transversesPct: { inconnue: 9 } }), CTX)
    expect(m.alertes).toContainEqual({ code: 'transverse_inconnue', fonction: 'inconnue' })
    expect(m.trimestresExercice[0]?.transverses.map((x) => x.code)).toEqual(['architecture'])
  })

  it('la base des transverses est le coût total, accompagnement compris (décision du porteur)', () => {
    // 100 000 externes + 15 % d'accompagnement = 115 000 ; 5 % de 115 000 = 5 750 € de charge, au TJ 700, 50 j par trimestre.
    const m = montantsInitiative(ini({ sousEnveloppes: [se(100_000, 'externe')], demarrage: '2027-T1', dureeTrimestres: 1 }), CTX)
    expect(m.trimestresExercice[0]?.transverses[0]?.etp).toBeCloseTo(5750 / 700 / 50, 9)
  })

  it('INI-012 : l’accompagnement est capex, capex 624 000 et opex 40 000 au total, 312 000 et 20 000 sur l’exercice (démarrage 2027-T3, 4 trimestres)', () => {
    const sousEnveloppes = [se(400_000), se(80_000), se(120_000, 'externe'), se(40_000, 'externe', 'opex')]
    const tout = montantsInitiative(ini({ sousEnveloppes, demarrage: '2027-T1', dureeTrimestres: 4 }), CTX)
    expect(tout.compositionExercice).toMatchObject({ capex: 624_000, opex: 40_000, interne: 480_000, externe: 160_000, accompagnement: 24_000 })
    const moitie = montantsInitiative(ini({ sousEnveloppes, demarrage: '2027-T3', dureeTrimestres: 4 }), CTX)
    expect(moitie.compositionExercice).toMatchObject({ capex: 312_000, opex: 20_000 })
  })

  it('invariants : antérieure + exercice + report = alloué ; build + run = total ; composition = build', () => {
    const cas: Partial<InitiativeMontants>[] = [
      { sousEnveloppes: [se(730_000)], demarrage: '2027-T1', dureeTrimestres: 4 },
      { sousEnveloppes: [se(300_000), se(500_000, 'externe', 'opex')], demarrage: '2026-T3', dureeTrimestres: 6, coutTotalAlloue: 600_000 },
      { sousEnveloppes: [se(123_457), se(76_543, 'externe')], demarrage: '2027-T3', dureeTrimestres: 5, run: { annuel: 50_000, debut: 'livraison', nature: 'tma' } },
      { sousEnveloppes: [se(400_000)], demarrage: '2027-T2', dureeTrimestres: 3, etalement: { exercice: CTX.exercice, build: 150_000 } },
    ]
    for (const c of cas) {
      const m = montantsInitiative(ini(c), CTX)
      expect(m.partAnterieure + m.buildExercice + m.report).toBeCloseTo(m.coutTotalAlloue, 6)
      expect(m.totalExercice).toBeCloseTo(m.buildExercice + m.runExercice, 9)
      const ce = m.compositionExercice
      expect(ce.interne + ce.externe + ce.accompagnement).toBeCloseTo(m.buildExercice, 6)
      expect(ce.capex + ce.opex).toBeCloseTo(m.buildExercice, 6)
      expect(m.trimestresExercice.reduce((s, t) => s + t.build, 0)).toBeCloseTo(m.buildExercice, 6)
    }
  })

  it('contexte d’exercice : TJ du portefeuille', () => {
    const e = { id: 'EXE-2027' as ContexteMontants['exercice'], annee: 2027, debutMois: 1 as const, enveloppe: null, fraisStructure: null, runExistant: null, joursProductifsEtpAn: 200, accompagnementExternePct: 15, portefeuilles: [{ portefeuille: 'data', enveloppe: null }], transverses: [], tjm: { global: { interne: 700, externe: null }, portefeuilles: { data: { interne: 750, externe: null } }, equipes: {} } }
    expect(contexteMontants(e, 'data', null).tj).toBe(750)
    expect(contexteMontants(e, 'digital', null).tj).toBe(700)
    expect(contexteMontants(e, null, null).joursProductifsTrimestre).toBe(50)
  })
})

describe('cohérence, campagne, agrégats', () => {
  it('statut budget et portes', () => {
    expect(statutBudgetCoherent(ini({ statutBudget: 'entrant_roadmap' }))).toBe(true)
    expect(statutBudgetCoherent(ini({ statutBudget: 'qualifiee' }))).toBe(false)
    expect(statutBudgetCoherent(ini({ statutBudget: 'qualifiee', revues: [revueTranchee({ type: 'a' })] }))).toBe(true)
    expect(statutBudgetCoherent(ini({ statutBudget: 'engagee' }))).toBe(false)
    expect(statutBudgetCoherent(ini({ statutBudget: 'engagee', revues: [revueTranchee({ type: 'b' })] }))).toBe(true)
    // Une porte « non passée » (projet lancé sans revue franchie) compte comme atteinte (B5).
    expect(statutBudgetCoherent(ini({ statutBudget: 'engagee', validation: 'en_realisation' }))).toBe(true)
    expect(statutBudgetCoherent(ini({ statutBudget: 'qualifiee', validation: 'en_realisation' }))).toBe(true)
    const m = montantsInitiative(ini({ statutBudget: 'engagee', sousEnveloppes: [se(10)], demarrage: '2027-T1' }), CTX)
    expect(m.alertes).toContainEqual({ code: 'statut_budget_incoherent', statut: 'engagee' })
  })

  it('périmètre de la campagne', () => {
    expect(dansLaCampagne(ini({ statutBudget: 'qualifiee', sousEnveloppes: [se(1)] }))).toBe(true)
    expect(dansLaCampagne(ini({ statutBudget: null, sousEnveloppes: [se(1)] }))).toBe(true)
    expect(montantsInitiative(ini({ statutBudget: null, sousEnveloppes: [se(1)] }), CTX).statutBudget).toBe('non_retenue')
    expect(montantsInitiative(ini({ statutBudget: null }), CTX).statutBudget).toBeNull()
    expect(dansLaCampagne(ini({ statutBudget: 'qualifiee' }))).toBe(false)
  })

  const ligne = (p: Partial<InitiativeMontants>, portefeuille: string): LigneMontants => ({ ...montantsInitiative(ini(p), CTX), portefeuille })

  it('run nouveau par portefeuille : hors non retenue, hors reliquat, hors campagne', () => {
    const base = { sousEnveloppes: [se(100_000)], demarrage: '2027-T1', dureeTrimestres: 1 }
    const lignes = [
      ligne({ ...base, statutBudget: 'qualifiee', run: { annuel: 60_000, debut: 'livraison', nature: 'tma' } }, 'digital'),
      ligne({ ...base, statutBudget: 'entrant_roadmap', run: { annuel: 40_000, debut: 'demarrage', nature: 'tma' } }, 'digital'),
      ligne({ ...base, statutBudget: 'non_retenue', run: { annuel: 400_000, debut: 'demarrage', nature: 'tma' } }, 'digital'),
      ligne({ ...base, demarrage: '2026-T3', dureeTrimestres: 4, statutBudget: 'engagee', run: { annuel: 400_000, debut: 'demarrage', nature: 'tma' } }, 'digital'),
      ligne({ ...base, statutBudget: null, run: { annuel: 400_000, debut: 'demarrage', nature: 'tma' } }, 'digital'),
    ]
    // livraison au T2 : 3 trimestres x 15 000 = 45 000 ; demarrage : 4 x 10 000 = 40 000
    expect(runNouveauParPortefeuille(lignes)).toEqual({ digital: 85_000 })
  })

  it('agrégats capex / opex : global puis par portefeuille, non retenues exclues', () => {
    const base = { demarrage: '2027-T1', dureeTrimestres: 1, statutBudget: 'qualifiee' as const }
    const lignes = [
      ligne({ ...base, sousEnveloppes: [se(100_000), se(100_000, 'externe', 'opex')], run: { annuel: 40_000, debut: 'demarrage', nature: 'tma' } }, 'digital'),
      ligne({ ...base, sousEnveloppes: [se(50_000, 'interne', 'opex')] }, 'data'),
      ligne({ ...base, statutBudget: 'non_retenue', sousEnveloppes: [se(999_000)] }, 'data'),
    ]
    const [g, d, dg] = agregatsCapexOpex(lignes, true)
    expect(g).toMatchObject({ portefeuille: null, interne: 150_000, externe: 100_000, accompagnement: 15_000, opex: 150_000, run: 40_000 })
    expect(g?.capex).toBeCloseTo(115_000, 6)
    expect(d?.portefeuille).toBe('data')
    expect(dg?.portefeuille).toBe('digital')
    expect(agregatsCapexOpex(lignes, false)).toHaveLength(1)
  })
})
