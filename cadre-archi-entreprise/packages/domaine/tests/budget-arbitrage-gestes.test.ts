import { describe, expect, it } from 'vitest'
import {
  PortesInitiative, apercuArbitrage, apresChangementDeDemarrage, apresChangementDeDuree, controlerAjustement, controlerEtalement, etalementAEcrire, imputerAjustement,
  montantsInitiative, phasage, plafondBuildExercice, ajustementAEcrire, ajustementAffiche, sousEnveloppesAllouees, trimestresDeExercice, trimestresNominauxDansExercice,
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

describe('ajuster (RG-AJU-01 à 03), cas INI-021', () => {
  it('situation : build 750, report 250, plafond 750', () => {
    const r = m(ini021())
    expect(r).toMatchObject({ coutTotalAlloue: 1_000_000, partAnterieure: 0 })
    expect(r.buildExercice).toBeCloseTo(750_000, 6)
    expect(r.report).toBeCloseTo(250_000, 6)
    expect(r.plafondBuildExercice).toBeCloseTo(750_000, 6)
  })

  it.each([
    [800_000, 600_000, 200_000, -200_000],
    [700_000, 525_000, 175_000, -300_000],
    [1_200_000, 900_000, 300_000, 200_000],
    [2_000_000, 1_500_000, 500_000, 1_000_000],
  ])('à %i : build %i, report %i, au nominal (aucun étalement), durée 4 T, écart %i', (nouveau, build, report, ecart) => {
    expect(imputerAjustement(ini021(), CTX, nouveau)).toEqual({ build, report })
    const w = ajustementAEcrire(ini021(), CTX, nouveau)
    expect(w).toEqual({ coutTotalAlloue: nouveau, etalement: null })
    const r = m(ini021(w))
    expect(r.buildExercice).toBeCloseTo(build, 6)
    expect(r.report).toBeCloseTo(report, 6)
    expect(r.dureeEffective).toBe(4)
    expect(r.coutTotalDemande).toBe(1_000_000)
    expect(r.reduction).toBe(-ecart)
    expect(r.etalee).toBe(false)
    expect(ajustementAffiche(r)).toEqual({ montant: ecart, pct: Math.round(ecart / 10_000) })
  })

  it('un ancien « report d’abord » (800 → build 750) n’existe plus : le build suit le prorata', () => {
    expect(imputerAjustement(ini021(), CTX, 800_000).build).toBe(600_000)
  })

  it('INI-009 étalée (build 584, report 146) : à 876 → build 700,8 ; à 365 → build 292, report 73, 5 T', () => {
    const i = ini009({ etalement: { exercice: 'EXE-2027' as never, build: 584_000 } })
    expect(imputerAjustement(i, CTX, 876_000)).toEqual({ build: expect.closeTo(700_800, 6), report: expect.closeTo(175_200, 6) })
    const haut = ajustementAEcrire(i, CTX, 876_000)
    expect(haut).toEqual({ coutTotalAlloue: 876_000, etalement: { exercice: 'EXE-2027', build: 700_800 } })
    expect(m(ini009({ ...haut })).dureeEffective).toBe(5)
    const bas = ajustementAEcrire(i, CTX, 365_000)
    expect(bas.etalement).toEqual({ exercice: 'EXE-2027', build: 292_000 })
    const r = m(ini009({ ...bas }))
    expect(r.report).toBeCloseTo(73_000, 6)
    expect(r.dureeEffective).toBe(5)
  })

  it('arrondi (RG-AJU-07) : à 730 003 €, 5 T et non 6 ; le reste de 0,5 € est absorbé', () => {
    const i = ini009({ etalement: { exercice: 'EXE-2027' as never, build: 584_000 } })
    const w = ajustementAEcrire(i, CTX, 730_003)
    expect(w).toEqual({ coutTotalAlloue: 730_003, etalement: { exercice: 'EXE-2027', build: 584_002 } })
    const r = m(ini009({ ...w }))
    expect(r.dureeEffective).toBe(5)
    expect(r.report).toBeCloseTo(146_001, 6)
    expect(r.phasage.reduce((a, l) => a + l.build, 0)).toBeCloseTo(730_003, 6)
  })

  it('RG-AJU-07 : le premier trimestre de report est toujours posé, même minuscule (V6-15)', () => {
    const l = phasage(730_000, '2027-T1', 4, 729_800, CTX.trimestres)
    expect(l.map((q) => Math.round(q.build * 10) / 10)).toEqual([182_450, 182_450, 182_450, 182_450, 200])
  })

  it('RG-AJU-07 : après un trimestre de report, un reste inférieur à 1 € est absorbé', () => {
    const l = phasage(1_000_000, '2027-T1', 4, 799_999.6, CTX.trimestres)
    expect(l).toHaveLength(5)
    expect(l.reduce((a, q) => a + q.build, 0)).toBeCloseTo(1_000_000, 6)
  })

  it('motif absent accepté : le contrôle ne lit plus le motif ; 1 000 → aucun_changement, 0 → cout_nul', () => {
    expect(controlerAjustement(ini021(), CTX, 800_000)).toBeNull()
    expect(controlerAjustement(ini021(), CTX, 1_100_000)).toBeNull()
    expect(controlerAjustement(ini021(), CTX, 5_000_000)).toBeNull()
    expect(controlerAjustement(ini021(), CTX, 1_000_000)).toBe('aucun_changement')
    expect(controlerAjustement(ini021(), CTX, 999_999.6)).toBe('aucun_changement')
    expect(controlerAjustement(ini021(), CTX, 0)).toBe('cout_nul')
    expect(controlerAjustement(ini021(), CTX, -3)).toBe('cout_nul')
  })

  it('termine_avant_l_exercice : hausse d’une initiative entièrement antérieure à l’exercice', () => {
    const i = ini({ sousEnveloppes: [se(400_000)], demarrage: '2026-T1', dureeTrimestres: 4 })
    expect(m(i)).toMatchObject({ buildExercice: 0, report: 0 })
    expect(controlerAjustement(i, CTX, 500_000)).toBe('termine_avant_l_exercice')
    expect(controlerAjustement(i, CTX, 300_000)).toBe('inferieur_a_la_part_anterieure')
    // une initiative qui court encore dans l'exercice, même sans build à ce stade, n'est pas refusée
    expect(controlerAjustement(ini({ sousEnveloppes: [se(400_000)], demarrage: '2026-T2', dureeTrimestres: 4 }), CTX, 500_000)).toBeNull()
  })

  it('RG-AJU-02 : base nulle mais initiative en cours : le build suit le nominal du nouveau coût', () => {
    const i = ini({ sousEnveloppes: [se(400_000)], demarrage: '2026-T2', dureeTrimestres: 4, coutTotalAlloue: 300_000 })
    // 300 sur 4 T depuis 2026-T2 (rythme de la demande : 100) : antérieur 300, build 0
    expect(m(i)).toMatchObject({ partAnterieure: 300_000 })
    expect(m(i).buildExercice).toBeCloseTo(0, 6)
    const { build, report } = imputerAjustement(i, CTX, 500_000)
    expect(build + report + 300_000).toBeCloseTo(500_000, 6)
    expect(build).toBeCloseTo(m({ ...i, coutTotalAlloue: 500_000 }).buildNominalExercice, 6)
  })

  it('étalement d’un exercice antérieur (figé, RG-AJU-05) : seul le coût est écrit, l’étalement est conservé', () => {
    const fige = { exercice: 'EXE-2026' as never, build: 100_000 }
    const i = ini021({ etalement: fige })
    expect(ajustementAEcrire(i, CTX, 800_000)).toEqual({ coutTotalAlloue: 800_000, etalement: fige })
  })

  it('une réduction qui laisse le build au nominal n’écrit aucun étalement', () => {
    const i = ini({ sousEnveloppes: [se(400_000)], demarrage: '2027-T1', dureeTrimestres: 4 })
    expect(ajustementAEcrire(i, CTX, 200_000)).toEqual({ coutTotalAlloue: 200_000, etalement: null })
  })

  it('part antérieure figée (RG-RED-06) : 800 sur 4 T depuis 2026-T3, antérieur 400 ; à 1 000 build 600 ; à 600 build 200 ; à 400 build 0', () => {
    const i = ini({ sousEnveloppes: [se(800_000)], demarrage: '2026-T3', dureeTrimestres: 4 })
    const avant = m(i)
    expect(avant.partAnterieure).toBeCloseTo(400_000, 6)
    expect(avant.buildExercice).toBeCloseTo(400_000, 6)
    for (const [nouveau, build] of [[1_000_000, 600_000], [600_000, 200_000], [400_000, 0]] as const) {
      const w = ajustementAEcrire(i, CTX, nouveau)
      const apres = m({ ...i, ...w })
      expect(apres.partAnterieure).toBeCloseTo(400_000, 6)
      expect(apres.buildExercice).toBeCloseTo(build, 6)
      expect(apres.report).toBeCloseTo(0, 6)
    }
    expect(controlerAjustement(i, CTX, 300_000)).toBe('inferieur_a_la_part_anterieure')
    expect(controlerAjustement(i, CTX, 400_000)).toBeNull()
  })

  it('RG-AJU-10 : sous-enveloppes au prorata après une hausse (k = 1,2) : 720 / 480, accompagnement 72', () => {
    const b = ini021({ sousEnveloppes: [se(600_000), se(400_000, 'externe')], coutTotalAlloue: 1_272_000 })
    expect(m(b).coutTotalDemande).toBe(1_060_000)
    expect(m(b).coutTotalAlloue).toBe(1_272_000)
    expect(m(b).sousEnveloppesAllouees.map((s) => s.montant)).toEqual([720_000, 480_000])
    expect(m(b).accompagnement.alloue).toBe(72_000)
    expect(m(b).reduction).toBe(-212_000)
  })

  it('RG-AJU-10 : plafond du build après une hausse, le build courant reste saisissable', () => {
    const r = m(ini021({ coutTotalAlloue: 1_200_000 }))
    expect(r.buildExercice).toBeCloseTo(900_000, 6)
    expect(r.plafondBuildExercice).toBeCloseTo(900_000, 6)
    expect(r.alertes.map((a) => a.code)).not.toContain('alloue_superieur_au_demande')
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
    for (const nouveau of [1_500_000, 950_000, 800_000, 750_000, 700_000, 300_000, 1]) {
      const r = m(ini021({ ...ajustementAEcrire(ini021(), CTX, nouveau) }))
      expect(r.partAnterieure + r.buildExercice + r.report).toBeCloseTo(nouveau, 4)
    }
  })

  it('phasage sans réduction ni antérieur : identique à F02', () => {
    expect(phasage(1000, '2027-T2', 4, null, CTX.trimestres).map((l) => l.build)).toEqual([250, 250, 250, 250])
    expect(phasage(800, '2026-T3', 4, null, CTX.trimestres, 800).map((l) => l.build)).toEqual([200, 200, 200, 200])
  })

  it('plafond après réduction : le build conservé reste saisissable', () => {
    expect(plafondBuildExercice(750_000, 750_000, 800_000, 0)).toBe(750_000)
    expect(plafondBuildExercice(750_000, 525_000, 700_000, 0)).toBe(700_000)
    expect(plafondBuildExercice(750_000, 0, 40_000, 100_000)).toBe(0)
    expect(plafondBuildExercice(750_000, 900_000, 1_200_000, 0)).toBe(900_000)
  })

  it('montants à zéro : initiative non chiffrée, plafond nul', () => {
    const r = m(ini({ demarrage: '2027-T1', dureeTrimestres: 4 }))
    expect(r.plafondBuildExercice).toBe(0)
    expect(r.buildExercice).toBe(0)
  })
})

describe('aperçu (RG-AJU-06)', () => {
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
    expect(apercuArbitrage(ini021(), CTX, { coutTotal: 1_000_000 }).refus).toBe('aucun_changement')
  })

  it('réduire, puis étaler dans le même aperçu (ordre coût puis build)', () => {
    const a = apercuArbitrage(ini021(), CTX, { coutTotal: 800_000 })
    expect(a.apres.report).toBe(200_000)
    expect(a.apres.buildExercice).toBe(600_000)
    const b = apercuArbitrage(ini021(), CTX, { coutTotal: 800_000, build: 500_000 })
    expect(b.apres.buildExercice).toBe(500_000)
    expect(b.apres.etalee).toBe(true)
    const h = apercuArbitrage(ini021(), CTX, { coutTotal: 1_200_000 })
    expect(h.refus).toBeNull()
    expect(h.apres.buildExercice).toBe(900_000)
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
