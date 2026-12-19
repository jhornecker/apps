import { describe, expect, it } from 'vitest'
import { Objet, type ObjetId, type Technologie } from '@cadre/domaine'
import { JournalSynchronisationMemoire, SourceCycleDeVieMemoire, synchroniserTechnologies } from '../src/index.ts'
import { monde } from './outils.ts'

// UX-E43 R1 : rattachement d'office au passage de synchronisation ; liste et cycles fictifs, aucune I/O.
const communs = { tags: [], creeLe: '2026-11-20', creePar: 'a.durand', modifieLe: '2026-11-20', modifiePar: 'a.durand' }
const tec = (id: string, titre: string, surcharge: object = {}) =>
  Objet.parse({ ...communs, id, type: 'technologie', statut: 'active', titre, categorie: 'base_de_donnees', versions: [], ...surcharge })
const lire = async (m: ReturnType<typeof monde>, id: string): Promise<Technologie> => {
  const lu = await m.depot.lire(id as ObjetId)
  if (!lu.ok || lu.valeur.type !== 'technologie') throw new Error('technologie absente')
  return lu.valeur
}
const REDIS = [{ cycle: '7.2', releaseDate: '2023-08-15', eol: '2027-08-15' }]

describe('synchroniserTechnologies : rattachement automatique (UX-E43 R1)', () => {
  it('rattache le nom exact, laisse le proche, le manuel et les doublons ; puis lit le produit dans le même passage', async () => {
    const m = monde()
    await m.poser(
      tec('TEC-001', 'Redis', { versions: [{ cycle: '7.2', source: 'endoflife' }] }), tec('TEC-002', 'Postgre'), tec('TEC-003', 'Java'), tec('TEC-004', 'Java', { categorie: 'framework' }),
      tec('TEC-005', 'Nginx', { suiviEndoflife: 'manuel' }), tec('TEC-006', 'Progiciel RH'),
    )
    const source = new SourceCycleDeVieMemoire({ redis: REDIS }).produits(['java', 'nginx', 'postgresql', 'redis'])
    const journaux = new JournalSynchronisationMemoire()
    const r = await synchroniserTechnologies({ ...m.deps, sourceCycleDeVie: source, journalSynchronisation: journaux })()
    if (!r.ok) throw new Error('refus')
    expect(r.valeur.rattachements).toEqual([{ technologie: 'TEC-001', produit: 'redis' }])
    expect((await lire(m, 'TEC-001')).versions[0]).toMatchObject({ finSecurite: '2027-08-15', synchroniseeLe: '2026-11-29' })
    expect((await lire(m, 'TEC-002')).produitEndoflife).toBeNull()
    expect((await lire(m, 'TEC-003')).produitEndoflife).toBeNull()
    expect((await lire(m, 'TEC-004')).produitEndoflife).toBeNull()
    expect((await lire(m, 'TEC-005')).produitEndoflife).toBeNull()
    expect(source.appels).toEqual(['redis'])
  })

  it('liste indisponible : rien n\'est rattaché, le passage suivant réessaie', async () => {
    const m = monde()
    await m.poser(tec('TEC-001', 'Redis'))
    const source = new SourceCycleDeVieMemoire({ redis: REDIS }).produits(null)
    const r = await synchroniserTechnologies({ ...m.deps, sourceCycleDeVie: source })()
    expect(r.ok && r.valeur.rattachements).toEqual([])
    expect((await lire(m, 'TEC-001')).produitEndoflife).toBeNull()
    source.produits(['redis'])
    const second = await synchroniserTechnologies({ ...m.deps, sourceCycleDeVie: source })()
    expect(second.ok && second.valeur.rattachements).toEqual([{ technologie: 'TEC-001', produit: 'redis' }])
  })
})
