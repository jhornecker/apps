import { describe, expect, it } from 'vitest'
import {
  PortesInitiative, apercuArbitrage, apresChangementDeDemarrage, apresChangementDeDuree, controlerEtalement, controlerReduction, etalementAEcrire, imputerReduction,
  montantsInitiative, phasage, plafondBuildExercice, reductionAEcrire, sousEnveloppesAllouees, trimestresDeExercice, trimestresNominauxDansExercice,
  type ContexteMontants, type InitiativeMontants, type SousEnveloppe,
} from '../src/index.ts'

const T = trimestresDeExercice(2027, 1)
const CTX: ContexteMontants = {
  exercice: 'EXE-2027' as ContexteMontants['exercice'], trimestres: [T[0], T[1], T[2], T[3]], accompagnementExternePct: 15, tj: 700, tjTransverse: 700, joursProductifsTrimestre: 50, transverses: [],
}
const se = (montant: number, source: 'interne' | 'externe' = 'interne', nature: 'capex' | 'opex' = 'capex'): SousEnveloppe => ({ libelle: null, montant, nature, source })
const ini = (p: Partial<InitiativeMontants> = {}): InitiativeMontants => ({
  id: 'INI-001' as InitiativeMontants['id'], sousEnveloppes: [], coutTotalAlloue: null, run: null, demarrage: null, etalement: null, statutBudget: 'qualifiee',
  transversesPct: {}, dateSouhaitee: null, dureeTrimestres: null, validation: 'idee', portes: PortesInitiative.parse({}), ...p,
})
/** INI-009 : 730 K€, 4 T depuis 2027-T1, run 120 dès le démarrage. */
const ini009 = (p: Partial<InitiativeMontants> = {}): InitiativeMontants =>
  ini({ sousEnveloppes: [se(500_000), se(200_000, 'externe')], run: { annuel: 120_000, debut: 'demarrage', nature: 'hebergement' }, demarrage: '2027-T1', dureeTrimestres: 4, ...p })
/** INI-021 : 1 000 K€, 4 T depuis 2027-T2. */
const ini021 = (p: Partial<InitiativeMontants> = {}): InitiativeMontants => ini({ sousEnveloppes: [se(1_000_000)], demarrage: '2027-T2', dureeTrimestres: 4, ...p })
const m = (i: InitiativeMontants) => montantsInitiative(i, CTX)

