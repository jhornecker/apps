import { describe, expect, it } from 'vitest'
import { creerBrouillonRoadmap, DepotBrouillonRoadmapMemoire, lireBudgetBrouillon, modifierEcartBrouillon, ParametragePortefeuillesMemoire } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

// Budget et capacité calculés sur le brouillon (UX-E03-F05).
const PARAM = {
  portefeuilles: [
    { code: 'digital', libelle: 'Digital', enveloppeSquads: 4, enveloppes: [{ exercice: 2027, capex: 500_000, opex: 100_000 }], gabarits: [{ code: 'sq', nominal: { dev: 4 }, coutAnnuel: 880000 }] },
  ],
  budget: { debutExerciceMois: 1, coutJourSquad: 300, seuilAllongerTrimestres: 1, seuilStafferTrimestres: 3 },
}
const TOUTES = ['architecture', 'capacite', 'budget'] as const
const cout = (build: number) => ({ build, runAnnuel: 0, devise: 'EUR' })
const ini = (id: string, charge: number, build: number) =>
  objets.initiative({ id, titre: `Initiative ${id}`, portefeuille: 'digital', origine: 'metier', statut: 'en_instruction', chargeJh: charge, valeur: { cout: cout(build) } })

// 44 j par développeur et par trimestre : 1276 j = 29 dev, 880 j = 20 dev ; enveloppe : 16 dev
const jeu = async (extensions: readonly string[] = TOUTES, roles: Parameters<typeof monde>[0] = ['architecte']) => {
  const m: Monde = monde(roles)
  await m.poser(
    ini('INI-002', 1276, 400_000), ini('INI-003', 1276, 400_000), ini('INI-004', 880, 100_000),
    objets.scenario({ id: 'SCN-001', statut: 'elu', portefeuille: 'digital', placements: [
      { lot: 'INI-002', debut: '2027-T2', duree: 1 }, { lot: 'INI-003', debut: '2027-T3', duree: 1 }, { lot: 'INI-004', debut: '2027-T4', duree: 1 },
    ] }),
  )
  const depot = new DepotBrouillonRoadmapMemoire()
  const d = { ...m.deps, portefeuilles: new ParametragePortefeuillesMemoire(PARAM), extensions: extensions as never, brouillonRoadmap: depot }
  return { m, d, depot }
}

describe('lireBudgetBrouillon (UX-E03-F05)', () => {
  it('sans brouillon : null', async () => {
    const { d } = await jeu()
    expect(await lireBudgetBrouillon(d)({ annee: 2027 })).toEqual({ ok: true, valeur: null })
  })

  it('brouillon sans écart : rien ne change', async () => {
    const { d } = await jeu()
    await creerBrouillonRoadmap(d)({ nom: 'Codir' })
    const r = await lireBudgetBrouillon(d)({ annee: 2027 })
    if (!r.ok || r.valeur === null) throw new Error('attendu ok')
    expect(r.valeur.nom).toBe('Codir')
    expect(r.valeur.budget.ecarts.modifie).toBe(false)
    expect(r.valeur.capacite?.ecarts.modifie).toBe(false)
    expect(r.valeur.budget.brouillon.global.capex).toBe(900_000)
  })

  it('annuler une initiative la sort du budget et de la capacité, avec les écarts', async () => {
    const { d } = await jeu()
    await creerBrouillonRoadmap(d)({ nom: 'Codir' })
    await modifierEcartBrouillon(d)({ initiative: 'INI-002', annulee: true })
    const r = await lireBudgetBrouillon(d)({ annee: 2027 })
    if (!r.ok || r.valeur === null) throw new Error('attendu ok')
    const b = r.valeur.budget
    expect(b.brouillon.portefeuilles[0]).toMatchObject({ capex: 500_000, ecartCapex: 0 })
    expect(b.ecarts.portefeuilles[0]).toMatchObject({ portefeuille: 'digital', capex: { montant: -400_000, depassement: -400_000 } })
    expect(b.ecarts.global.capex.montant).toBe(-400_000)
    const c = r.valeur.capacite
    expect(c?.brouillon.portefeuilles[0]).toMatchObject({ trimestresAuDessus: 2, verdict: 'a_arbitrer' })
    expect(c?.ecarts.portefeuilles[0]).toMatchObject({ trimestresAuDessus: -1, verdictVigueur: 'staffer_ou_supprimer', verdictBrouillon: 'a_arbitrer', verdictChange: true })
  })

  it('décaler une initiative : le brouillon recalcule les placements décalés', async () => {
    const { d } = await jeu()
    await creerBrouillonRoadmap(d)({ nom: 'Codir' })
    await modifierEcartBrouillon(d)({ initiative: 'INI-003', debut: '2028-T3' })
    const r = await lireBudgetBrouillon(d)({ annee: 2027 })
    if (!r.ok || r.valeur === null) throw new Error('attendu ok')
    expect(r.valeur.budget.brouillon.global.capex).toBe(500_000)
    expect(r.valeur.capacite?.ecarts.portefeuilles[0]).toMatchObject({ trimestresAuDessus: 0, suiteAuDessus: -2, verdictBrouillon: 'allonger' })
  })

  it('rien n\'est écrit : le brouillon et la roadmap en vigueur restent inchangés', async () => {
    const { d, depot } = await jeu()
    await creerBrouillonRoadmap(d)({ nom: 'Codir' })
    await modifierEcartBrouillon(d)({ initiative: 'INI-002', annulee: true })
    const avant = JSON.stringify(await depot.lire())
    await lireBudgetBrouillon(d)({ annee: 2027 })
    expect(JSON.stringify(await depot.lire())).toBe(avant)
  })

  it('sans extension Capacité : pas de partie capacité (aucune trace)', async () => {
    const { d } = await jeu(['architecture', 'budget'])
    await creerBrouillonRoadmap(d)({ nom: 'Codir' })
    const r = await lireBudgetBrouillon(d)({ annee: 2027 })
    expect(r.ok && r.valeur?.capacite).toBe(null)
  })

  it('extension Budget inactive : extension_inactive', async () => {
    const { d } = await jeu(['architecture', 'capacite'])
    expect(await lireBudgetBrouillon(d)()).toEqual({ ok: false, erreur: { code: 'extension_inactive', extension: 'budget' } })
  })

  it('entrée invalide : refusée ; tous les rôles reconnus lisent', async () => {
    const { d } = await jeu(TOUTES, ['lecteur'])
    expect(await lireBudgetBrouillon(d)({ exercice: 1 })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect((await lireBudgetBrouillon(d)()).ok).toBe(true)
  })
})
