import { describe, expect, it } from 'vitest'
import { DepotObjetsMemoire, SourceCycleDeVieMemoire, HorlogeFixe } from '@cadre/application'
import { Objet, type ObjetId, type Technologie } from '@cadre/domaine'
import { convertirTechnologies, afficherRapportConversion } from '../src/migrer-technologies-endoflife.ts'

// UX-E43 §6 : conversion à blanc puis appliquée ; liste et cycles fictifs, aucune I/O réseau.
const communs = { tags: [], creeLe: '2026-11-20', creePar: 'a.durand', modifieLe: '2026-11-20', modifiePar: 'a.durand' }
const tec = (id: string, titre: string, surcharge: object = {}) =>
  Objet.parse({ ...communs, id, type: 'technologie', statut: 'active', titre, categorie: 'base_de_donnees', versions: [], ...surcharge })
const REDIS = [{ cycle: '7.2', releaseDate: '2023-08-15', eol: '2027-08-15' }, { cycle: '7.0', releaseDate: '2022-04-27', eol: '2026-04-27' }]

const monde = async () => {
  const depot = new DepotObjetsMemoire(new HorlogeFixe('2026-12-18', '2026-12-18T08:00:00.000Z'))
  for (const o of [
    tec('TEC-001', 'Redis', { versions: [
      { cycle: '7.2', source: 'manuelle', finSecurite: '2027-08-15' },
      { cycle: '7.0', source: 'manuelle', finSecurite: '2026-12-31', motif: 'contrat éditeur' },
      { cycle: '6', source: 'manuelle', finSecurite: '2024-01-31' },
    ] }),
    tec('TEC-002', 'Progiciel RH', { versions: [{ cycle: '3', source: 'manuelle', finSecurite: '2030-01-01' }] }),
  ]) await depot.ecrire(o, 'x')
  return depot
}
const lire = async (depot: DepotObjetsMemoire, id: string): Promise<Technologie> => {
  const r = await depot.lire(id as ObjetId)
  if (!r.ok || r.valeur.type !== 'technologie') throw new Error('absente')
  return r.valeur
}

describe('convertirTechnologies', () => {
  const source = () => new SourceCycleDeVieMemoire({ redis: REDIS }).produits(['redis'])

  it('à blanc : rapport seulement, rien n\'est écrit', async () => {
    const depot = await monde()
    const r = await convertirTechnologies(depot, source(), '2026-12-18', false)
    expect(r.rapports).toEqual([{ technologie: 'TEC-001', rattache: 'redis', passeesALaSource: ['7.2'], devenuesCorrigees: ['7.0'], laisseesManuelles: ['6'] }])
    expect(r.ecrites).toBe(0)
    expect((await lire(depot, 'TEC-001')).produitEndoflife).toBeNull()
    const lignes: string[] = []
    afficherRapportConversion(r, false, (l) => lignes.push(l))
    expect(lignes[0]).toContain('à blanc')
    expect(lignes.at(-1)).toBe('Résumé : 1 technologie(s) à convertir')
  })

  it('appliquée : rattachée, version passée à la source, version corrigée avec son motif gardé ; idempotente', async () => {
    const depot = await monde()
    const r = await convertirTechnologies(depot, source(), '2026-12-18', true)
    expect(r.ecrites).toBe(1)
    const t = await lire(depot, 'TEC-001')
    expect(t.produitEndoflife).toBe('redis')
    expect(t.versions.find((v) => v.cycle === '7.2')).toMatchObject({ source: 'endoflife', finSecurite: '2027-08-15', sortie: '2023-08-15', motif: null })
    expect(t.versions.find((v) => v.cycle === '7.0')).toMatchObject({ source: 'manuelle', finSecurite: '2026-12-31', motif: 'contrat éditeur', valeurSource: { finSecurite: '2026-04-27' }, sourceChangeeLe: '2026-12-18' })
    expect(t.versions.find((v) => v.cycle === '6')).toMatchObject({ source: 'manuelle', valeurSource: null })
    expect((await lire(depot, 'TEC-002')).produitEndoflife).toBeNull()
    expect((await convertirTechnologies(depot, source(), '2026-12-18', true)).rapports).toEqual([])
  })

  it('produit non lu : ses versions ne sont pas converties, signalé', async () => {
    const depot = await monde()
    const r = await convertirTechnologies(depot, new SourceCycleDeVieMemoire().produits(['redis']), '2026-12-18', true)
    expect(r.produitsIllisibles).toEqual(['redis'])
    expect((await lire(depot, 'TEC-001')).versions.every((v) => v.source === 'manuelle')).toBe(true)
  })
})