describe('étaler (RG-ETA-01 à 06), cas INI-009', () => {
  it('nominal 730, plafond 730 (sans réduction), sans étalement', () => {
    const r = m(ini009())
    expect(r.coutTotalAlloue).toBe(730_000)
    expect(r.buildNominalExercice).toBeCloseTo(730_000, 6)
    expect(r.plafondBuildExercice).toBeCloseTo(730_000, 6)
    expect(r.etalee).toBe(false)
  })

  it('584 : rythme 146 par trimestre, report 146, durée 4 → 5 T, total 2027 = 584 + 120', () => {
    const e = etalementAEcrire(ini009(), CTX, 584_000)
    expect(e).toEqual({ exercice: 'EXE-2027', build: 584_000 })
    const r = m(ini009({ etalement: e }))
    expect(r.coutTotalAlloue).toBe(730_000)
    expect(r.trimestresExercice.map((q) => Math.round(q.build))).toEqual([146_000, 146_000, 146_000, 146_000])
    expect(r.report).toBeCloseTo(146_000, 6)
    expect(r.dureeEffective).toBe(5)
    expect(r.etalee).toBe(true)
    expect(r.finEffective).toBe('2028-T1')
    expect(r.totalExercice).toBeCloseTo(584_000 + 120_000, 6)
  })

  it('730 ou 729,8 : retour au nominal (null) ; null : annule', () => {
    expect(etalementAEcrire(ini009(), CTX, 730_000)).toBeNull()
    expect(etalementAEcrire(ini009(), CTX, 729_999.8)).toBeNull()
    expect(etalementAEcrire(ini009({ etalement: { exercice: 'EXE-2027' as never, build: 584_000 } }), CTX, null)).toBeNull()
  })

  it('arrondit à l’euro ce qui est écrit', () => {
    expect(etalementAEcrire(ini009(), CTX, 584_000.4)).toEqual({ exercice: 'EXE-2027', build: 584_000 })
  })

  it('800 : build_superieur_au_plafond ; 0 et négatif : build_nul ; 584 : accepté ; plafond + 0,4 accepté', () => {
    expect(controlerEtalement(ini009(), CTX, 800_000)).toBe('build_superieur_au_plafond')
    expect(controlerEtalement(ini009(), CTX, 0)).toBe('build_nul')
    expect(controlerEtalement(ini009(), CTX, -5)).toBe('build_nul')
    expect(controlerEtalement(ini009(), CTX, 584_000)).toBeNull()
    expect(controlerEtalement(ini009(), CTX, 730_000.4)).toBeNull()
  })

  it('aucun trimestre nominal dans l’exercice, initiative non chiffrée ou sans début : sans_build_sur_l_exercice', () => {
    expect(controlerEtalement(ini009({ demarrage: '2028-T3' }), CTX, 100_000)).toBe('sans_build_sur_l_exercice')
    expect(controlerEtalement(ini009({ demarrage: '2025-T1', dureeTrimestres: 2 }), CTX, 100_000)).toBe('sans_build_sur_l_exercice')
    expect(controlerEtalement(ini({ demarrage: '2027-T1' }), CTX, 100_000)).toBe('sans_build_sur_l_exercice')
    expect(controlerEtalement(ini009({ demarrage: null }), CTX, 100_000)).toBe('sans_build_sur_l_exercice')
  })

  it('trimestres nominaux dans l’exercice (n)', () => {
    expect(trimestresNominauxDansExercice('2027-T2', 4, CTX.trimestres)).toBe(3)
    expect(trimestresNominauxDansExercice('2026-T3', 4, CTX.trimestres)).toBe(2)
    expect(trimestresNominauxDansExercice(null, 4, CTX.trimestres)).toBe(0)
    expect(trimestresNominauxDansExercice('2027-T1', 8, CTX.trimestres)).toBe(4)
  })

  it('durée portée de 4 à 6 T : étalement annulé, build 486,67 et report 243,33 (RG-ETA-05)', () => {
    const avant = ini009({ etalement: { exercice: 'EXE-2027' as never, build: 584_000 } })
    const apres = apresChangementDeDuree(avant, { ...avant, dureeTrimestres: 6 })
    expect(apres.etalement).toBeNull()
    const r = m(apres)
    expect(r.buildExercice).toBeCloseTo(486_666.67, 1)
    expect(r.report).toBeCloseTo(243_333.33, 1)
    expect(r.etalee).toBe(false)
    expect(apresChangementDeDuree(avant, { ...avant }).etalement).not.toBeNull()
  })

  it('démarrage modifié : étalement conservé s’il reste valide, sinon annulé (RG-ETA-06)', () => {
    const avant = ini009({ etalement: { exercice: 'EXE-2027' as never, build: 500_000 } })
    // 2027-T2 : n = 3, plafond 547,5 ≥ 500 → conservé
    expect(apresChangementDeDemarrage(avant, { ...avant, demarrage: '2027-T2' }, CTX).etalement).not.toBeNull()
    // 2027-T4 : n = 1, plafond 182,5 < 500 → annulé
    expect(apresChangementDeDemarrage(avant, { ...avant, demarrage: '2027-T4' }, CTX).etalement).toBeNull()
    expect(apresChangementDeDemarrage(avant, { ...avant, demarrage: '2028-T2' }, CTX).etalement).toBeNull()
    // remis « à placer » sans date souhaitée : plus de début, annulé
    expect(apresChangementDeDemarrage(avant, { ...avant, demarrage: null }, CTX).etalement).toBeNull()
    // remis « à placer » avec une date souhaitée valide : conservé
    expect(apresChangementDeDemarrage(avant, { ...avant, demarrage: null, dateSouhaitee: '2027-T1' }, CTX).etalement).not.toBeNull()
    // sans changement de date : inchangé
    expect(apresChangementDeDemarrage(avant, { ...avant }, CTX).etalement).not.toBeNull()
  })

  it('initiative « à placer » avec date souhaitée : étalable (A6-7)', () => {
    const i = ini009({ demarrage: null, dateSouhaitee: '2027-T1' })
    expect(controlerEtalement(i, CTX, 584_000)).toBeNull()
  })

  it('exercice sans trimestre nominal : le nominal d’un exercice déjà passé ne bouge pas avec un étalement d’un autre exercice', () => {
    const autre = ini009({ etalement: { exercice: 'EXE-2026' as never, build: 100_000 } })
    expect(m(autre).buildExercice).toBeCloseTo(730_000, 6)
  })
})

