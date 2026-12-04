import { describe, expect, it } from 'vitest'
import {
  PortesInitiative, bornesDuPhasage, buildParTrimestre, chargeDeLExercice, consommationEnveloppe, grouperTransverses, montantsInitiative, trimestresDeExercice, trimestresDuPhasage,
  type ContexteMontants, type InitiativeMontants, type SousEnveloppe,
} from '../src/index.ts'

// Règles de lecture ajoutées pour que le front n'affiche que ce que le serveur annonce (RG-EXE-11, RG-BUD-21 et 22).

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
  portes: PortesInitiative.parse({}),
  ...p,
})

describe('RG-EXE-11 : consommation d’une enveloppe', () => {
  it('nulle sans référence ou à référence nulle', () => {
    expect(consommationEnveloppe(50, null)).toBeNull()
    expect(consommationEnveloppe(50, 0)).toBeNull()
  })

  it('ok sous 95 %, attention de 95 % à 100 %, dépasse au-delà avec son écart', () => {
    expect(consommationEnveloppe(350_000, 400_000)).toEqual({ niveau: 'ok', pourcent: 88, ecart: 0 })
    expect(consommationEnveloppe(590_000, 600_000)).toEqual({ niveau: 'attention', pourcent: 98, ecart: 0 })
    expect(consommationEnveloppe(900_000, 900_000)).toEqual({ niveau: 'attention', pourcent: 100, ecart: 0 })
    expect(consommationEnveloppe(1_180_000, 900_000)).toEqual({ niveau: 'depasse', pourcent: 131, ecart: 280_000 })
    expect(consommationEnveloppe(240_000, 305_000)).toMatchObject({ niveau: 'ok', pourcent: 79 })
  })
})

describe('RG-BUD-21 et 22 : lecture d’une initiative (trimestres affichés, bornes, pic, regroupement)', () => {
  const run = { annuel: 45_000, debut: 'livraison', nature: 'licences' } as const
  const m = montantsInitiative(ini({ sousEnveloppes: [se(480_000), se(160_000, 'externe', 'opex')], demarrage: '2027-T3', dureeTrimestres: 4, run }), CTX)

  it('huit trimestres : l’exercice puis les quatre suivants, le run hors exercice au quart de l’annuel dès son début', () => {
    const t = trimestresDuPhasage(m, run)
    expect(t.map((q) => q.trimestre)).toEqual(['2027-T1', '2027-T2', '2027-T3', '2027-T4', '2028-T1', '2028-T2', '2028-T3', '2028-T4'])
    expect(t.filter((q) => q.dansExercice)).toHaveLength(4)
    expect(t.map((q) => q.run)).toEqual([0, 0, 0, 0, 0, 0, 11_250, 11_250])
    expect(buildParTrimestre(t)).toBe(166_000)
  })

  it('bornes : build de l’exercice et report après l’exercice', () => {
    expect(bornesDuPhasage(m)).toEqual({ exercice: { debut: '2027-T3', fin: '2027-T4' }, report: { debut: '2028-T1', fin: '2028-T2' } })
    expect(bornesDuPhasage(montantsInitiative(ini(), CTX))).toEqual({ exercice: null, report: null })
  })

  it('pic de charge : le trimestre le plus chargé, le total en j/h', () => {
    const c = chargeDeLExercice(m)
    expect(c.jh).toBeCloseTo(360, 5)
    expect(c.pic.jh).toBeCloseTo(180, 5)
    expect(c.pic.etp).toBeCloseTo(3.6, 5)
  })

  const ligne = (code: string, pourcentage: number, surcharge = false) => ({ code, pourcentage, surcharge, euros: pourcentage * 10, jh: pourcentage })

  it('transverses : architecture et sécurité seules, les autres regroupées aux valeurs de l’exercice', () => {
    const lignes = [ligne('architecture', 5), ligne('securite', 3), ligne('devops', 5), ligne('production', 5), ligne('data', 3), ligne('pmo', 2)]
    expect(grouperTransverses(lignes)).toEqual([
      { codes: ['architecture'], pourcentage: 5, surcharge: false, euros: 50, jh: 5 },
      { codes: ['securite'], pourcentage: 3, surcharge: false, euros: 30, jh: 3 },
      { codes: ['devops', 'production', 'data', 'pmo'], pourcentage: 15, surcharge: false, euros: 150, jh: 15 },
    ])
  })

  it('transverses : une fonction surchargée a sa ligne, le groupe garde le reste', () => {
    const lignes = [ligne('architecture', 5), ligne('securite', 3), ligne('devops', 9, true), ligne('production', 5), ligne('data', 3)]
    expect(grouperTransverses(lignes).map((g) => [g.codes, g.surcharge])).toEqual([[['architecture'], false], [['securite'], false], [['devops'], true], [['production', 'data'], false]])
    expect(grouperTransverses([])).toEqual([])
  })
})
