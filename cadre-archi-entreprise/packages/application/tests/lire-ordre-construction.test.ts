import { describe, expect, it } from 'vitest'
import { lireOrdreConstruction, OrdreConstruction, qualifierAdherence } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

const touche = (app: string, nature = 'modifie') => ({ type: 'touche', cible: app, nature })
const ini = (id: string, surcharge: object = {}) => objets.initiative({ id, titre: `Initiative ${id}`, portefeuille: 'digital', origine: 'metier', ...surcharge })
const decor = async (m: Monde) =>
  m.poser(
    objets.application(), objets.application({ id: 'APP-002' }),
    ini('INI-001', { priorite: 'p1', demarrage: '2027-T1', liens: [touche('APP-001', 'decommissionne')], lots: [{ id: 'INI-001-L1', titre: 'Socle', statut: 'a_planifier', dureeTrimestres: 2 }], compteurLots: 1 }),
    ini('INI-002', { priorite: 'p1', liens: [touche('APP-001')] }),
    ini('INI-003', { demarrage: '2027-T3', dureeTrimestres: 1, liens: [touche('APP-002'), { type: 'depend_de', cible: 'INI-001', criticite: 'souhaitable' }, { type: 'depend_de', cible: 'INI-005', criticite: 'bloquante' }] }),
    ini('INI-004', { demarrage: '2027-T3', dureeTrimestres: 2, liens: [touche('APP-002'), { type: 'depend_de', cible: 'INI-001', criticite: 'bloquante' }] }),
    ini('INI-005', { statut: 'abandonnee' }),
  )
const forme = (o: OrdreConstruction) => o.niveaux.map((n) => n.elements.map((e) => (e.type === 'initiative' ? e.initiative.id : e.initiatives.map((i) => i.id))))

describe('lireOrdreConstruction', () => {
  it('ordonne par dépendances bloquantes, regroupe les adhérents de même rang, ignore souhaitables et initiatives finies', async () => {
    const m = monde()
    await decor(m)
    const r = await lireOrdreConstruction(m.deps)()
    if (!r.ok) throw new Error('ordre attendu')
    expect(OrdreConstruction.parse(r.valeur)).toEqual(r.valeur)
    // INI-003 / INI-004 sont adhérentes mais de rangs différents : INI-004 attend INI-001 (bloquante), la souhaitable de INI-003 ne compte pas.
    expect(forme(r.valeur)).toEqual([[['INI-001', 'INI-002'], 'INI-003'], ['INI-004']])
    expect(r.valeur.bloques).toEqual([])
    const quatre = r.valeur.niveaux[1]?.elements[0]
    expect(quatre).toEqual({ type: 'initiative', initiative: { id: 'INI-004', titre: 'Initiative INI-004', priorite: 'p3', demarrage: '2027-T3', attend: ['INI-001'] } })
    const un = r.valeur.niveaux[0]?.elements[0]
    expect(un?.type === 'ensemble' && un.initiatives[0]).toMatchObject({ id: 'INI-001', demarrage: '2027-T1', attend: [] })
  })

  it('une adhérence qualifiée en conflit ne regroupe pas ; une initiative sans autre lien sort de la vue', async () => {
    const m = monde()
    await decor(m)
    await qualifierAdherence(m.deps)({ a: 'INI-001', b: 'INI-002', qualification: 'conflit' })
    const r = await lireOrdreConstruction(m.deps)()
    // INI-002 n'a plus d'autre lien : elle sort de la vue.
    expect(r.ok && forme(r.valeur)).toEqual([['INI-001', 'INI-003'], ['INI-004']])
  })

  it('isole un cycle de dépendances bloquantes', async () => {
    const m = monde()
    await decor(m)
    await m.poser(ini('INI-001', { priorite: 'p1', demarrage: '2027-T1', liens: [touche('APP-001', 'decommissionne'), { type: 'depend_de', cible: 'INI-004', criticite: 'bloquante' }] }))
    const r = await lireOrdreConstruction(m.deps)()
    if (!r.ok) throw new Error('ordre attendu')
    expect(r.valeur.bloques.map((b) => [b.motif, b.initiatives.map((i) => i.id)])).toEqual([['cycle_dependances', ['INI-001', 'INI-004']]])
    expect(forme(r.valeur)).toEqual([['INI-002', 'INI-003']])
  })

  it('un lecteur peut lire', async () => {
    const m = monde(['lecteur'])
    await decor(m)
    expect((await lireOrdreConstruction(m.deps)()).ok).toBe(true)
  })

  it('signale un conflit de dates quand le prérequis démarre après l\'initiative qui l\'attend, et rend les liens tenus', async () => {
    const m = monde()
    await decor(m)
    const tenu = await lireOrdreConstruction(m.deps)()
    if (!tenu.ok) throw new Error('ordre attendu')
    expect(tenu.valeur.conflits).toEqual([])
    expect(tenu.valeur.liensTenus).toBe(1)
    expect(tenu.valeur.pointBloquant).toBeNull()
    await m.poser(ini('INI-001', { priorite: 'p1', demarrage: '2028-T1', liens: [touche('APP-001', 'decommissionne')], lots: [{ id: 'INI-001-L1', titre: 'Socle', statut: 'a_planifier', dureeTrimestres: 2 }], compteurLots: 1 }))
    const r = await lireOrdreConstruction(m.deps)()
    if (!r.ok) throw new Error('ordre attendu')
    expect(OrdreConstruction.parse(r.valeur)).toEqual(r.valeur)
    expect(r.valeur.conflits).toEqual([{ amont: 'INI-001', aval: 'INI-004', ecart: 2 }])
    expect(r.valeur.liensTenus).toBe(0)
    expect(r.valeur.pointBloquant).toEqual({ initiative: 'INI-001', touchees: 1 })
  })

  it('rend à part les initiatives actives sans aucun lien (l\'arbre ne les montre pas)', async () => {
    const m = monde()
    await decor(m)
    await m.poser(ini('INI-006', { priorite: 'p2', demarrage: '2027-T2' }))
    const r = await lireOrdreConstruction(m.deps)()
    if (!r.ok) throw new Error('ordre attendu')
    expect(r.valeur.sansLien).toEqual([{ id: 'INI-006', titre: 'Initiative INI-006', priorite: 'p2', demarrage: '2027-T2', attend: [] }])
    expect(forme(r.valeur).flat(2)).not.toContain('INI-006')
  })
})
