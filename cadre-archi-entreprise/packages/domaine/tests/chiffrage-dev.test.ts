import { describe, expect, it } from 'vitest'
import { chargerLots, chiffrerInitiative, chiffrerUnite, coutDevTrimestre, coutTrimestreDev, Initiative, migrerCoutJh, ParametragePortefeuilles, PARAMETRES_BUDGET_PAR_DEFAUT } from '../src/index.ts'
import { INITIATIVE } from './fixtures/exemples.ts'

const P = { coefficientProjet: 1.8, joursProductifsTrimestre: 60, coutJourSquad: 700 }
const base = (extra: Record<string, unknown> = {}) => ({ ...INITIATIVE, liens: [], ...extra })

describe('chiffrage en développeurs (UX-E03-F06)', () => {
  it('4 développeurs sur 2 trimestres, 60 j, 1,8, 700 € : 604,8 k€', () => {
    expect(chiffrerUnite({ devParTrimestre: 4, chargeJh: null, trimestres: 2 }, P)).toEqual({ origine: 'dev', chargeJh: 480, cout: 604_800 })
  })
  it('sans développeurs : la taille donne la charge, coût = charge × coût journalier', () => {
    expect(chiffrerUnite({ devParTrimestre: null, chargeJh: 150, trimestres: 3 }, P)).toEqual({ origine: 'taille', chargeJh: 150, cout: 105_000 })
  })
  it('développeurs et taille : les développeurs pilotent', () => {
    expect(chiffrerUnite({ devParTrimestre: 3, chargeJh: 400, trimestres: 1 }, P)).toMatchObject({ origine: 'dev', chargeJh: 180 })
  })
  it('rien : non chiffré', () => expect(chiffrerUnite({ devParTrimestre: undefined, chargeJh: null, trimestres: 1 }, P)).toEqual({ origine: null, chargeJh: null, cout: null }))
  it("coût d'un développeur par trimestre", () => {
    expect(coutDevTrimestre(P)).toBeCloseTo(75_600)
    expect(coutTrimestreDev(0.5, P)).toBe(37_800)
  })
  it("initiative : somme des lots, les développeurs de l'initiative ne servent que sans lot chiffré", () => {
    const r = chiffrerInitiative({ propre: { devParTrimestre: 9, chargeJh: null, trimestres: 1 }, lots: [{ devParTrimestre: 1, chargeJh: null, trimestres: 1 }, { devParTrimestre: null, chargeJh: 100, trimestres: 1 }] }, P)
    expect(r).toMatchObject({ cout: 75_600 + 70_000, chargeJh: 160, origine: 'mixte' })
    expect(chiffrerInitiative({ propre: { devParTrimestre: 2, chargeJh: null, trimestres: 1 }, lots: [{ devParTrimestre: null, chargeJh: null, trimestres: 1 }] }, P).cout).toBe(151_200)
  })
  it('le champ est facultatif (nul par défaut) et borné', () => {
    expect(Initiative.parse(base({ devParTrimestre: 2.5 })).devParTrimestre).toBe(2.5)
    expect(Initiative.parse(base()).devParTrimestre).toBeNull()
    expect(Initiative.safeParse(base({ devParTrimestre: -1 })).success).toBe(false)
  })
  it('le moteur de capacité : les développeurs donnent un besoin égal au nombre saisi', () => {
    const lots = chargerLots(
      [{ id: 'INI-001', titre: 't', statut: 'en_realisation', priorite: 'p1', rang: null, taille: null, chargeJh: null, confiance: null, accompagnementPct: null, devParTrimestre: 3, lots: [] }],
      { taillesJh: { XS: 20, S: 60, M: 150, L: 400, XL: 1000 }, joursProductifsTrimestre: 55, focalisation: 0.8 }, null, { 'INI-001': { duree: 2 } },
    )
    expect(lots[0]?.chargeJh).toBeCloseTo(3 * 55 * 0.8 * 2)
  })
})

describe("compatibilité de l'ancienne clé cout_jh", () => {
  it('se lit comme le coût journalier de squad, globalement et par portefeuille', () => {
    const p = ParametragePortefeuilles.parse({ budget: { coutJh: 350 }, portefeuilles: [{ code: 'a', libelle: 'A', coutJh: 400 }] })
    expect(p.budget.coutJourSquad).toBe(350)
    expect(p.portefeuilles[0]?.coutJourSquad).toBe(400)
  })
  it("la nouvelle clé l'emporte, défaut 700 et coefficient 1,8", () => {
    expect(migrerCoutJh({ budget: { coutJh: 1, coutJourSquad: 2 } })).toEqual({ budget: { coutJourSquad: 2 } })
    expect(PARAMETRES_BUDGET_PAR_DEFAUT).toMatchObject({ coutJourSquad: 700, coefficientProjet: 1.8 })
  })
})
