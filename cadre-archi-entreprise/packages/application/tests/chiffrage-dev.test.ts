import { describe, expect, it } from 'vitest'
import { definirChargeInitiative, definirChargeLot, lireBudgetInitiative, lireBudgetRoadmap, lireVueCapacitaire, ParametragePortefeuillesMemoire } from '../src/index.ts'
import { monde, objets } from './outils.ts'

// UX-E03-F06 : chiffrage en développeurs (4 dev, 2 trimestres, 60 j, 1,8, 700 € = 604,8 k€).
const PARAM = {
  budget: { debutExerciceMois: 1 },
  parametresCaf: { joursProductifsTrimestre: 60 },
  portefeuilles: [{ code: 'digital', libelle: 'Digital', enveloppeSquads: 1, gabarits: [{ code: 'std', nominal: { dev: 4 } }] }],
}
const ACTIVE = ['architecture', 'capacite', 'budget'] as const
const scn = (placements: object[]) => objets.scenario({ statut: 'elu', placements })
const ini = (extra: object = {}) => objets.initiative({ portefeuille: 'digital', statut: 'en_instruction', ...extra })

const preparer = async (poses: Parameters<ReturnType<typeof monde>['poser']>, extensions: readonly string[] = ACTIVE) => {
  const m = monde()
  await m.poser(...poses)
  return { m, deps: { ...m.deps, portefeuilles: new ParametragePortefeuillesMemoire(PARAM), extensions: extensions as never } }
}
const lots = [{ id: 'INI-001-L1', titre: 'Socle', statut: 'planifie', devParTrimestre: 4, taille: 'L' }, { id: 'INI-001-L2', titre: 'Suite', statut: 'a_planifier', taille: 'M' }]
const placements = [{ lot: 'INI-001-L1', debut: '2027-T1', duree: 2 }, { lot: 'INI-001-L2', debut: '2027-T3', duree: 1 }]

describe('budget en développeurs', () => {
  it('lot de 4 dev sur 2 trimestres : 604,8 k€ ; lot de taille M : charge × 700 € ; les développeurs pilotent sur le lot L', async () => {
    const { deps } = await preparer([ini({ lots, compteurLots: 2 }), scn(placements)])
    const r = await lireBudgetInitiative(deps)({ id: 'INI-001' })
    if (!r.ok) throw new Error('attendu ok')
    expect(r.valeur.lots[0]).toMatchObject({ devParTrimestre: 4, origine: 'dev', chargeJh: 480, cout: 604_800 })
    expect(r.valeur.lots[1]).toMatchObject({ devParTrimestre: null, origine: 'taille', chargeJh: 150, cout: 105_000 })
    expect(r.valeur.capex).toBe(709_800)
    expect(r.valeur).toMatchObject({ estime: true, origine: 'mixte', coutJourSquad: 700, coefficientProjet: 1.8, joursProductifsTrimestre: 60 })
  })

  it('capacité inactive : les développeurs ne sont pas lus', async () => {
    const { deps } = await preparer([ini({ lots, compteurLots: 2 }), scn(placements)], ['architecture', 'budget'])
    const r = await lireBudgetInitiative(deps)({ id: 'INI-001' })
    expect(r.ok && r.valeur.capex).toBeNull()
  })

  it('budget de la roadmap : même règle', async () => {
    const { deps } = await preparer([ini({ lots, compteurLots: 2 }), scn(placements)])
    const r = await lireBudgetRoadmap(deps)({ exercice: 2027, annee: 2027 })
    if (!r.ok) throw new Error('attendu ok')
    expect(r.valeur.portefeuilles[0]?.initiatives[0]).toMatchObject({ capex: 709_800, chargeJh: 630, estime: true })
    expect(r.valeur.global.capex).toBe(709_800)
  })
})

describe('vue capacitaire : dépassement converti en budget', () => {
  it('besoin de 6 dev pour une squad de 4 : 2 dev au-dessus, converti avec la même formule', async () => {
    const six = [{ id: 'INI-001-L1', titre: 'A', statut: 'planifie', devParTrimestre: 6 }]
    const { deps } = await preparer([ini({ lots: six, compteurLots: 1 }), scn([{ lot: 'INI-001-L1', debut: '2027-T1', duree: 2 }])])
    const r = await lireVueCapacitaire(deps)({ annee: 2027, exercice: 2027 })
    if (!r.ok) throw new Error('attendu ok')
    const p = r.valeur.portefeuilles[0]
    expect(p?.pic).toBe(2)
    expect(p?.trimestres[0]).toMatchObject({ besoin: 6, depassement: 2, coutDepassement: Math.round(2 * 1.8 * 60 * 700) })
    expect(p?.coutDepassement).toBe(2 * Math.round(2 * 1.8 * 60 * 700))
    expect(r.valeur.bandeau.coutDepassement).toBe(p?.coutDepassement)
  })
})

describe('saisie des développeurs par trimestre', () => {
  it("définit et efface le champ sur l'initiative et sur un lot (extension Capacité requise)", async () => {
    const m = monde()
    await m.poser(ini({ lots: lots.slice(0, 1), compteurLots: 1 }))
    const deps = { ...m.deps, extensions: ACTIVE as never }
    const a = await definirChargeInitiative(deps)({ id: 'INI-001' as never, devParTrimestre: 2.5 })
    expect(a.ok && a.valeur.devParTrimestre).toBe(2.5)
    const b = await definirChargeLot(deps)({ lot: 'INI-001-L1' as never, devParTrimestre: 3 })
    expect(b.ok && b.valeur.lots[0]?.devParTrimestre).toBe(3)
    const c = await definirChargeLot(deps)({ lot: 'INI-001-L1' as never, devParTrimestre: null })
    expect(c.ok && c.valeur.lots[0]?.devParTrimestre).toBeNull()
    const refus = await definirChargeLot(deps)({ lot: 'INI-001-L1' as never, devParTrimestre: -1 })
    expect(refus.ok).toBe(false)
    const inactif = await definirChargeLot({ ...m.deps, extensions: ['architecture'] as never })({ lot: 'INI-001-L1' as never, devParTrimestre: 3 })
    expect(inactif).toMatchObject({ ok: false, erreur: { code: 'extension_inactive' } })
  })
})