describe('réduire (RG-RED-01 à 07), cas INI-021', () => {
  it('situation : build 750, report 250, plafond 750', () => {
    const r = m(ini021())
    expect(r).toMatchObject({ coutTotalAlloue: 1_000_000, partAnterieure: 0 })
    expect(r.buildExercice).toBeCloseTo(750_000, 6)
    expect(r.report).toBeCloseTo(250_000, 6)
    expect(r.plafondBuildExercice).toBeCloseTo(750_000, 6)
  })

  it('à 800 : report 250 → 50, build 750 conservé (étalement écrit), pastille −200 K€', () => {
    expect(imputerReduction(ini021(), CTX, 800_000)).toEqual({ build: 750_000, report: 50_000 })
    const w = reductionAEcrire(ini021(), CTX, 800_000)
    expect(w).toEqual({ coutTotalAlloue: 800_000, etalement: { exercice: 'EXE-2027', build: 750_000 } })
    const r = m(ini021(w))
    expect(r.report).toBeCloseTo(50_000, 6)
    expect(r.buildExercice).toBeCloseTo(750_000, 6)
    expect(r.coutTotalDemande).toBe(1_000_000)
    expect(r.reduction).toBe(200_000)
    expect(r.plafondBuildExercice).toBeCloseTo(750_000, 6)
    expect(r.partAnterieure + r.buildExercice + r.report).toBeCloseTo(800_000, 6)
  })

  it('à 700 : report 0, build 750 → 700, durée effective 3 T', () => {
    const w = reductionAEcrire(ini021(), CTX, 700_000)
    expect(w).toEqual({ coutTotalAlloue: 700_000, etalement: { exercice: 'EXE-2027', build: 700_000 } })
    const r = m(ini021(w))
    expect(r.report).toBeCloseTo(0, 6)
    expect(r.buildExercice).toBeCloseTo(700_000, 6)
    expect(r.dureeEffective).toBe(3)
  })

  it('une réduction qui laisse le build au nominal n’écrit aucun étalement', () => {
    // 1000 → 400 : R'=0, B' = min(750, 400) = 400 ; nominal de 400 = 300 → étalement 400
    expect(reductionAEcrire(ini021(), CTX, 400_000).etalement).toEqual({ exercice: 'EXE-2027', build: 400_000 })
    // initiative démarrée avant : sans report, la coupe tombe sur le build nominal
    const i = ini({ sousEnveloppes: [se(400_000)], demarrage: '2027-T1', dureeTrimestres: 4 })
    expect(reductionAEcrire(i, CTX, 200_000)).toEqual({ coutTotalAlloue: 200_000, etalement: null })
  })

  it('refus : hausse, aucun changement, coût nul, inférieur à la part antérieure, motif', () => {
    expect(controlerReduction(ini021(), CTX, 1_100_000)).toBe('hausse_interdite')
    expect(controlerReduction(ini021(), CTX, 1_000_000)).toBe('aucun_changement')
    expect(controlerReduction(ini021(), CTX, 0)).toBe('cout_nul')
    expect(controlerReduction(ini021(), CTX, 800_000, '')).toBe('motif_requis')
    expect(controlerReduction(ini021(), CTX, 800_000, '  ab ')).toBe('motif_requis')
    expect(controlerReduction(ini021(), CTX, 800_000, 'abc')).toBeNull()
    expect(controlerReduction(ini021(), CTX, 800_000)).toBeNull()
    expect(controlerReduction(ini021(), CTX, 999_999.6)).toBe('aucun_changement')
  })

  it('part antérieure figée (RG-RED-06) : 800 sur 4 T depuis 2026-T3, antérieur 400', () => {
    const i = ini({ sousEnveloppes: [se(800_000)], demarrage: '2026-T3', dureeTrimestres: 4 })
    const avant = m(i)
    expect(avant.partAnterieure).toBeCloseTo(400_000, 6)
    expect(avant.buildExercice).toBeCloseTo(400_000, 6)
    const w = reductionAEcrire(i, CTX, 600_000)
    expect(w.etalement).toBeNull()
    const apres = m({ ...i, ...w })
    expect(apres.partAnterieure).toBeCloseTo(400_000, 6)
    expect(apres.buildExercice).toBeCloseTo(200_000, 6)
    expect(apres.report).toBeCloseTo(0, 6)
    expect(controlerReduction(i, CTX, 300_000)).toBe('inferieur_a_la_part_anterieure')
    expect(controlerReduction(i, CTX, 400_000)).toBeNull()
  })

  it('sous-enveloppes au prorata (RG-RED-04) : 600/400 → 480/320, accompagnement 48 pour 600 + 400 externe réduit à 848', () => {
    const a = ini021({ sousEnveloppes: [se(600_000), se(400_000)], coutTotalAlloue: 800_000 })
    expect(sousEnveloppesAllouees(a, 15).map((s) => s.montant)).toEqual([480_000, 320_000])
    const b = ini021({ sousEnveloppes: [se(600_000), se(400_000, 'externe')], coutTotalAlloue: 848_000 })
    expect(m(b).coutTotalDemande).toBe(1_060_000)
    expect(m(b).sousEnveloppesAllouees.map((s) => s.montant)).toEqual([480_000, 320_000])
    expect(m(b).accompagnement.alloue).toBe(48_000)
  })

  it('invariant : antérieur + build + report = coût alloué, pour plusieurs coupes', () => {
    for (const nouveau of [950_000, 800_000, 750_000, 700_000, 300_000, 1]) {
      const r = m(ini021({ ...reductionAEcrire(ini021(), CTX, nouveau) }))
      expect(r.partAnterieure + r.buildExercice + r.report).toBeCloseTo(nouveau, 4)
    }
  })

  it('phasage sans réduction ni antérieur : identique à F02', () => {
    expect(phasage(1000, '2027-T2', 4, null, CTX.trimestres).map((l) => l.build)).toEqual([250, 250, 250, 250])
    expect(phasage(800, '2026-T3', 4, null, CTX.trimestres, 800).map((l) => l.build)).toEqual([200, 200, 200, 200])
  })

  it('plafond après réduction : le build conservé reste saisissable', () => {
    expect(plafondBuildExercice(750_000, 800_000, 0)).toBe(750_000)
    expect(plafondBuildExercice(750_000, 700_000, 0)).toBe(700_000)
    expect(plafondBuildExercice(750_000, 40_000, 100_000)).toBe(0)
  })

  it('montants à zéro : initiative non chiffrée, plafond nul', () => {
    const r = m(ini({ demarrage: '2027-T1', dureeTrimestres: 4 }))
    expect(r.plafondBuildExercice).toBe(0)
    expect(r.buildExercice).toBe(0)
  })
})

