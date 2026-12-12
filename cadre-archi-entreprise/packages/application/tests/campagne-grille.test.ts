import { describe, expect, it } from 'vitest'
import type { ExerciceId, IniId, ObjetId, Result } from '@cadre/domaine'
import {
  arbitrerInitiatives, listerVersions, ParametragePortefeuillesMemoire,
} from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

// Cadre commun (F08) et grille d'arbitrage (F05) : requêtes et commande, adaptateurs en mémoire.
const EXE = 'EXE-2027' as ExerciceId
const PTF = new ParametragePortefeuillesMemoire({ portefeuilles: ['digital', 'data'].map((code) => ({ code, libelle: code })) })
const deps = (m: Monde, extensions: readonly ('architecture' | 'budget' | 'capacite')[] = ['architecture', 'budget']) => ({ ...m.deps, extensions, portefeuilles: PTF })
const sous = (montant: number, source: 'interne' | 'externe' = 'interne') => [{ libelle: null, montant, nature: 'capex' as const, source }]
const ini = (id: string, surcharge: object = {}) =>
  objets.initiative({ id, portefeuille: 'digital', statut: 'en_instruction', statutBudget: 'qualifiee', sousEnveloppes: sous(400_000), demarrage: '2027-T1', dureeTrimestres: 2, titre: `Initiative ${id}`, ...surcharge })
const ok = <T>(r: Result<T, unknown>): T => {
  if (!r.ok) throw new Error(`échec inattendu : ${JSON.stringify(r.erreur)}`)
  return r.valeur
}
const jeu = async (roles: Parameters<typeof monde>[0] = ['architecte'], id = 'a.durand') => {
  const m = monde(roles, id)
  await m.poser(
    objets.exercice({ portefeuilles: [{ portefeuille: 'digital', enveloppe: 900_000, tj: null }, { portefeuille: 'data', enveloppe: null, tj: null }] }),
    ini('INI-001', { priorite: 'p1' }),
    ini('INI-002', { priorite: 'p2', statutBudget: 'entrant_roadmap', demarrage: null, dateSouhaitee: '2027-T2', dureeTrimestres: 1, sousEnveloppes: sous(300_000) }),
    ini('INI-003', { portefeuille: 'data', statutBudget: 'engagee', demarrage: '2026-T4', dureeTrimestres: 2, sousEnveloppes: sous(200_000), priorite: 'p1' }),
    ini('INI-004', { statutBudget: 'non_retenue', demarrage: null, dateSouhaitee: '2027-T3' }),
  )
  return m
}
const initiative = async (m: Monde, id: string) => {
  const r = await m.depot.lire(id as ObjetId)
  if (!r.ok || r.valeur.type !== 'initiative') throw new Error(id)
  return r.valeur
}

