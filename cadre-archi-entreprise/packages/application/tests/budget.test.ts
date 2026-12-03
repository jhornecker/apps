import { describe, expect, it } from 'vitest'
import { definirParametrageBudget, lireParametrageBudget, lirePortefeuilles, ParametragePortefeuillesMemoire } from '../src/index.ts'
import { monde } from './outils.ts'

const PARAM = { portefeuilles: [{ code: 'digital', libelle: 'Digital' }, { code: 'finance', libelle: 'Finance' }] }
const BUDGET = { debutExerciceMois: 4, coutJourSquad: 320, enveloppesGlobales: [{ exercice: 2027, capex: 5_000_000, opex: 1_000_000, revex: 800_000 }] }
const ENVELOPPES = [{ code: 'digital', coutJourSquad: 350, enveloppes: [{ exercice: 2027, capex: 2_000_000, opex: 400_000 }] }]

const avecBudget = (roles: Parameters<typeof monde>[0] = ['architecte']) => {
  const m = monde(roles)
  const pf = new ParametragePortefeuillesMemoire(PARAM)
  return { m, pf, deps: { ...m.deps, portefeuilles: pf, ecrivainPortefeuilles: pf, extensions: ['architecture', 'budget'] as const } }
}

describe('definirParametrageBudget', () => {
  it('écrit exercice, coût du j·h, enveloppes et seuils, puis les relit', async () => {
    const { deps } = avecBudget()
    const r = await definirParametrageBudget(deps)({ budget: { ...BUDGET, seuilStafferTrimestres: 4 }, portefeuilles: ENVELOPPES })
    expect(r.ok && r.valeur.budget).toMatchObject({ debutExerciceMois: 4, coutJourSquad: 320, seuilAllongerTrimestres: 1, seuilStafferTrimestres: 4 })
    const lu = await lireParametrageBudget(deps)()
    expect(lu.ok && lu.valeur.portefeuilles).toMatchObject([{ code: 'digital', coutJourSquad: 350, enveloppes: [{ exercice: 2027, capex: 2_000_000, opex: 400_000 }] }, { code: 'finance', coutJourSquad: null, enveloppes: [] }])
  })
  it('refuse l\'extension inactive (extension_inactive) sans rien écrire', async () => {
    const { m, pf } = avecBudget()
    const r = await definirParametrageBudget({ ...m.deps, portefeuilles: pf, ecrivainPortefeuilles: pf })({ budget: BUDGET })
    expect(r).toEqual({ ok: false, erreur: { code: 'extension_inactive', extension: 'budget' } })
    expect((await pf.lire()).parametrage.budget.coutJourSquad).toBe(700)
  })
  it('refuse un non-architecte', async () => {
    const { deps } = avecBudget(['porteur'])
    expect(await definirParametrageBudget(deps)({ budget: BUDGET })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
  it('refuse un revex par portefeuille, un mois invalide, un exercice en double, des seuils incohérents et un portefeuille inconnu, sans écrire', async () => {
    const { deps, pf } = avecBudget()
    const cas = [
      { budget: {}, portefeuilles: [{ code: 'digital', enveloppes: [{ exercice: 2027, revex: 10 }] }] },
      { budget: { debutExerciceMois: 2 } },
      { budget: { enveloppesGlobales: [{ exercice: 2027 }, { exercice: 2027 }] } },
      { budget: { seuilAllongerTrimestres: 3, seuilStafferTrimestres: 3 } },
      { budget: {}, portefeuilles: [{ code: 'inconnu', coutJourSquad: 1 }] },
    ]
    for (const c of cas) expect(await definirParametrageBudget(deps)(c), JSON.stringify(c)).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect((await pf.lire()).parametrage.budget.debutExerciceMois).toBe(1)
  })
})

describe('lireParametrageBudget', () => {
  it('sert le défaut (exercice en janvier, 700, seuils 1 et 3) et exige l\'extension', async () => {
    const { deps, m, pf } = avecBudget(['lecteur'])
    const r = await lireParametrageBudget(deps)()
    expect(r.ok && r.valeur.budget).toMatchObject({ debutExerciceMois: 1, coutJourSquad: 700, coefficientProjet: 1.8, enveloppesGlobales: [], seuilAllongerTrimestres: 1, seuilStafferTrimestres: 3 })
    expect(await lireParametrageBudget({ ...m.deps, portefeuilles: pf })()).toEqual({ ok: false, erreur: { code: 'extension_inactive', extension: 'budget' } })
  })
})

describe('lirePortefeuilles et extension Budget (non-trace)', () => {
  it('inactive : ni budget, ni coutJourSquad, ni enveloppes nulle part dans la réponse', async () => {
    const { m, pf, deps } = avecBudget(['lecteur'])
    await definirParametrageBudget({ ...deps, identite: monde(['architecte']).deps.identite })({ budget: BUDGET, portefeuilles: ENVELOPPES })
    const r = await lirePortefeuilles({ ...m.deps, portefeuilles: pf })()
    const texte = JSON.stringify(r)
    expect(r.ok).toBe(true)
    for (const mot of ['budget', 'coutJourSquad', 'enveloppes', 'revex', 'debutExercice']) expect(texte).not.toContain(mot)
  })
  it('active : budget, coutJourSquad et enveloppes sont exposés', async () => {
    const { pf, deps } = avecBudget(['lecteur'])
    await definirParametrageBudget({ ...deps, identite: monde(['architecte']).deps.identite })({ budget: BUDGET, portefeuilles: ENVELOPPES })
    const r = await lirePortefeuilles({ ...deps, portefeuilles: pf })()
    expect(r.ok && r.valeur).toMatchObject({ budget: { debutExerciceMois: 4 }, portefeuilles: [{ code: 'digital', coutJourSquad: 350 }, { code: 'finance' }] })
  })
})
