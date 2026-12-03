import { describe, expect, it } from 'vitest'
import { lireBudgetInitiative, ParametragePortefeuillesMemoire } from '../src/index.ts'
import { monde, objets } from './outils.ts'

const PARAM = {
  budget: { debutExerciceMois: 1, coutJourSquad: 300 },
  portefeuilles: [{ code: 'digital', libelle: 'Digital', enveloppes: [{ exercice: 2027, capex: 1_200_000, opex: 200_000 }] }],
}
const ACTIVE = ['architecture', 'capacite', 'budget'] as const

const cout = { build: 420_000, runAnnuel: 60_000, devise: 'EUR' }
const ini = (extra: object = {}) => objets.initiative({ portefeuille: 'digital', statut: 'en_instruction', chargeJh: 1400, valeur: { cout }, ...extra })
const scn = (placements: object[]) => objets.scenario({ statut: 'elu', placements })

const preparer = async (objetsAPoser: Parameters<ReturnType<typeof monde>['poser']>, extensions: readonly string[] = ACTIVE, param: unknown = PARAM) => {
  const m = monde()
  await m.poser(...objetsAPoser)
  return { m, deps: { ...m.deps, portefeuilles: new ParametragePortefeuillesMemoire(param), extensions: extensions as never } }
}

describe('lireBudgetInitiative', () => {
  it('INI-001 : 420 k€, 60 k€/an, 1 400 j·h, 600 k€ sur 3 ans, T1 à T4, 35 % de l’enveloppe', async () => {
    const { deps } = await preparer([ini(), scn([{ lot: 'INI-001', debut: '2027-T1', duree: 4 }])])
    const r = await lireBudgetInitiative(deps)({ id: 'INI-001' })
    expect(r.ok && r.valeur).toMatchObject({
      capex: 420_000, opexAnnuel: 60_000, chargeJh: 1400, coutTroisAns: 600_000, estime: false, source: 'scenario', coutJourSquad: 300,
      periode: { debut: '2027-T1', duree: 4 }, partEnveloppe: { exercice: 2027, enveloppe: 1_200_000 },
    })
    if (!r.ok) throw new Error('attendu ok')
    expect(r.valeur.partEnveloppe?.part).toBeCloseTo(0.35)
    expect(r.valeur.capexParTrimestre.map((c) => c.montant)).toEqual([105_000, 105_000, 105_000, 105_000])
    expect(r.valeur.opexParTrimestre[0]).toEqual({ trimestre: '2028-T1', montant: 15_000 })
    expect(r.valeur.exercices.map((e) => [e.exercice, e.capex, e.opex])).toEqual([[2027, 420_000, 0], [2028, 0, 60_000], [2029, 0, 60_000], [2030, 0, 60_000]])
  })

  it('lots : un lot de 200 j·h à 300 € coûte 60 k€ et porte son capex ; écart signalé avec le build', async () => {
    const lots = [
      { id: 'INI-001-L1', titre: 'Socle', statut: 'planifie', chargeJh: 200 },
      { id: 'INI-001-L2', titre: 'Portail', statut: 'a_planifier' },
    ]
    const { deps } = await preparer([ini({ lots, compteurLots: 2 }), scn([{ lot: 'INI-001-L1', debut: '2027-T1', duree: 2 }, { lot: 'INI-001-L2', debut: '2027-T3', duree: 2 }])])
    const r = await lireBudgetInitiative(deps)({ id: 'INI-001' })
    if (!r.ok) throw new Error('attendu ok')
    expect(r.valeur.lots[0]).toMatchObject({ id: 'INI-001-L1', chargeJh: 200, cout: 60_000, placement: { debut: '2027-T1', duree: 2 } })
    expect(r.valeur.lots[0]?.capexParTrimestre.map((c) => c.montant)).toEqual([30_000, 30_000])
    expect(r.valeur.lots[1]).toMatchObject({ chargeJh: null, cout: null, capexParTrimestre: [] })
    expect(r.valeur.ecartLots).toMatchObject({ sommeLots: 60_000, ecart: -360_000, lotsNonChiffres: 1, signale: true })
    expect(r.valeur.periode).toEqual({ debut: '2027-T1', duree: 4 })
  })

  it('sans build saisi : coût estimé (charge × coût du j·h du portefeuille, sinon global) et marqué', async () => {
    const param = { ...PARAM, portefeuilles: [{ ...PARAM.portefeuilles[0], coutJourSquad: 400 }] }
    const { deps } = await preparer([ini({ valeur: {} , chargeJh: 100 }), scn([{ lot: 'INI-001', debut: '2027-T2', duree: 1 }])], ACTIVE, param)
    const r = await lireBudgetInitiative(deps)({ id: 'INI-001' })
    expect(r.ok && r.valeur).toMatchObject({ estime: true, capex: 40_000, opexAnnuel: 0, coutTroisAns: 40_000, coutJourSquad: 400, ecartLots: null })
  })

  it('sans scénario élu : période du trimestre souhaité ; sans rien : pas de période', async () => {
    const a = await preparer([ini({ dateSouhaitee: '2027-T3', dureeTrimestres: 2 })])
    const ra = await lireBudgetInitiative(a.deps)({ id: 'INI-001' })
    expect(ra.ok && ra.valeur).toMatchObject({ source: 'souhaite', periode: { debut: '2027-T3', duree: 2 } })
    const b = await preparer([ini()])
    const rb = await lireBudgetInitiative(b.deps)({ id: 'INI-001' })
    expect(rb.ok && rb.valeur).toMatchObject({ source: null, periode: null, exercices: [], partEnveloppe: null, capex: 420_000 })
  })

  it('exercice commençant en avril : le build se répartit sur deux exercices', async () => {
    const { deps } = await preparer([ini(), scn([{ lot: 'INI-001', debut: '2027-T1', duree: 4 }])], ACTIVE, { ...PARAM, budget: { debutExerciceMois: 4, coutJourSquad: 300 } })
    const r = await lireBudgetInitiative(deps)({ id: 'INI-001' })
    expect(r.ok && r.valeur.exercices.slice(0, 2).map((e) => [e.exercice, e.capex])).toEqual([[2026, 105_000], [2027, 315_000]])
  })

  it('initiative inconnue ou entrée invalide', async () => {
    const { deps } = await preparer([ini()])
    expect(await lireBudgetInitiative(deps)({ id: 'INI-999' })).toEqual({ ok: false, erreur: { code: 'objet_introuvable', id: 'INI-999' } })
    const r = await lireBudgetInitiative(deps)({ id: 'nimporte' })
    expect(r.ok).toBe(false)
  })

  it('extension Capacité inactive : aucune charge lue, le coût saisi reste', async () => {
    const { deps } = await preparer([ini()], ['budget'])
    const r = await lireBudgetInitiative(deps)({ id: 'INI-001' })
    expect(r.ok && r.valeur).toMatchObject({ chargeJh: null, capex: 420_000 })
  })

  it('extension Budget inactive, Capacité active : la charge seule, aucun montant', async () => {
    const { deps } = await preparer([ini()], ['architecture', 'capacite'])
    const r = await lireBudgetInitiative(deps)({ id: 'INI-001' })
    expect(r.ok && r.valeur).toMatchObject({ chargeJh: 1400, estime: false, capex: null, opexAnnuel: null, coutTroisAns: null, exercices: [], partEnveloppe: null, periode: null, ecartLots: null })
    expect(r.ok && r.valeur.lots.every((l) => l.cout === null && l.capexParTrimestre.length === 0)).toBe(true)
  })

  it('extensions Budget et Capacité inactives : extension_inactive, aucune trace', async () => {
    const { m, deps: actives } = await preparer([ini()], ['architecture'])
    const deps = actives
    expect(await lireBudgetInitiative(deps)({ id: 'INI-001' })).toEqual({ ok: false, erreur: { code: 'extension_inactive', extension: 'budget' } })
    const sansExtension = { ...m.deps, portefeuilles: deps.portefeuilles }
    expect(await lireBudgetInitiative(sansExtension)({ id: 'INI-001' })).toEqual({ ok: false, erreur: { code: 'extension_inactive', extension: 'budget' } })
  })

  it('tous les rôles reconnus lisent (lireBudget accordé à tous)', async () => {
    const m = monde(['lecteur'])
    await m.poser(ini())
    const r = await lireBudgetInitiative({ ...m.deps, extensions: ACTIVE })({ id: 'INI-001' })
    expect(r.ok).toBe(true)
  })
})
