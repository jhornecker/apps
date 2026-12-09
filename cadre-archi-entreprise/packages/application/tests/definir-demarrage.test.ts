import { describe, expect, it } from 'vitest'
import type { ExerciceId, IniId, ObjetId, Result } from '@cadre/domaine'
import { ajouterLot, arbitrerInitiatives, definirDemarrage, ParametragePortefeuillesMemoire } from '../src/index.ts'
import { monde, objets } from './outils.ts'

// UX-E12-F01 : la date de démarrage est un champ de l'initiative, définie avec ou sans l'extension Budget.
const EXE = 'EXE-2027' as ExerciceId
const INI = 'INI-001' as IniId
const PTF = new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'digital', libelle: 'digital' }] })
const ok = <T>(r: Result<T, unknown>): T => {
  if (!r.ok) throw new Error(`échec inattendu : ${JSON.stringify(r.erreur)}`)
  return r.valeur
}
const lire = async (m: ReturnType<typeof monde>) => {
  const r = await m.depot.lire(INI as ObjetId)
  if (!r.ok || r.valeur.type !== 'initiative') throw new Error('initiative absente')
  return r.valeur
}

describe('definirDemarrage (UX-E12-F01)', () => {
  it('depuis la fiche, sans extension Budget : la date est écrite', async () => {
    const m = monde()
    await m.poser(objets.exercice(), objets.initiative())
    expect(ok(await definirDemarrage(m.deps)({ id: INI, demarrage: '2027-T2' })).demarrage).toBe('2027-T2')
    expect((await lire(m)).demarrage).toBe('2027-T2')
  })

  it('depuis la campagne (arbitrerInitiatives) : même donnée que depuis la fiche', async () => {
    const a = monde()
    await a.poser(objets.exercice(), objets.initiative({ portefeuille: 'digital' }))
    ok(await definirDemarrage({ ...a.deps, extensions: ['architecture', 'budget'] })({ id: INI, demarrage: '2027-T3' }))
    const b = monde()
    await b.poser(objets.exercice({ portefeuilles: [{ portefeuille: 'digital', enveloppe: 900_000, tj: null, capaciteEtp: 3 }] }), objets.initiative({ portefeuille: 'digital', statut: 'en_instruction', statutBudget: 'qualifiee', sousEnveloppes: [{ libelle: null, montant: 400_000, nature: 'capex', source: 'interne' }], demarrage: '2027-T1', dureeTrimestres: 2 }))
    const depsB = { ...b.deps, extensions: ['architecture', 'budget'] as const, portefeuilles: PTF }
    const r = ok(await arbitrerInitiatives(depsB)({ exercice: EXE, initiatives: [INI], demarrage: '2027-T3' }))
    expect(r.refusees).toEqual([])
    expect((await lire(b)).demarrage).toBe((await lire(a)).demarrage)
  })

  it('+1 trimestre décale les deux lots datés', async () => {
    const m = monde()
    await m.poser(objets.exercice(), objets.initiative({ demarrage: '2027-T1', dureeTrimestres: 4 }))
    ok(await ajouterLot(m.deps)({ initiative: INI, titre: 'A', demarrage: '2027-T1' }))
    ok(await ajouterLot(m.deps)({ initiative: INI, titre: 'B', demarrage: '2027-T3' }))
    const r = ok(await definirDemarrage(m.deps)({ id: INI, demarrage: '2027-T2' }))
    expect(r.lots.map((l) => l.demarrage)).toEqual(['2027-T2', '2027-T4'])
  })

  it('exercice clos : refusé avec Budget, sans écriture', async () => {
    const m = monde()
    await m.poser(objets.exercice({ statut: 'clos' }), objets.initiative())
    expect((await definirDemarrage({ ...m.deps, extensions: ['architecture', 'budget'] })({ id: INI, demarrage: '2027-T2', exercice: EXE })).ok).toBe(false)
    expect((await lire(m)).demarrage).toBeNull()
  })

  it('rôles : lecteur refusé ; porteur seulement sur ses initiatives', async () => {
    const l = monde(['lecteur'])
    await l.poser(objets.exercice(), objets.initiative())
    expect(await definirDemarrage(l.deps)({ id: INI, demarrage: '2027-T2' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    const p = monde(['porteur'], 'p.leroy')
    await p.poser(objets.exercice(), objets.initiative({ porteur: 'autre.personne' }), objets.initiative({ id: 'INI-002', porteur: 'p.leroy' }))
    expect(await definirDemarrage(p.deps)({ id: INI, demarrage: '2027-T2' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect((await definirDemarrage(p.deps)({ id: 'INI-002' as IniId, demarrage: '2027-T2' })).ok).toBe(true)
  })
})