describe('arbitrerInitiatives', () => {
  const id = (...l: string[]) => l as IniId[]

  it('applique une priorité à la sélection, une écriture et une note par initiative', async () => {
    const m = await jeu()
    const r = ok(await arbitrerInitiatives(deps(m))({ exercice: EXE, initiatives: id('INI-001', 'INI-002'), priorite: 'p2' }))
    expect(r).toEqual({ appliquees: ['INI-001', 'INI-002'], refusees: [] })
    expect((await initiative(m, 'INI-001')).priorite).toBe('p2')
    const versions = ok(await listerVersions(deps(m))({ id: 'INI-001' as never }))
    expect(JSON.stringify(versions)).toContain('arbitrerInitiatives')
  })

  it('démarre en un trimestre, ou remet à placer (la durée de référence ne bouge pas)', async () => {
    const m = await jeu()
    ok(await arbitrerInitiatives(deps(m))({ exercice: EXE, initiatives: id('INI-002'), demarrage: '2027-T3' }))
    expect((await initiative(m, 'INI-002')).demarrage).toBe('2027-T3')
    ok(await arbitrerInitiatives(deps(m))({ exercice: EXE, initiatives: id('INI-001'), demarrage: null }))
    const i = await initiative(m, 'INI-001')
    expect(i.demarrage).toBeNull()
    expect(i.dureeTrimestres).toBe(2)
  })

  it('exercice clos : etat_incompatible, aucune écriture', async () => {
    const m = await jeu()
    await m.poser(objets.exercice({ statut: 'clos' }))
    const avant = (await m.depot.versions('INI-001' as ObjetId)).length
    expect(await arbitrerInitiatives(deps(m))({ exercice: EXE, initiatives: id('INI-001'), priorite: 'p3' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect((await m.depot.versions('INI-001' as ObjetId)).length).toBe(avant)
    expect((await initiative(m, 'INI-001')).priorite).toBe('p1')
  })

  it('une initiative déjà à la valeur demandée est comptée sans écriture', async () => {
    const m = await jeu()
    const avant = (await m.depot.versions('INI-001' as ObjetId)).length
    const r = ok(await arbitrerInitiatives(deps(m))({ exercice: EXE, initiatives: id('INI-001'), priorite: 'p1', demarrage: '2027-T1' }))
    expect(r.appliquees).toEqual(['INI-001'])
    expect((await m.depot.versions('INI-001' as ObjetId)).length).toBe(avant)
  })

  it('refuse sans arrêter les autres : reliquat, non retenue, hors campagne, introuvable ; une P1 se rétrograde (UX-E12-L4)', async () => {
    const m = await jeu()
    await m.poser(ini('INI-006', { priorite: 'p1' }), objets.initiative({ id: 'INI-007', statut: 'en_instruction' }))
    const r = ok(await arbitrerInitiatives(deps(m))({ exercice: EXE, initiatives: id('INI-003', 'INI-004', 'INI-007', 'INI-099', 'INI-006', 'INI-001'), priorite: 'p3' }))
    expect(r.appliquees).toEqual(['INI-006', 'INI-001'])
    expect(r.refusees).toEqual([
      { initiative: 'INI-003', code: 'etat_incompatible' }, { initiative: 'INI-004', code: 'etat_incompatible' }, { initiative: 'INI-007', code: 'etat_incompatible' },
      { initiative: 'INI-099', code: 'objet_introuvable' },
    ])
    expect((await initiative(m, 'INI-001')).priorite).toBe('p3')
    expect((await initiative(m, 'INI-006')).priorite).toBe('p3')
  })

  it('un porteur n\'arbitre que ses initiatives : refus dans `refusees`, journalisé', async () => {
    const m = await jeu(['porteur'], 'p.dupont')
    await m.poser(ini('INI-001', { priorite: 'p1', porteur: 'p.dupont' }))
    const r = ok(await arbitrerInitiatives(deps(m))({ exercice: EXE, initiatives: id('INI-001', 'INI-002'), priorite: 'p3' }))
    expect(r).toEqual({ appliquees: ['INI-001'], refusees: [{ initiative: 'INI-002', code: 'non_autorise' }] })
    expect(m.journal.refus_).toContainEqual(expect.objectContaining({ utilisateur: 'p.dupont', objet: 'INI-002' }))
    expect((await initiative(m, 'INI-002')).priorite).toBe('p2')
  })

  it('synchronise les placements d\'une initiative sans lot quand sa taille change', async () => {
    const m = await jeu()
    ok(await arbitrerInitiatives(deps(m))({ exercice: EXE, initiatives: id('INI-001'), demarrage: '2027-T2' }))
    expect((await initiative(m, 'INI-001')).demarrage).toBe('2027-T2')
  })

  it('refuse une entrée vide, en double, trop longue, sans priorité ni démarrage ; un exercice clos ou inconnu ; l\'extension inactive', async () => {
    const m = await jeu()
    const lancer = (e: object) => arbitrerInitiatives(deps(m))({ exercice: EXE, ...e } as never)
    expect(await lancer({ initiatives: [], priorite: 'p1' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await lancer({ initiatives: id('INI-001', 'INI-001'), priorite: 'p1' })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'initiatives' } })
    expect(await lancer({ initiatives: Array.from({ length: 201 }, (_, k) => `INI-${String(k + 1).padStart(3, '0')}`), priorite: 'p1' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await lancer({ initiatives: id('INI-001') })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await arbitrerInitiatives(deps(m))({ exercice: 'EXE-2030' as ExerciceId, initiatives: id('INI-001'), priorite: 'p1' })).toEqual({ ok: false, erreur: { code: 'objet_introuvable', id: 'EXE-2030' } })
    expect(await arbitrerInitiatives(deps(m, ['architecture']))({ exercice: EXE, initiatives: id('INI-001'), priorite: 'p1' })).toEqual({ ok: false, erreur: { code: 'extension_inactive', extension: 'budget' } })
    await m.poser(objets.exercice({ statut: 'clos' }))
    expect(await lancer({ initiatives: id('INI-001'), priorite: 'p1' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })
})