describe('aperçu (RG-RED-07)', () => {
  it('étaler : avant / après, report et durée', () => {
    const a = apercuArbitrage(ini009(), CTX, { build: 584_000 })
    expect(a.refus).toBeNull()
    expect(a.avant.report).toBe(0)
    expect(a.apres.report).toBe(146_000)
    expect(a.apres.dureeEffective).toBe(5)
    expect(a.apres.etalee).toBe(true)
  })

  it('refus : apres = avant', () => {
    const a = apercuArbitrage(ini009(), CTX, { build: 800_000 })
    expect(a.refus).toBe('build_superieur_au_plafond')
    expect(a.apres).toEqual(a.avant)
    expect(apercuArbitrage(ini021(), CTX, { coutTotal: 1_100_000 }).refus).toBe('hausse_interdite')
  })

  it('réduire, puis étaler dans le même aperçu (ordre coût puis build)', () => {
    const a = apercuArbitrage(ini021(), CTX, { coutTotal: 800_000 })
    expect(a.apres.report).toBe(50_000)
    expect(a.apres.buildExercice).toBe(750_000)
    const b = apercuArbitrage(ini021(), CTX, { coutTotal: 800_000, build: 600_000 })
    expect(b.apres.buildExercice).toBe(600_000)
    expect(b.apres.etalee).toBe(false)
    expect(apercuArbitrage(ini021(), CTX, { coutTotal: 700_000, build: 720_000 }).refus).toBe('build_superieur_au_plafond')
  })

  it('durée ou démarrage : l’étalement tombe quand il n’est plus valide', () => {
    const i = ini009({ etalement: { exercice: 'EXE-2027' as never, build: 500_000 } })
    expect(apercuArbitrage(i, CTX, { dureeTrimestres: 6 }).apres.etalee).toBe(false)
    expect(apercuArbitrage(i, CTX, { dureeTrimestres: 6 }).apres.buildExercice).toBeCloseTo(486_667, 0)
    expect(apercuArbitrage(i, CTX, { demarrage: '2027-T2' }).apres.etalee).toBe(true)
  })

  it('une hypothèse vide ne change rien', () => {
    const a = apercuArbitrage(ini009(), CTX, {})
    expect(a.apres).toEqual(a.avant)
    expect(a.refus).toBeNull()
  })
})
