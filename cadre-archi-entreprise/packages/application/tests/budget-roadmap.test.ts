import { describe, expect, it } from 'vitest'
import { calculerBudgetRoadmap, lireBudgetRoadmap, ParametragePortefeuillesMemoire } from '../src/index.ts'
import { monde, objets } from './outils.ts'

const PARAM = {
  budget: { debutExerciceMois: 1, coutJourSquad: 300, enveloppesGlobales: [{ exercice: 2027, revex: 600_000 }] },
  portefeuilles: [
    { code: 'digital', libelle: 'Digital', enveloppeSquads: 4, enveloppes: [{ exercice: 2027, capex: 1_000_000, opex: 20_000 }] },
    { code: 'finance', libelle: 'Finance' },
  ],
}
const ACTIVE = ['architecture', 'capacite', 'budget'] as const
const cout = (build: number, runAnnuel = 0) => ({ build, runAnnuel, devise: 'EUR' })

const preparer = async (poses: Parameters<ReturnType<typeof monde>['poser']>, extensions: readonly string[] = ACTIVE, roles: Parameters<typeof monde>[0] = ['architecte']) => {
  const m = monde(roles)
  await m.poser(...poses)
  return { m, deps: { ...m.deps, portefeuilles: new ParametragePortefeuillesMemoire(PARAM), extensions: extensions as never } }
}
const elu = (portefeuille: string, placements: object[], id = 'SCN-001') => objets.scenario({ id, statut: 'elu', portefeuille, placements })

describe('lireBudgetRoadmap', () => {
  it('agrège par portefeuille sur le scénario élu : capex, opex, dépassement, revex global, charge et squads', async () => {
    const { deps } = await preparer([
      objets.initiative({ id: 'INI-001', portefeuille: 'digital', chargeJh: 1400, valeur: { cout: cout(1_200_000, 60_000) } }),
      objets.initiative({ id: 'INI-002', portefeuille: 'finance', chargeJh: 1000, valeur: { cout: cout(300_000, 40_000) } }),
      elu('digital', [{ lot: 'INI-001', debut: '2027-T1', duree: 2 }]),
      elu('finance', [{ lot: 'INI-002', debut: '2027-T2', duree: 2 }], 'SCN-002'),
    ])
    const r = await lireBudgetRoadmap(deps)({ annee: 2027 })
    if (!r.ok) throw new Error('attendu ok')
    const digital = r.valeur.portefeuilles.find((p) => p.portefeuille === 'digital')
    expect(digital).toMatchObject({ capex: 1_200_000, opex: 30_000, ecartCapex: 200_000, depasseCapex: true, chargeJh: 1400, runAnnuel: 60_000 })
    expect(digital?.squads?.nombre).toBe(4)
    const finance = r.valeur.portefeuilles.find((p) => p.portefeuille === 'finance')
    expect(finance).toMatchObject({ capex: 300_000, opex: 10_000, enveloppeCapex: null, ecartCapex: null, depasseCapex: false, squads: null })
    expect(r.valeur.global).toMatchObject({ capex: 1_500_000, opex: 40_000, revex: 600_000, total: 2_140_000, chargeJh: 2400 })
    expect(r.valeur.exercice).toBe(2027)
    expect(r.valeur.devise).toBe('EUR')
  })

  it('lot placé : période englobante des lots, capex du build de l\'initiative', async () => {
    const lots = [{ id: 'INI-001-L1', titre: 'A', statut: 'planifie' }, { id: 'INI-001-L2', titre: 'B', statut: 'a_planifier' }]
    const { deps } = await preparer([
      objets.initiative({ id: 'INI-001', portefeuille: 'digital', lots, compteurLots: 2, valeur: { cout: cout(400_000) } }),
      elu('digital', [{ lot: 'INI-001-L1', debut: '2027-T1', duree: 1 }, { lot: 'INI-001-L2', debut: '2027-T3', duree: 1 }]),
    ])
    const r = await lireBudgetRoadmap(deps)({ annee: 2027 })
    if (!r.ok) throw new Error('attendu ok')
    expect(r.valeur.portefeuilles[0]?.capexParTrimestre.map((m) => m.montant).slice(0, 4)).toEqual([133_334, 133_333, 133_333, 0])
  })

  it('sans extension Capacité : ni charge ni squads', async () => {
    const { deps } = await preparer([
      objets.initiative({ id: 'INI-001', portefeuille: 'digital', chargeJh: 1400, valeur: { cout: cout(100_000) } }),
      elu('digital', [{ lot: 'INI-001', debut: '2027-T1', duree: 1 }]),
    ], ['architecture', 'budget'])
    const r = await lireBudgetRoadmap(deps)({ annee: 2027 })
    if (!r.ok) throw new Error('attendu ok')
    expect(r.valeur.portefeuilles[0]).toMatchObject({ chargeJh: null, squads: null, capex: 100_000 })
  })

  it('extension Budget inactive : extension_inactive', async () => {
    const { deps } = await preparer([], ['architecture', 'capacite'])
    expect(await lireBudgetRoadmap(deps)()).toEqual({ ok: false, erreur: { code: 'extension_inactive', extension: 'budget' } })
  })

  it('entrée invalide : refusée', async () => {
    const { deps } = await preparer([])
    const r = await lireBudgetRoadmap(deps)({ exercice: 1 })
    expect(r.ok).toBe(false)
  })

  it('tous les rôles reconnus lisent', async () => {
    const { deps } = await preparer([], ACTIVE, ['lecteur'])
    expect((await lireBudgetRoadmap(deps)()).ok).toBe(true)
  })
})

describe('calculerBudgetRoadmap (rejeu sur un jeu de placements fourni, F05)', () => {
  it('calcule le budget de placements de brouillon sans lire aucun scénario', async () => {
    const { deps } = await preparer([objets.initiative({ id: 'INI-001', portefeuille: 'digital', valeur: { cout: cout(800_000) } })])
    const r = await calculerBudgetRoadmap(deps, { portefeuilles: [{ portefeuille: 'digital', placements: [{ lot: 'INI-001', debut: '2027-T3', duree: 4 }] }], exercice: 2028, annee: 2027 })
    if (!r.ok) throw new Error('attendu ok')
    expect(r.valeur.portefeuilles[0]?.capex).toBe(400_000)
    expect(r.valeur.exercice).toBe(2028)
  })

  it('un placement d\'initiative inconnue est ignoré', async () => {
    const { deps } = await preparer([])
    const r = await calculerBudgetRoadmap(deps, { portefeuilles: [{ portefeuille: 'digital', placements: [{ lot: 'INI-404', debut: '2027-T1', duree: 1 }] }] })
    expect(r.ok && r.valeur.global.capex).toBe(0)
  })
})
