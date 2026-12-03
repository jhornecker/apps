import { describe, expect, it } from 'vitest'
import {
  agregerParExercice, capexParTrimestre, coutDeLot, coutInitiative, coutMoyenJourSquad, coutSurTroisAns, ecartLots, formaterMontant, opexParTrimestre, partEnveloppe, periodeDePlacements,
} from '../src/index.ts'

const somme = (l: readonly { montant: number }[]) => l.reduce((s, x) => s + x.montant, 0)

describe('capex par trimestre', () => {
  it('INI-001 : 420 k€ sur T1 à T4 FY27, 105 k€ par trimestre', () => {
    const c = capexParTrimestre(420_000, { debut: '2027-T1', duree: 4 })
    expect(c.map((x) => x.trimestre)).toEqual(['2027-T1', '2027-T2', '2027-T3', '2027-T4'])
    expect(c.map((x) => x.montant)).toEqual([105_000, 105_000, 105_000, 105_000])
  })
  it('le reste de la division va aux premiers trimestres, la somme est exacte', () => {
    const c = capexParTrimestre(100, { debut: '2027-T1', duree: 3 })
    expect(c.map((x) => x.montant)).toEqual([34, 33, 33])
    expect(somme(c)).toBe(100)
  })
  it('un trimestre : tout le build ; période à cheval sur deux années', () => {
    expect(capexParTrimestre(90, { debut: '2027-T4', duree: 1 })).toEqual([{ trimestre: '2027-T4', montant: 90 }])
    expect(capexParTrimestre(90, { debut: '2027-T4', duree: 2 }).map((x) => x.trimestre)).toEqual(['2027-T4', '2028-T1'])
  })
})

describe('opex par trimestre', () => {
  it('commence le trimestre qui suit la fin, run annuel / 4, sur 12 trimestres', () => {
    const o = opexParTrimestre(60_000, { debut: '2027-T1', duree: 4 })
    expect(o).toHaveLength(12)
    expect(o[0]).toEqual({ trimestre: '2028-T1', montant: 15_000 })
    expect(o[11]?.trimestre).toBe('2030-T4')
    expect(somme(o)).toBe(180_000)
  })
  it('un seul trimestre : opex dès le suivant, à cheval sur l’année', () => {
    expect(opexParTrimestre(40, { debut: '2027-T4', duree: 1 }, 2).map((x) => x.trimestre)).toEqual(['2028-T1', '2028-T2'])
  })
})

describe('agrégation par exercice', () => {
  const capex = capexParTrimestre(420_000, { debut: '2027-T1', duree: 4 })
  it('exercice janvier : tout dans FY2027', () => {
    expect(agregerParExercice(capex)).toEqual([{ exercice: 2027, montant: 420_000 }])
  })
  it('exercice commençant en avril : T1 civil appartient à l’exercice précédent', () => {
    expect(agregerParExercice(capex, 4)).toEqual([{ exercice: 2026, montant: 105_000 }, { exercice: 2027, montant: 315_000 }])
  })
  it('exercice à cheval : build et run sur deux exercices, dans l’ordre', () => {
    const c = capexParTrimestre(400, { debut: '2027-T3', duree: 4 })
    expect(agregerParExercice(c)).toEqual([{ exercice: 2027, montant: 200 }, { exercice: 2028, montant: 200 }])
    const run = agregerParExercice(opexParTrimestre(60_000, { debut: '2027-T3', duree: 4 }, 4))
    expect(run).toEqual([{ exercice: 2028, montant: 30_000 }, { exercice: 2029, montant: 30_000 }])
  })
  it('vide', () => expect(agregerParExercice([])).toEqual([]))
})

describe('coût sur 3 ans, enveloppe, coût du j·h', () => {
  it('INI-001 : 420 k€ + 3 × 60 k€ = 600 k€', () => {
    expect(coutSurTroisAns(420_000, 60_000)).toBe(600_000)
    expect(formaterMontant(coutSurTroisAns(420_000, 60_000))).toBe('600 k€')
  })
  it('1 250 k€ s’affiche « 1,3 M€ »', () => expect(formaterMontant(1_250_000)).toBe('1,3 M€'))
  it('part de l’enveloppe', () => {
    expect(partEnveloppe(420_000, 1_200_000)).toBeCloseTo(0.35)
    expect(partEnveloppe(420_000, null)).toBeNull()
    expect(partEnveloppe(420_000, 0)).toBeNull()
  })
  it('coût moyen : portefeuille sinon global', () => {
    expect(coutMoyenJourSquad(350, 300)).toBe(350)
    expect(coutMoyenJourSquad(null, 280)).toBe(280)
    expect(coutMoyenJourSquad(undefined)).toBe(700)
  })
  it('lot de 200 j·h à 300 €/j·h = 60 k€ ; non chiffré : null', () => {
    expect(coutDeLot(200, 300)).toBe(60_000)
    expect(coutDeLot(null, 300)).toBeNull()
  })
})

describe('coût estimé', () => {
  it('build saisi : non estimé', () => {
    expect(coutInitiative({ build: 420_000, runAnnuel: 60_000, devise: 'EUR' }, 420_000)).toEqual({ build: 420_000, runAnnuel: 60_000, devise: 'EUR', estime: false })
  })
  it('1 400 j·h × 300 € = 420 k€, marqué estimé', () => {
    expect(coutInitiative(null, 420_000)).toEqual({ build: 420_000, runAnnuel: 0, devise: 'EUR', estime: true })
  })
  it('ni coût ni charge : null', () => expect(coutInitiative(null, null)).toBeNull())
  it('un build à zéro est une saisie, pas une estimation', () => expect(coutInitiative({ build: 0, runAnnuel: 0, devise: 'EUR' }, 30_000)?.estime).toBe(false))
})

describe('écart somme des lots / build', () => {
  it('égalité : non signalé', () => expect(ecartLots(420_000, false, [210_000, 210_000])).toMatchObject({ ecart: 0, signale: false }))
  it('écart signalé', () => expect(ecartLots(420_000, false, [200_000, 100_000])).toEqual({ build: 420_000, sommeLots: 300_000, ecart: -120_000, lotsNonChiffres: 0, signale: true }))
  it('lot non chiffré signalé', () => expect(ecartLots(60_000, false, [60_000, null])).toMatchObject({ ecart: 0, lotsNonChiffres: 1, signale: true }))
  it('sans lot ou build estimé : null', () => {
    expect(ecartLots(1, false, [])).toBeNull()
    expect(ecartLots(1, true, [1])).toBeNull()
  })
})

describe('période englobante', () => {
  it('rassemble les placements', () => {
    expect(periodeDePlacements([{ debut: '2027-T2', duree: 2 }, { debut: '2027-T1', duree: 1 }, { debut: '2027-T4', duree: 2 }])).toEqual({ debut: '2027-T1', duree: 5 })
    expect(periodeDePlacements([])).toBeNull()
  })
})
